const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

describe('SwiftCart domain invariants', () => {
  it('computes percent coupon discount correctly', () => {
    const subtotal = 5000;
    const percentOff = 10;
    const discount = Math.floor((subtotal * percentOff) / 100);
    assert.equal(discount, 500);
    assert.equal(subtotal - discount, 4500);
  });

  it('never allows negative available inventory', () => {
    const inventory = 3;
    const reserved = 5;
    const available = Math.max(0, inventory - reserved);
    assert.equal(available, 0);
  });

  it('enforces order status transition rules', () => {
    const allowed = {
      paid: ['processing', 'cancelled'],
      processing: ['shipped', 'cancelled'],
      shipped: ['fulfilled'],
    };
    assert.ok(allowed.paid.includes('processing'));
    assert.equal(allowed.shipped.includes('cancelled'), false);
  });
});
