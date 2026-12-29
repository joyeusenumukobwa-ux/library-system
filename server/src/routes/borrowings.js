import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { query, queryOne, transaction } from '../db.js';
import { HttpError, idOf, like, listQuery, paginate, recordId } from '../http.js';
import { lockBook } from './books.js';

const router = Router();
export const borrowingFrom = 'borrowings br JOIN books b ON b.id = br.book_id JOIN members m ON m.id = br.member_id';
export const borrowingSelect = `br.id, br.borrowed_at, br.due_date, br.returned_at, b.title, b.author, b.isbn,
  m.full_name AS member, m.membership_id, m.phone,
  CASE WHEN br.returned_at IS NOT NULL THEN 'returned' WHEN br.due_date < CURRENT_DATE THEN 'overdue' ELSE 'borrowed' END AS status,
  GREATEST(DATEDIFF(COALESCE(br.returned_at, CURRENT_DATE), br.due_date), 0) AS days_late`;
export const statusFilter = {
  active: 'br.returned_at IS NULL',
  returned: 'br.returned_at IS NOT NULL',
  overdue: 'br.returned_at IS NULL AND br.due_date < CURRENT_DATE',
};

router.get('/', async (req, res) => {
  const q = listQuery.extend({ status: z.enum(['all', 'active', 'returned', 'overdue']).default('all') }).parse(req.query);
  const where = ['(b.title LIKE ? OR m.full_name LIKE ? OR m.membership_id LIKE ?)'];
  if (q.status !== 'all') where.push(statusFilter[q.status]);
  res.json(await paginate({
    select: borrowingSelect,
    from: borrowingFrom,
    where,
    params: Array(3).fill(like(q.search)),
    order: q.status === 'active' || q.status === 'overdue' ? 'br.due_date, br.id' : 'br.borrowed_at DESC, br.id DESC',
  }, q));
});

router.post('/', async (req, res) => {
  const input = z.object({ member_id: recordId, book_id: recordId }).parse(req.body);
  const borrowing = await transaction(async (conn) => {
    const book = await lockBook(input.book_id, conn);
    const member = await queryOne('SELECT is_active FROM members WHERE id = ? FOR SHARE', [input.member_id], conn);
    if (!member) throw new HttpError(404, 'Member not found.');
    if (!member.is_active) throw new HttpError(409, 'This membership is inactive.');
    if (book.available_copies < 1) throw new HttpError(409, 'No copies of this book are available.');
    const { insertId } = await query(
      `INSERT INTO borrowings (member_id, book_id, due_date, issued_by)
       VALUES (?, ?, DATE_ADD(CURRENT_DATE, INTERVAL ? DAY), ?)`,
      [input.member_id, input.book_id, config.loanDays, req.user.id], conn);
    await query('UPDATE books SET available_copies = available_copies - 1 WHERE id = ?', [input.book_id], conn);
    return queryOne('SELECT id, borrowed_at, due_date FROM borrowings WHERE id = ?', [insertId], conn);
  });
  res.status(201).json(borrowing);
});

router.post('/:id/return', async (req, res) => {
  const id = idOf(req);
  await transaction(async (conn) => {
    const row = await queryOne('SELECT book_id, returned_at FROM borrowings WHERE id = ? FOR UPDATE', [id], conn);
    if (!row) throw new HttpError(404, 'Borrowing record not found.');
    if (row.returned_at) throw new HttpError(409, 'This book has already been returned.');
    await query('UPDATE borrowings SET returned_at = NOW(), received_by = ? WHERE id = ?', [req.user.id, id], conn);
    await query('UPDATE books SET available_copies = available_copies + 1 WHERE id = ?', [row.book_id], conn);
  });
  res.json({ id });
});

export default router;
