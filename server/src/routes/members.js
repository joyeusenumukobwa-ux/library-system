import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne, transaction } from '../db.js';
import { email, HttpError, idOf, like, listQuery, paginate, required } from '../http.js';

const router = Router();
const createSchema = z.object({
  full_name: required(120),
  email,
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,25}$/, 'Enter a valid phone number.'),
});
const updateSchema = createSchema.extend({ is_active: z.boolean() });

router.get('/', async (req, res) => {
  const q = listQuery.extend({ active: z.string().optional() }).parse(req.query);
  const where = ['(m.full_name LIKE ? OR m.email LIKE ? OR m.phone LIKE ? OR m.membership_id LIKE ?)'];
  if (q.active) where.push('m.is_active');
  res.json(await paginate({
    select: `m.*, (SELECT COUNT(*) FROM borrowings b WHERE b.member_id = m.id AND b.returned_at IS NULL) AS active_loans`,
    from: 'members m',
    where,
    params: Array(4).fill(like(q.search)),
    order: 'm.full_name, m.id',
  }, q));
});

router.post('/', async (req, res) => {
  const m = createSchema.parse(req.body);
  const member = await transaction(async (conn) => {
    // The membership ID is built from the row's id, so it starts as a placeholder.
    const { insertId } = await query('INSERT INTO members (membership_id, full_name, email, phone) VALUES (?, ?, ?, ?)',
      [randomUUID(), m.full_name, m.email, m.phone], conn);
    const membershipId = `MEM-${String(insertId).padStart(5, '0')}`;
    await query('UPDATE members SET membership_id = ? WHERE id = ?', [membershipId, insertId], conn);
    return { id: insertId, membership_id: membershipId };
  });
  res.status(201).json(member);
});

router.put('/:id', async (req, res) => {
  const id = idOf(req);
  const m = updateSchema.parse(req.body);
  if (!(await queryOne('SELECT id FROM members WHERE id = ?', [id]))) throw new HttpError(404, 'Member not found.');
  await query('UPDATE members SET full_name = ?, email = ?, phone = ?, is_active = ? WHERE id = ?',
    [m.full_name, m.email, m.phone, m.is_active, id]);
  res.json({ id });
});

export default router;
