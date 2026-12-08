// =============================================================
// The API (Task 3)
// =============================================================
// createApp() receives the database pool instead of creating it.
// This keeps the app easy to test: tests can pass in their own pool.

const express = require('express');
const { calculateCharges } = require('./fee');
const { validateNewTransfer, parseId, STATUSES } = require('./validation');

// The database returns snake_case and NUMERIC values as strings.
// The API returns camelCase and real numbers.
function toTransferJson(row) {
  return {
    id: row.id,
    customerId: row.customer_id,
    recipientId: row.recipient_id,
    amount: Number(row.amount),
    fee: Number(row.fee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.created_at,
  };
}

// Sends an error in the same shape every time: { error, message }
function sendError(res, httpStatus, message, details) {
  const body = { error: httpStatus === 400 ? 'Bad Request' : errorNames[httpStatus], message };
  if (details) body.details = details;
  return res.status(httpStatus).json(body);
}

const errorNames = {
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

function createApp(db) {
  const app = express();
  app.use(express.json());

  // ---------------------------------------------------------
  // GET /health - is the API up and can it reach the database?
  // ---------------------------------------------------------
  app.get('/health', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (err) {
      res.status(503).json({ status: 'error', message: 'Database is unreachable' });
    }
  });

  // ---------------------------------------------------------
  // POST /transfers - create a new PENDING transfer
  // ---------------------------------------------------------
  app.post('/transfers', async (req, res) => {
    // 1. Check the shape of the input
    const errors = validateNewTransfer(req.body);
    if (errors.length > 0) {
      return sendError(res, 400, errors[0], errors);
    }
    const { customerId, recipientId, amount } = req.body;

    // 2. Check the customer exists
    const customer = await db.query('SELECT id FROM customers WHERE id = $1', [customerId]);
    if (customer.rows.length === 0) {
      return sendError(res, 400, `Customer ${customerId} does not exist`);
    }

    // 3. Check the recipient belongs to this customer
    const recipient = await db.query(
      'SELECT id FROM recipients WHERE id = $1 AND customer_id = $2',
      [recipientId, customerId]
    );
    if (recipient.rows.length === 0) {
      return sendError(res, 400, `Recipient ${recipientId} does not belong to customer ${customerId}`);
    }

    // 4. Work out the fee and total, then save as PENDING
    const { fee, total } = calculateCharges(amount);
    const result = await db.query(
      `INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status)
       VALUES ($1, $2, $3, $4, $5, 'PENDING')
       RETURNING *`,
      [customerId, recipientId, amount, fee, total]
    );

    res.status(201).json(toTransferJson(result.rows[0]));
  });

  // ---------------------------------------------------------
  // GET /transfers/:id - one transfer
  // ---------------------------------------------------------
  app.get('/transfers/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return sendError(res, 400, 'Transfer id must be a positive whole number');
    }

    const result = await db.query('SELECT * FROM transfers WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return sendError(res, 404, `Transfer ${id} not found`);
    }

    res.json(toTransferJson(result.rows[0]));
  });

  // ---------------------------------------------------------
  // PATCH /transfers/:id/cancel - cancel a PENDING transfer
  // ---------------------------------------------------------
  app.patch('/transfers/:id/cancel', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return sendError(res, 400, 'Transfer id must be a positive whole number');
    }

    // One UPDATE that only changes the row if it is still PENDING.
    // If two requests arrive at the same time, only one can succeed,
    // so a transfer can never be cancelled after it was PAID.
    const updated = await db.query(
      `UPDATE transfers SET status = 'CANCELLED'
       WHERE id = $1 AND status = 'PENDING'
       RETURNING *`,
      [id]
    );
    if (updated.rows.length === 1) {
      return res.json(toTransferJson(updated.rows[0]));
    }

    // Nothing was updated: either it does not exist, or it is not PENDING
    const existing = await db.query('SELECT status FROM transfers WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return sendError(res, 404, `Transfer ${id} not found`);
    }
    return sendError(
      res, 409,
      `Transfer ${id} cannot be cancelled because its status is ${existing.rows[0].status}`
    );
  });

  // ---------------------------------------------------------
  // GET /customers/:id/transfers?status=PAID - a customer's transfers
  // ---------------------------------------------------------
  app.get('/customers/:id/transfers', async (req, res) => {
    const customerId = parseId(req.params.id);
    if (customerId === null) {
      return sendError(res, 400, 'Customer id must be a positive whole number');
    }

    // Optional ?status= filter (accepts any letter case, e.g. "paid")
    let status = null;
    if (req.query.status !== undefined) {
      status = String(req.query.status).toUpperCase();
      if (!STATUSES.includes(status)) {
        return sendError(res, 400, `status must be one of: ${STATUSES.join(', ')}`);
      }
    }

    const customer = await db.query('SELECT id FROM customers WHERE id = $1', [customerId]);
    if (customer.rows.length === 0) {
      return sendError(res, 404, `Customer ${customerId} not found`);
    }

    // When status is null, "$2::text IS NULL" is true, so no filter is applied
    const result = await db.query(
      `SELECT * FROM transfers
       WHERE customer_id = $1
         AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC, id DESC`,
      [customerId, status]
    );

    res.json(result.rows.map(toTransferJson));
  });

  // ---------------------------------------------------------
  // Anything else: 404, then a catch-all error handler
  // ---------------------------------------------------------
  app.use((req, res) => sendError(res, 404, `Route ${req.method} ${req.path} not found`));

  // Express calls this when a route throws an error (needs all 4 arguments)
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return sendError(res, 400, 'Request body must be valid JSON');
    }
    console.error(err);
    return sendError(res, 500, 'Something went wrong');
  });

  return app;
}

module.exports = { createApp };
