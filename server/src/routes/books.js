import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne, transaction } from '../db.js';
import { HttpError, idOf, like, listQuery, optional, paginate, pastDate, recordId, required, today } from '../http.js';

const router = Router();
const blankToNull = (v) => (v === '' || v === undefined ? null : v);

const details = {
  title: required(255),
  author: required(190),
  isbn: z.preprocess((v) => (typeof v === 'string' ? v.replace(/[\s-]/g, '').toUpperCase() || null : v ?? null),
    z.string().regex(/^(\d{9}[\dX]|\d{13})$/, 'An ISBN has 10 or 13 digits.').nullable()),
  category_id: recordId,
  publisher: optional(190),
  publication_year: z.preprocess(blankToNull, z.coerce.number().int()
    .min(1000, 'Enter a four-digit year.').max(new Date().getFullYear() + 1, 'This year is too far ahead.').nullable()),
};
const copies = z.coerce.number('Enter a number.').int('Enter a whole number.').min(0, 'Cannot be negative.').max(100000);
const createSchema = z.object({
  ...details,
  copies,
  source: z.enum(['purchased', 'donated']).default('purchased'),
  received_date: pastDate.default(today),
});
const updateSchema = z.object({ ...details, total_copies: copies });
const bookQuery = listQuery.extend({
  category: z.preprocess((v) => v || undefined, recordId.optional()),
  available: z.string().optional(),
});

async function checkCategory(id, conn) {
  if (!(await queryOne('SELECT id FROM book_categories WHERE id = ?', [id], conn))) {
    throw new HttpError(400, 'This category does not exist.');
  }
}

/** Locks the book row, so simultaneous requests cannot corrupt its quantities. */
export async function lockBook(id, conn) {
  const book = await queryOne('SELECT * FROM books WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [id], conn);
  if (!book) throw new HttpError(404, 'Book not found.');
  return book;
}

router.get('/', async (req, res) => {
  const q = bookQuery.parse(req.query);
  const where = ['b.deleted_at IS NULL'];
  const params = [];
  if (q.search) {
    where.push('(b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ? OR c.name LIKE ?)');
    params.push(like(q.search), like(q.search), like(q.search.replace(/-/g, '') || q.search), like(q.search));
  }
  if (q.category) { where.push('b.category_id = ?'); params.push(q.category); }
  if (q.available) where.push('b.available_copies > 0');
  res.json(await paginate({
    select: `b.id, b.title, b.author, b.isbn, b.category_id, c.name AS category, b.publisher, b.publication_year,
      b.total_copies, b.available_copies, b.total_copies - b.available_copies AS borrowed_copies`,
    from: 'books b JOIN book_categories c ON c.id = b.category_id',
    where, params, order: 'b.title, b.id',
  }, q));
});

router.post('/', async (req, res) => {
  const b = createSchema.parse(req.body);
  const id = await transaction(async (conn) => {
    await checkCategory(b.category_id, conn);
    const { insertId } = await query(
      `INSERT INTO books (title, author, isbn, category_id, publisher, publication_year, total_copies, available_copies)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.title, b.author, b.isbn, b.category_id, b.publisher, b.publication_year, b.copies, b.copies], conn);
    if (b.copies > 0) {
      await query('INSERT INTO book_acquisitions (book_id, source, quantity, received_date, recorded_by) VALUES (?, ?, ?, ?, ?)',
        [insertId, b.source, b.copies, b.received_date, req.user.id], conn);
    }
    return insertId;
  });
  res.status(201).json({ id });
});

router.put('/:id', async (req, res) => {
  const id = idOf(req);
  const b = updateSchema.parse(req.body);
  await transaction(async (conn) => {
    const book = await lockBook(id, conn);
    await checkCategory(b.category_id, conn);
    const borrowed = book.total_copies - book.available_copies;
    if (b.total_copies < borrowed) {
      throw new HttpError(409, `${borrowed} copies are borrowed, so the total cannot be lower than that.`);
    }
    await query(
      `UPDATE books SET title = ?, author = ?, isbn = ?, category_id = ?, publisher = ?, publication_year = ?,
         total_copies = ?, available_copies = ? WHERE id = ?`,
      [b.title, b.author, b.isbn, b.category_id, b.publisher, b.publication_year, b.total_copies, b.total_copies - borrowed, id], conn);
  });
  res.json({ id });
});

router.delete('/:id', async (req, res) => {
  const id = idOf(req);
  await transaction(async (conn) => {
    await lockBook(id, conn);
    const { active } = await queryOne('SELECT COUNT(*) AS active FROM borrowings WHERE book_id = ? AND returned_at IS NULL', [id], conn);
    if (active) throw new HttpError(409, 'This book cannot be deleted while copies are still borrowed.');
    await query('UPDATE books SET deleted_at = NOW() WHERE id = ?', [id], conn);
  });
  res.status(204).end();
});

export default router;
