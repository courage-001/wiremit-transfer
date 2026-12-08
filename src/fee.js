// =============================================================
// Fee calculation (Task 2)
// =============================================================
// Rule: fee = 3% of the amount, with a minimum fee of USD 2.00.
//       total = amount + fee (what the customer pays).
//
// Bugs fixed from the original Python version:
//   1. 0.3 was 30%. 3% is 0.03.
//   2. `fee == 2` only COMPARED the values; it never set the fee.
//   3. round(fee) rounded to whole dollars (3.45 -> 3). Money needs cents.
//   4. Float maths gives errors like 0.1 + 0.2 = 0.30000000000000004,
//      so this version works in whole cents (integers) instead.

const FEE_PERCENT = 3;       // 3%
const MIN_FEE_CENTS = 200;   // USD 2.00

// Turn dollars into whole cents, e.g. 66.67 -> 6667
function toCents(dollars) {
  return Math.round(dollars * 100);
}

function calculateFee(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    throw new TypeError('amount must be a positive number');
  }

  const amountCents = toCents(amount);
  const percentFeeCents = Math.round((amountCents * FEE_PERCENT) / 100);
  const feeCents = Math.max(percentFeeCents, MIN_FEE_CENTS);

  return feeCents / 100; // back to dollars, e.g. 200 -> 2
}

// Amount, fee and total together, all added up in cents so they always match.
function calculateCharges(amount) {
  const fee = calculateFee(amount);
  const totalCents = toCents(amount) + toCents(fee);
  return { amount, fee, total: totalCents / 100 };
}

module.exports = { calculateFee, calculateCharges };
