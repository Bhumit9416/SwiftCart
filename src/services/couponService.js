const pool = require('../db/pool');
const { createError } = require('../middleware/errorHandler');

function mapCoupon(row) {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    percentOff: row.percent_off,
    amountOffCents: row.amount_off_cents,
    minSubtotalCents: row.min_subtotal_cents,
    maxRedemptions: row.max_redemptions,
    redeemedCount: row.redeemed_count,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    isActive: row.is_active,
  };
}

async function preview(code, subtotalCents = 0) {
  const { rows } = await pool.query(`SELECT * FROM coupons WHERE UPPER(code) = UPPER($1)`, [code]);
  const coupon = rows[0];
  if (!coupon || !coupon.is_active) throw createError(404, 'Coupon not found');
  if (coupon.ends_at && new Date(coupon.ends_at) < new Date()) {
    throw createError(400, 'Coupon expired');
  }

  let discountCents = 0;
  let eligible = subtotalCents >= coupon.min_subtotal_cents;
  if (eligible) {
    if (coupon.percent_off) discountCents = Math.floor((subtotalCents * coupon.percent_off) / 100);
    if (coupon.amount_off_cents) discountCents = coupon.amount_off_cents;
    discountCents = Math.min(discountCents, subtotalCents);
  }

  return {
    coupon: mapCoupon(coupon),
    eligible,
    discountCents,
    finalCents: Math.max(0, subtotalCents - discountCents),
  };
}

async function listCoupons() {
  const { rows } = await pool.query(`SELECT * FROM coupons ORDER BY created_at DESC`);
  return rows.map(mapCoupon);
}

async function createCoupon(input) {
  const {
    code,
    description = '',
    percentOff = null,
    amountOffCents = null,
    minSubtotalCents = 0,
    maxRedemptions = null,
    endsAt = null,
  } = input;
  if (!code) throw createError(400, 'code is required');
  if (!percentOff && !amountOffCents) {
    throw createError(400, 'percentOff or amountOffCents is required');
  }

  const { rows } = await pool.query(
    `INSERT INTO coupons
       (code, description, percent_off, amount_off_cents, min_subtotal_cents, max_redemptions, ends_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      code.toUpperCase(),
      description,
      percentOff,
      amountOffCents,
      minSubtotalCents,
      maxRedemptions,
      endsAt,
    ]
  );
  return mapCoupon(rows[0]);
}

module.exports = { preview, listCoupons, createCoupon };
