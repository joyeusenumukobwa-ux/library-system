import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  dateStrings: true, // dates stay as 'YYYY-MM-DD', with no timezone shifts
  decimalNumbers: true,
  stringifyObjects: true, // objects can never expand into SQL fragments
});

export async function query(sql, params = [], conn = pool) {
  const [result] = await conn.query(sql, params);
  return result;
}

export async function queryOne(sql, params = [], conn = pool) {
  return (await query(sql, params, conn))[0];
}

/** Runs fn in a transaction: every change is saved, or none is. */
export async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback().catch(() => {});
    throw error;
  } finally {
    conn.release();
  }
}
