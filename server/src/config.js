import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const env = process.env;

export const config = {
  port: Number(env.PORT) || 5000,
  loanDays: Number(env.LOAN_DAYS) || 14,
  jwtSecret: env.JWT_SECRET || '',
  db: {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'library_system',
  },
  admin: {
    name: env.ADMIN_NAME || 'Administrator',
    email: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
    password: env.ADMIN_PASSWORD || '',
  },
};
