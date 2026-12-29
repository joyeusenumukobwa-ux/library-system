import { Router } from 'express';
import { z } from 'zod';
import { query, queryOne } from '../db.js';
import { required } from '../http.js';

const router = Router();

router.get('/', async (req, res) => res.json(await query('SELECT id, name FROM book_categories ORDER BY name')));

// Returns the existing category when the name is already used.
router.post('/', async (req, res) => {
  const { name } = z.object({ name: required(80) }).parse(req.body);
  await query('INSERT IGNORE INTO book_categories (name) VALUES (?)', [name]);
  res.status(201).json(await queryOne('SELECT id, name FROM book_categories WHERE name = ?', [name]));
});

export default router;
