import { z } from 'zod';
import { query, queryOne } from './db.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const idOf = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Record not found.');
  return id;
};

/** Turns a search box value into a LIKE pattern, treating % and _ literally. */
export const like = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

const text = (max) => z.string().trim().max(max, `Use at most ${max} characters.`);
export const required = (max) => text(max).min(1, 'This field is required.');
export const optional = (max) => text(max).nullish().transform((v) => v || null);
export const email = z.string().trim().toLowerCase().max(190).pipe(z.email('Enter a valid email address.'));
export const recordId = z.coerce.number('Choose an option.').int().positive('Choose an option.');

export const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const pastDate = z.iso.date('Enter a valid date.').refine((d) => d <= today(), 'The date cannot be in the future.');

export const listQuery = z.object({
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** Runs a paginated SELECT and returns { rows, total }. */
export async function paginate({ select, from, where = [], params = [], order }, { page, limit }) {
  const filter = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows, count] = await Promise.all([
    query(`SELECT ${select} FROM ${from} ${filter} ORDER BY ${order} LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]),
    queryOne(`SELECT COUNT(*) AS total FROM ${from} ${filter}`, params),
  ]);
  return { rows, total: count.total };
}

const duplicateMessages = {
  uq_users_email: 'A user with this email already exists.',
  uq_members_email: 'A member with this email already exists.',
  uq_books_isbn: 'A book with this ISBN is already registered.',
};

// Express recognises error handlers by their four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof z.ZodError) {
    const fields = {};
    for (const issue of error.issues) fields[issue.path.join('.')] ??= issue.message;
    return res.status(400).json({ message: 'Please check the highlighted fields.', fields });
  }
  if (error.code === 'ER_DUP_ENTRY') {
    const key = Object.keys(duplicateMessages).find((k) => error.message.includes(k));
    return res.status(409).json({ message: duplicateMessages[key] || 'This record already exists.' });
  }
  const status = error.status || 500;
  if (status < 500) return res.status(status).json({ message: error.message });
  console.error(error);
  const dbDown = ['ECONNREFUSED', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'PROTOCOL_CONNECTION_LOST'].includes(error.code);
  return res.status(dbDown ? 503 : 500).json({
    message: dbDown ? 'The database is not reachable. Check that MySQL is running and set up.' : 'Something went wrong on the server.',
  });
}
