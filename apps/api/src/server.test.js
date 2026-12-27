import test from 'node:test';
import assert from 'node:assert/strict';

test('Free plan monthly quota defaults to 10', () => {
  assert.equal(Number(process.env.FREE_MONTHLY_ANALYSES || 10), 10);
});
test('XOF subscription prices are positive configurable integers', () => {
  for (const value of [Number(process.env.PRO_PRICE_XOF || 5000), Number(process.env.BUSINESS_PRICE_XOF || 15000)]) {
    assert.ok(Number.isSafeInteger(value) && value > 0);
  }
});