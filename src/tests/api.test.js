// =============================================================
// API tests - run against a real PostgreSQL database
// =============================================================
// Before the tests, the database is reset with schema.sql and seed.sql,
// so every run starts from the same known data.
// Needs DB_HOST, DB_USER, DB_PASSWORD, DB_NAME (see README).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../src/app');
const { createPool } = require('../src/db');

let pool;
let server;
let baseUrl;

// Small helper: sends a request and returns { status, body }
async function call(method, url, body) {
  const options = { method, headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) {
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(baseUrl + url, options);
  return { status: res.status, body: await res.json() };
}

before(async () => {
  pool = createPool();
  const dbFolder = path.join(__dirname, '..', 'db');
  await pool.query(fs.readFileSync(path.join(dbFolder, 'schema.sql'), 'utf8'));
  await pool.query(fs.readFileSync(path.join(dbFolder, 'seed.sql'), 'utf8'));

  // Port 0 means "pick any free port"
  server = createApp(pool).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

// ---------------- GET /health ----------------
test('GET /health returns ok when the database is reachable', async () => {
  const res = await call('GET', '/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok' });
});

// ---------------- POST /transfers ----------------
test('POST /transfers creates a PENDING transfer with the right fee and total', async () => {
  const res = await call('POST', '/transfers', { customerId: 1, recipientId: 1, amount: 100 });
  assert.equal(res.status, 201);
  assert.equal(res.body.customerId, 1);
  assert.equal(res.body.recipientId, 1);
  assert.equal(res.body.amount, 100);
  assert.equal(res.body.fee, 3);
  assert.equal(res.body.total, 103);
  assert.equal(res.body.status, 'PENDING');
  assert.ok(res.body.id > 0);
});

test('POST /transfers applies the USD 2.00 minimum fee', async () => {
  const res = await call('POST', '/transfers', { customerId: 2, recipientId: 3, amount: 66.67 });
  assert.equal(res.status, 201);
  assert.equal(res.body.fee, 2);
  assert.equal(res.body.total, 68.67);
});

test('POST /transfers rejects an amount below 10 with 400', async () => {
  const res = await call('POST', '/transfers', { customerId: 1, recipientId: 1, amount: 5 });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /between 10 and 1000/);
});

test('POST /transfers rejects an amount above 1000 with 400', async () => {
  const res = await call('POST', '/transfers', { customerId: 1, recipientId: 1, amount: 1000.01 });
  assert.equal(res.status, 400);
});

test('POST /transfers lists every problem when fields are missing', async () => {
  const res = await call('POST', '/transfers', {});
  assert.equal(res.status, 400);
  assert.equal(res.body.details.length, 3);
});

test('POST /transfers rejects a recipient that belongs to another customer', async () => {
  // Recipient 3 belongs to customer 2, not customer 1
  const res = await call('POST', '/transfers', { customerId: 1, recipientId: 3, amount: 50 });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /does not belong to customer 1/);
});

test('POST /transfers rejects a customer that does not exist', async () => {
  const res = await call('POST', '/transfers', { customerId: 999, recipientId: 1, amount: 50 });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /Customer 999 does not exist/);
});

test('POST /transfers rejects broken JSON with 400', async () => {
  const res = await call('POST', '/transfers', '{ "customerId": 1, ');
  assert.equal(res.status, 400);
  assert.match(res.body.message, /valid JSON/);
});

// ---------------- GET /transfers/:id ----------------
test('GET /transfers/:id returns one transfer', async () => {
  const res = await call('GET', '/transfers/1');
  assert.equal(res.status, 200);
  assert.equal(res.body.id, 1);
  assert.equal(res.body.status, 'PENDING');
});

test('GET /transfers/:id returns 404 for a missing transfer', async () => {
  const res = await call('GET', '/transfers/99999');
  assert.equal(res.status, 404);
});

test('GET /transfers/:id returns 400 for an id that is not a number', async () => {
  const res = await call('GET', '/transfers/abc');
  assert.equal(res.status, 400);
});

// ---------------- PATCH /transfers/:id/cancel ----------------
test('PATCH /transfers/:id/cancel cancels a PENDING transfer, then returns 409 the second time', async () => {
  const created = await call('POST', '/transfers', { customerId: 1, recipientId: 2, amount: 20 });

  const first = await call('PATCH', `/transfers/${created.body.id}/cancel`);
  assert.equal(first.status, 200);
  assert.equal(first.body.status, 'CANCELLED');

  const second = await call('PATCH', `/transfers/${created.body.id}/cancel`);
  assert.equal(second.status, 409);
  assert.match(second.body.message, /CANCELLED/);
});

test('PATCH /transfers/:id/cancel returns 409 for a PAID transfer', async () => {
  const res = await call('PATCH', '/transfers/5/cancel'); // transfer 5 is PAID in seed.sql
  assert.equal(res.status, 409);
});

test('PATCH /transfers/:id/cancel returns 404 for a missing transfer', async () => {
  const res = await call('PATCH', '/transfers/99999/cancel');
  assert.equal(res.status, 404);
});

// ---------------- GET /customers/:id/transfers ----------------
test('GET /customers/:id/transfers lists transfers newest first', async () => {
  const res = await call('GET', '/customers/1/transfers');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  for (const t of res.body) assert.equal(t.customerId, 1);
  for (let i = 1; i < res.body.length; i++) {
    assert.ok(new Date(res.body[i - 1].createdAt) >= new Date(res.body[i].createdAt));
  }
});

test('GET /customers/:id/transfers?status=PAID only returns PAID transfers', async () => {
  const res = await call('GET', '/customers/1/transfers?status=PAID');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  for (const t of res.body) assert.equal(t.status, 'PAID');
});

test('GET /customers/:id/transfers rejects an unknown status with 400', async () => {
  const res = await call('GET', '/customers/1/transfers?status=DONE');
  assert.equal(res.status, 400);
});

test('GET /customers/:id/transfers returns an empty list for a customer with no transfers', async () => {
  const res = await call('GET', '/customers/4/transfers');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test('GET /customers/:id/transfers returns 404 for a missing customer', async () => {
  const res = await call('GET', '/customers/999/transfers');
  assert.equal(res.status, 404);
});
