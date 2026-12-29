import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError } from '../http.js';
import { acquisitionFrom, acquisitionSelect } from './acquisitions.js';
import { borrowingFrom, borrowingSelect, statusFilter } from './borrowings.js';

const router = Router();
const day = z.preprocess((v) => v || undefined, z.iso.date('Enter a valid date.').optional());

const borrowingReport = (filter, date, order) => ({ select: borrowingSelect, from: borrowingFrom, filter, date, order });

// "date" is the column that the From/To filter applies to.
const reports = {
  borrowed: borrowingReport(statusFilter.active, 'br.borrowed_at', 'br.due_date, br.id'),
  returned: borrowingReport(statusFilter.returned, 'br.returned_at', 'br.returned_at DESC, br.id DESC'),
  overdue: borrowingReport(statusFilter.overdue, 'br.due_date', 'br.due_date, br.id'),
  history: borrowingReport('TRUE', 'br.borrowed_at', 'br.borrowed_at DESC, br.id DESC'),
  available: {
    select: 'b.id, b.title, b.author, b.isbn, c.name AS category, b.available_copies, b.total_copies',
    from: 'books b JOIN book_categories c ON c.id = b.category_id',
    filter: 'b.deleted_at IS NULL AND b.available_copies > 0',
    order: 'b.title, b.id',
  },
  'new-books': {
    select: acquisitionSelect, from: acquisitionFrom, filter: 'TRUE', date: 'a.received_date', order: 'a.received_date DESC, a.id DESC',
  },
  'most-borrowed': {
    select: 'b.id, b.title, b.author, b.isbn, COUNT(*) AS times_borrowed',
    from: 'borrowings br JOIN books b ON b.id = br.book_id',
    filter: 'TRUE',
    date: 'br.borrowed_at',
    group: 'GROUP BY b.id',
    order: 'times_borrowed DESC, b.title',
  },
};

router.get('/:type', async (req, res) => {
  if (!Object.hasOwn(reports, req.params.type)) throw new HttpError(404, 'Report not found.');
  const report = reports[req.params.type];
  const { from, to } = z.object({ from: day, to: day }).parse(req.query);
  if (from && to && from > to) throw new HttpError(400, 'The "from" date must be before the "to" date.');
  const where = [`(${report.filter})`];
  const params = [];
  if (report.date && from) { where.push(`${report.date} >= ?`); params.push(from); }
  if (report.date && to) { where.push(`${report.date} < DATE_ADD(?, INTERVAL 1 DAY)`); params.push(to); }
  const rows = await query(
    `SELECT ${report.select} FROM ${report.from} WHERE ${where.join(' AND ')} ${report.group || ''} ORDER BY ${report.order}`, params);
  res.json({ rows });
});

export default router;
