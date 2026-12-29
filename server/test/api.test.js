// Runs against a real MySQL server, in its own database, which is dropped and recreated.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.DB_NAME = 'library_system_test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'admin-password';
process.env.LOAN_DAYS = '14';

const { default: mysql } = await import('mysql2/promise');
const { config } = await import('../src/config.js');
const { setupDatabase } = await import('../src/setup.js');
const { pool, query, queryOne } = await import('../src/db.js');
const { app } = await import('../src/app.js');

let server, base, admin, librarian, book, member;

async function call(method, path, { token = admin, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}
const login = async (email, password) => call('POST', '/auth/login', { token: null, body: { email, password } });
const copies = (id = book) => queryOne('SELECT total_copies AS total, available_copies AS available FROM books WHERE id = ?', [id]);
const bookBody = { title: 'Things Fall Apart', author: 'Chinua Achebe', isbn: '978-0-385-47454-2', category_id: 1, publication_year: 1958 };

before(async () => {
  const { database, ...connection } = config.db;
  const conn = await mysql.createConnection(connection);
  await conn.query('DROP DATABASE IF EXISTS ??', [database]);
  await conn.end();
  await setupDatabase();
  await setupDatabase(); // must be safe to repeat
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}/api`;
  admin = (await login('admin@test.local', 'admin-password')).body.token;
});
after(async () => {
  server?.close();
  await pool.end();
});

test('login and roles', async () => {
  assert.equal((await login('admin@test.local', 'wrong')).status, 401);
  assert.equal((await call('GET', '/books', { token: null })).status, 401);
  const user = { full_name: 'Lib', email: 'lib@test.local', password: 'lib-password', role: 'librarian' };
  const created = await call('POST', '/users', { body: user });
  assert.equal(created.status, 201);
  assert.equal((await call('POST', '/users', { body: user })).status, 409);
  librarian = (await login(user.email, user.password)).body.token;
  assert.equal((await call('GET', '/users', { token: librarian })).status, 403);
  assert.equal((await call('GET', '/books', { token: librarian })).status, 200);
  const update = (is_active) => call('PUT', `/users/${created.body.id}`, { body: { ...user, password: '', is_active } });
  assert.equal((await update(false)).status, 200);
  assert.equal((await call('GET', '/books', { token: librarian })).status, 401);
  await update(true);
  assert.equal((await login(user.email, user.password)).status, 200);
});

test('books: add, validate, search, edit', async () => {
  const bad = await call('POST', '/books', { body: { ...bookBody, title: ' ', isbn: '12', copies: -1 } });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['copies', 'isbn', 'title']);
  const created = await call('POST', '/books', { token: librarian, body: { ...bookBody, copies: 1 } });
  assert.equal(created.status, 201);
  book = created.body.id;
  assert.equal((await call('POST', '/books', { body: { ...bookBody, copies: 1 } })).status, 409);
  for (const term of ['things', 'achebe', '978-0-385', 'fiction']) {
    assert.equal((await call('GET', `/books?search=${term}`)).body.total, 1, term);
  }
  assert.equal((await call('GET', '/books?search=%25')).body.total, 0);
  assert.equal((await call('PUT', `/books/${book}`, { body: { ...bookBody, publisher: 'Heinemann', total_copies: 1 } })).status, 200);
});

test('members: register, update, search', async () => {
  const body = { full_name: 'Ada Obi', email: 'ada@test.local', phone: '+234 800 000 0000' };
  const created = await call('POST', '/members', { body });
  assert.equal(created.status, 201);
  assert.match(created.body.membership_id, /^MEM-\d{5}$/);
  member = created.body.id;
  assert.equal((await call('POST', '/borrowings', { body: { member_id: 999, book_id: book } })).status, 404);
  await call('PUT', `/members/${member}`, { body: { ...body, is_active: false } });
  assert.equal((await call('POST', '/borrowings', { body: { member_id: member, book_id: book } })).status, 409);
  await call('PUT', `/members/${member}`, { body: { ...body, is_active: true } });
  assert.equal((await call('GET', `/members?search=${created.body.membership_id}`)).body.total, 1);
});

test('acquisitions raise the quantities', async () => {
  const body = { book_id: book, source: 'donated', quantity: 2, received_date: '2024-01-05' };
  assert.equal((await call('POST', '/acquisitions', { body })).status, 201);
  assert.equal((await call('POST', '/acquisitions', { body: { ...body, received_date: '2999-01-01' } })).status, 400);
  assert.deepEqual(await copies(), { total: 3, available: 3 });
  assert.equal((await call('GET', '/acquisitions')).body.total, 2);
});

test('simultaneous borrowing never exceeds the available copies', async () => {
  const body = { member_id: member, book_id: book };
  const results = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/borrowings', { body })));
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(results.filter((r) => r.status === 409).length, 5);
  assert.deepEqual(await copies(), { total: 3, available: 0 });
  assert.equal((await call('DELETE', `/books/${book}`)).status, 409);
  assert.equal((await call('PUT', `/books/${book}`, { body: { ...bookBody, total_copies: 2 } })).status, 409);
});

test('overdue books, returning, dashboard', async () => {
  const { rows } = (await call('GET', '/borrowings?status=active')).body;
  await query('UPDATE borrowings SET due_date = DATE_SUB(CURRENT_DATE, INTERVAL 3 DAY) WHERE id = ?', [rows[0].id]);
  const overdue = (await call('GET', '/borrowings?status=overdue')).body;
  assert.equal(overdue.total, 1);
  assert.equal(overdue.rows[0].days_late, 3);
  const dash = (await call('GET', '/dashboard')).body;
  assert.deepEqual([dash.total_books, dash.available_copies, dash.borrowed_copies, dash.total_members, dash.overdue_books], [1, 0, 3, 1, 1]);

  const twice = await Promise.all([1, 2].map(() => call('POST', `/borrowings/${rows[0].id}/return`)));
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
  assert.deepEqual(await copies(), { total: 3, available: 1 });
});

test('reports', async () => {
  const expected = { borrowed: 2, returned: 1, overdue: 0, available: 1, 'new-books': 2, 'most-borrowed': 1, history: 3 };
  for (const [type, count] of Object.entries(expected)) {
    const res = await call('GET', `/reports/${type}`);
    assert.equal(res.status, 200, type);
    assert.equal(res.body.rows.length, count, type);
  }
  assert.equal((await call('GET', '/reports/new-books?from=2024-01-05&to=2024-01-05')).body.rows.length, 1);
  assert.equal((await call('GET', '/reports/constructor')).status, 404);
});

test('deleting a book keeps its history and frees its ISBN', async () => {
  for (const row of (await call('GET', '/borrowings?status=active')).body.rows) await call('POST', `/borrowings/${row.id}/return`);
  assert.equal((await call('DELETE', `/books/${book}`)).status, 204);
  assert.equal((await call('GET', '/books')).body.total, 0);
  assert.equal((await call('GET', '/borrowings?status=returned')).body.total, 3);
  assert.equal((await call('POST', '/books', { body: { ...bookBody, copies: 1 } })).status, 201);
});
