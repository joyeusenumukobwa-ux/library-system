import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db.js';
import { like, listQuery, optional, paginate, pastDate, recordId } from '../http.js';
import { lockBook } from './books.js';

const router = Router();
export const acquisitionFrom = 'book_acquisitions a JOIN books b ON b.id = a.book_id JOIN users u ON u.id = a.recorded_by';
export const acquisitionSelect = `a.id, a.source, a.quantity, a.received_date, a.notes, b.title, b.author, b.isbn,
  u.full_name AS recorded_by`;

const schema = z.object({
  book_id: recordId,
  source: z.enum(['purchased', 'donated']),
  quantity: z.coerce.number('Enter a number.').int('Enter a whole number.').min(1, 'Enter at least 1.').max(100000),
  received_date: pastDate,
  notes: optional(255),
});

router.get('/', async (req, res) => {
  const q = listQuery.parse(req.query);
  res.json(await paginate({
    select: acquisitionSelect,
    from: acquisitionFrom,
    where: ['(b.title LIKE ? OR b.author LIKE ?)'],
    params: [like(q.search), like(q.search)],
    order: 'a.received_date DESC, a.id DESC',
  }, q));
});

router.post('/', async (req, res) => {
  const a = schema.parse(req.body);
  const id = await transaction(async (conn) => {
    await lockBook(a.book_id, conn);
    const { insertId } = await query(
      'INSERT INTO book_acquisitions (book_id, source, quantity, received_date, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?)',
      [a.book_id, a.source, a.quantity, a.received_date, a.notes, req.user.id], conn);
    await query('UPDATE books SET total_copies = total_copies + ?, available_copies = available_copies + ? WHERE id = ?',
      [a.quantity, a.quantity, a.book_id], conn);
    return insertId;
  });
  res.status(201).json({ id });
});

export default router;
