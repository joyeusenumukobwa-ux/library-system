// Creates the database, its tables and the first administrator. Safe to run again.
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { config } from './config.js';

export async function setupDatabase() {
  const { database, ...server } = config.db;
  const conn = await mysql.createConnection({ ...server, multipleStatements: true });
  try {
    await conn.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4', [database]);
    await conn.changeUser({ database });
    await conn.query(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));

    const [admins] = await conn.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    if (admins.length) return 'An administrator already exists; it was left unchanged.';
    const { name, email, password } = config.admin;
    if (!email || password.length < 8) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) in server/.env.');
    }
    await conn.query("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [
      name, email, await bcrypt.hash(password, 12),
    ]);
    return `Administrator created: ${email}`;
  } finally {
    await conn.end();
  }
}

if (import.meta.main) {
  try {
    console.log(await setupDatabase());
    console.log(`Database "${config.db.database}" is ready.`);
  } catch (error) {
    console.error(`Setup failed: ${error.message || error.code}`);
    if (error.code === 'ECONNREFUSED') console.error('Is MySQL Server installed and running?');
    process.exitCode = 1;
  }
}
