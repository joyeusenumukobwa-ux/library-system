import { Router } from 'express';
import { query, queryOne } from '../db.js';
import { acquisitionFrom, acquisitionSelect } from './acquisitions.js';
import { borrowingFrom, borrowingSelect, statusFilter } from './borrowings.js';

const router = Router();

router.get('/', async (req, res) => {
  const [books, members, overdue, recentBorrowings, recentBooks] = await Promise.all([
    queryOne(`SELECT COUNT(*) AS titles, COALESCE(SUM(total_copies), 0) AS total,
      COALESCE(SUM(available_copies), 0) AS available FROM books WHERE deleted_at IS NULL`),
    queryOne('SELECT COUNT(*) AS total FROM members'),
    queryOne(`SELECT COUNT(*) AS total FROM borrowings br WHERE ${statusFilter.overdue}`),
    query(`SELECT ${borrowingSelect} FROM ${borrowingFrom} ORDER BY br.borrowed_at DESC, br.id DESC LIMIT 6`),
    query(`SELECT ${acquisitionSelect} FROM ${acquisitionFrom} WHERE b.deleted_at IS NULL ORDER BY a.id DESC LIMIT 6`),
  ]);
  res.json({
    total_books: books.titles,
    total_copies: books.total,
    available_copies: books.available,
    borrowed_copies: books.total - books.available,
    total_members: members.total,
    overdue_books: overdue.total,
    recent_borrowings: recentBorrowings,
    recent_books: recentBooks,
  });
});

export default router;
