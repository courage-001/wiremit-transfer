// Unit tests for the fee calculation.
// Uses Node's built-in test runner, so no extra packages are needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateFee, calculateCharges } = require('../src/fee');

// The five cases from the brief: [amount, expected fee]
const cases = [
  [10.0, 2.0],     // 3% = 0.30, so the minimum fee applies
  [50.0, 2.0],     // 3% = 1.50, so the minimum fee applies
  [66.67, 2.0],    // 3% = 2.0001, which rounds to 2.00
  [100.0, 3.0],    // 3% = 3.00
  [1000.0, 30.0],  // 3% = 30.00
];

for (const [amount, expectedFee] of cases) {
  test(`fee for ${amount.toFixed(2)} is ${expectedFee.toFixed(2)}`, () => {
    assert.equal(calculateFee(amount), expectedFee);
  });
}

test('fee keeps cents instead of rounding to whole dollars', () => {
  assert.equal(calculateFee(250), 7.5);
  assert.equal(calculateFee(75), 2.25);
});

test('total is amount plus fee, with no floating-point error', () => {
  assert.deepEqual(calculateCharges(66.67), { amount: 66.67, fee: 2, total: 68.67 });
  assert.deepEqual(calculateCharges(10.1), { amount: 10.1, fee: 2, total: 12.1 });
  assert.deepEqual(calculateCharges(1000), { amount: 1000, fee: 30, total: 1030 });
});

test('rejects amounts that are not positive numbers', () => {
  assert.throws(() => calculateFee(0), TypeError);
  assert.throws(() => calculateFee(-5), TypeError);
  assert.throws(() => calculateFee('100'), TypeError);
  assert.throws(() => calculateFee(NaN), TypeError);
});
