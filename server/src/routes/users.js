import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, queryOne } from '../db.js';
import { email, HttpError, idOf, like, listQuery, paginate, required } from '../http.js';

const router = Router();
const password = z.string().min(8, 'Use at least 8 characters.')
  .refine((p) => Buffer.byteLength(p) <= 72, 'This password is too long.');
const base = { full_name: required(120), email, role: z.enum(['admin', 'librarian']) };
const createSchema = z.object({ ...base, password });
const updateSchema = z.object({
  ...base,
  is_active: z.boolean(),
  password: z.preprocess((v) => v || undefined, password.optional()), // blank keeps the current one
});

router.get('/', async (req, res) => {
  const q = listQuery.parse(req.query);
  res.json(await paginate({
    select: 'id, full_name, email, role, is_active, created_at',
    from: 'users',
    where: ['(full_name LIKE ? OR email LIKE ?)'],
    params: [like(q.search), like(q.search)],
    order: 'full_name, id',
  }, q));
});

router.post('/', async (req, res) => {
  const u = createSchema.parse(req.body);
  const result = await query('INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [u.full_name, u.email, await bcrypt.hash(u.password, 12), u.role]);
  res.status(201).json({ id: result.insertId });
});

router.put('/:id', async (req, res) => {
  const id = idOf(req);
  const u = updateSchema.parse(req.body);
  if (id === req.user.id && (!u.is_active || u.role !== 'admin')) {
    throw new HttpError(409, 'You cannot deactivate your own account or remove your own administrator role.');
  }
  if (!(await queryOne('SELECT id FROM users WHERE id = ?', [id]))) throw new HttpError(404, 'User not found.');
  await query('UPDATE users SET full_name = ?, email = ?, role = ?, is_active = ? WHERE id = ?',
    [u.full_name, u.email, u.role, u.is_active, id]);
  if (u.password) await query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(u.password, 12), id]);
  res.json({ id });
});

export default router;
