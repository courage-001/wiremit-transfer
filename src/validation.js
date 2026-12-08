// =============================================================
// Input validation for the API
// =============================================================
// Each function returns a list of error messages.
// An empty list means the input is valid.

const MIN_AMOUNT = 10;
const MAX_AMOUNT = 1000;
const STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'];

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

// Checks the body of POST /transfers
function validateNewTransfer(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be a JSON object'];
  }

  const errors = [];
  const { customerId, recipientId, amount } = body;

  if (!isPositiveInteger(customerId)) {
    errors.push('customerId is required and must be a positive whole number');
  }
  if (!isPositiveInteger(recipientId)) {
    errors.push('recipientId is required and must be a positive whole number');
  }

  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    errors.push('amount is required and must be a number');
  } else if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    errors.push(`amount must be between ${MIN_AMOUNT} and ${MAX_AMOUNT} USD`);
  } else if (Math.round(amount * 100) !== Number((amount * 100).toFixed(6))) {
    // e.g. 10.555 has more than 2 decimal places, which is not valid money
    errors.push('amount can have at most 2 decimal places');
  }

  return errors;
}

// Turns a URL id like "12" into the number 12, or null if it is not valid
function parseId(text) {
  if (!/^[1-9][0-9]{0,9}$/.test(text)) return null;
  const id = Number(text);
  return id <= 2147483647 ? id : null; // largest value a SERIAL column can hold
}

module.exports = { validateNewTransfer, parseId, STATUSES };
