import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { queryOne } from './db.js';
import { HttpError } from './http.js';

export const signToken = (user) =>
  jwt.sign({}, config.jwtSecret, { subject: String(user.id), expiresIn: '8h', algorithm: 'HS256' });

/** Reads the user from the database each time, so role changes and deactivation apply at once. */
export async function requireLogin(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  let payload;
  try {
    if (scheme !== 'Bearer') throw new Error('missing token');
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Please log in to continue.');
  }
  const user = await queryOne('SELECT id, full_name, email, role FROM users WHERE id = ? AND is_active', [payload.sub]);
  if (!user) throw new HttpError(401, 'This account is no longer active.');
  req.user = user;
  next();
}

export const requireRole = (role) => (req, res, next) => {
  if (req.user.role !== role) throw new HttpError(403, 'You do not have permission to do this.');
  next();
};
