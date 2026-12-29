import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { requireLogin, signToken } from '../auth.js';
import { queryOne } from '../db.js';
import { email, HttpError } from '../http.js';

const router = Router();
const credentials = z.object({ email, password: z.string().min(1, 'Enter your password.').max(72) });
const dummyHash = bcrypt.hashSync('no-such-user', 12);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: { message: 'Too many failed logins. Try again in 15 minutes.' },
});

router.post('/login', limiter, async (req, res) => {
  const input = credentials.parse(req.body);
  const user = await queryOne('SELECT * FROM users WHERE email = ?', [input.email]);
  // Always compare, so response time does not reveal which emails exist.
  const matches = await bcrypt.compare(input.password, user?.password_hash ?? dummyHash);
  if (!user || !matches || !user.is_active) throw new HttpError(401, 'Incorrect email or password.');
  res.json({
    token: signToken(user),
    user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role },
  });
});

router.get('/me', requireLogin, (req, res) => res.json(req.user));

export default router;
