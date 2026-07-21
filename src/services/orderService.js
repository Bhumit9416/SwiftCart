const pool = require('../db/pool');
const { cacheDel, cacheDelByPattern } = require('../db/redis');
const { clearCart } = require('./cartService');
const { createError } = require('../middleware/errorHandler');
const { writeAudit } = require('../utils/audit');

function mapOrder(row, items = [], payment = null) {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    totalCents: row.total_cents,
    couponId: row.coupon_id,
    shippingAddress: row.shipping_address || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
    payment,
  };
}

async function applyCoupon(client, code, subtotalCents, userId) {
  if (!code) return { coupon: null, discountCents: 0 };
  const { rows } = await client.query(
    `SELECT * FROM coupons
     WHERE UPPER(code) = UPPER($1)
     FOR UPDATE`,
    [code]
  );
  const coupon = rows[0];
  if (!coupon || !coupon.is_active) throw createError(400, 'Invalid coupon');
  if (coupon.ends_at && new Date(coupon.ends_at) < new Date()) {
    throw createError(400, 'Coupon expired');
  }
  if (coupon.max_redemptions != null && coupon.redeemed_count >= coupon.max_redemptions) {
    throw createError(400, 'Coupon redemption limit reached');
  }
  if (subtotalCents < coupon.min_subtotal_cents) {
    throw createError(400, `Coupon requires subtotal of at least ${coupon.min_subtotal_cents} cents`);
  }

  let discountCents = 0;
  if (coupon.percent_off) {
    discountCents = Math.floor((subtotalCents * coupon.percent_off) / 100);
  } else if (coupon.amount_off_cents) {
    discountCents = coupon.amount_off_cents;
  }
  discountCents = Math.min(discountCents, subtotalCents);
  return { coupon, discountCents };
}

async function getCachedIdempotent(userId, key) {
  if (!key) return null;
  const { rows } = await pool.query(
    `SELECT response_status, response_body, expires_at
     FROM idempotency_keys
     WHERE key = $1 AND user_id = $2`,
    [key, userId]
  );
  if (!rows[0]) return null;
  if (new Date(rows[0].expires_at) < new Date()) return null;
  return { status: rows[0].response_status, body: rows[0].response_body };
}

async function saveIdempotent(userId, key, status, body) {
  if (!key) return;
  await pool.query(
    `INSERT INTO idempotency_keys (key, user_id, response_status, response_body, expires_at)
     VALUES ($1, $2, $3, $4::jsonb, NOW() + INTERVAL '24 hours')
     ON CONFLICT (key) DO NOTHING`,
    [key, userId, status, JSON.stringify(body)]
  );
}

/**
 * Place order inside a single DB transaction.
 * Locks product rows (FOR UPDATE) so concurrent checkouts cannot oversell.
 * Supports coupons, mock payment capture, and idempotency keys.
 */
async function checkout(userId, { couponCode, shippingAddress = {}, idempotencyKey } = {}) {
  const cached = await getCachedIdempotent(userId, idempotencyKey);
  if (cached) return cached.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cartResult = await client.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.price_cents, p.inventory, p.reserved
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = $1 AND p.is_active = TRUE AND p.deleted_at IS NULL
       FOR UPDATE OF p`,
      [userId]
    );

    if (!cartResult.rows.length) throw createError(400, 'Cart is empty');

    let subtotalCents = 0;
    const orderItems = [];

    for (const row of cartResult.rows) {
      const available = row.inventory - row.reserved;
      if (row.quantity > available) {
        throw createError(
          409,
          `Insufficient inventory for ${row.name}. Available: ${available}, requested: ${row.quantity}`
        );
      }
      const lineTotal = row.quantity * row.price_cents;
      subtotalCents += lineTotal;
      orderItems.push({
        productId: row.product_id,
        productName: row.name,
        unitPriceCents: row.price_cents,
        quantity: row.quantity,
        lineTotalCents: lineTotal,
      });
    }

    const { coupon, discountCents } = await applyCoupon(
      client,
      couponCode,
      subtotalCents,
      userId
    );
    const totalCents = subtotalCents - discountCents;

    const orderResult = await client.query(
      `INSERT INTO orders
         (user_id, status, subtotal_cents, discount_cents, total_cents, coupon_id, shipping_address, idempotency_key)
       VALUES ($1, 'paid', $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING *`,
      [
        userId,
        subtotalCents,
        discountCents,
        totalCents,
        coupon ? coupon.id : null,
        JSON.stringify(shippingAddress || {}),
        idempotencyKey || null,
      ]
    );
    const order = orderResult.rows[0];

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items
           (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          order.id,
          item.productId,
          item.productName,
          item.unitPriceCents,
          item.quantity,
          item.lineTotalCents,
        ]
      );

      const update = await client.query(
        `UPDATE products
         SET inventory = inventory - $1, updated_at = NOW()
         WHERE id = $2 AND inventory - reserved >= $1
         RETURNING id`,
        [item.quantity, item.productId]
      );
      if (!update.rows.length) {
        throw createError(409, `Inventory conflict for ${item.productName}`);
      }
      await cacheDel(`products:item:v2:${item.productId}`, `products:inventory:${item.productId}`);
    }

    if (coupon) {
      await client.query(
        `UPDATE coupons SET redeemed_count = redeemed_count + 1 WHERE id = $1`,
        [coupon.id]
      );
      await client.query(
        `INSERT INTO coupon_redemptions (coupon_id, user_id, order_id)
         VALUES ($1, $2, $3)`,
        [coupon.id, userId, order.id]
      );
    }

    const paymentResult = await client.query(
      `INSERT INTO payments (order_id, provider, status, amount_cents, provider_ref, raw_response)
       VALUES ($1, 'swiftpay_mock', 'captured', $2, $3, $4::jsonb)
       RETURNING *`,
      [
        order.id,
        totalCents,
        `pay_${order.id.slice(0, 8)}`,
        JSON.stringify({ simulated: true, method: 'card', last4: '4242' }),
      ]
    );

    await clearCart(userId, client);
    await client.query('COMMIT');
    await cacheDelByPattern('products:list:*');

    const payload = mapOrder(order, orderItems, {
      id: paymentResult.rows[0].id,
      status: paymentResult.rows[0].status,
      amountCents: paymentResult.rows[0].amount_cents,
      providerRef: paymentResult.rows[0].provider_ref,
    });

    await writeAudit({
      actorId: userId,
      action: 'order.checkout',
      entityType: 'order',
      entityId: order.id,
      meta: { totalCents, couponCode: couponCode || null },
    });
    await saveIdempotent(userId, idempotencyKey, 201, payload);
    return payload;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listOrders(userId, role) {
  const params = [];
  let where = '';
  if (role !== 'admin') {
    params.push(userId);
    where = 'WHERE user_id = $1';
  }

  const { rows } = await pool.query(
    `SELECT * FROM orders ${where} ORDER BY created_at DESC`,
    params
  );
  return rows.map((row) => mapOrder(row));
}

async function getOrder(orderId, userId, role) {
  const { rows } = await pool.query(`SELECT * FROM orders WHERE id = $1`, [orderId]);
  const order = rows[0];
  if (!order) throw createError(404, 'Order not found');
  if (role !== 'admin' && order.user_id !== userId) throw createError(403, 'Forbidden');

  const itemsResult = await pool.query(
    `SELECT product_id, product_name, unit_price_cents, quantity, line_total_cents
     FROM order_items WHERE order_id = $1`,
    [orderId]
  );
  const paymentResult = await pool.query(`SELECT * FROM payments WHERE order_id = $1`, [orderId]);

  return mapOrder(
    order,
    itemsResult.rows.map((item) => ({
      productId: item.product_id,
      productName: item.product_name,
      unitPriceCents: item.unit_price_cents,
      quantity: item.quantity,
      lineTotalCents: item.line_total_cents,
    })),
    paymentResult.rows[0]
      ? {
          id: paymentResult.rows[0].id,
          status: paymentResult.rows[0].status,
          amountCents: paymentResult.rows[0].amount_cents,
          providerRef: paymentResult.rows[0].provider_ref,
        }
      : null
  );
}

const ALLOWED_TRANSITIONS = {
  paid: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['fulfilled'],
  fulfilled: ['refunded'],
  cancelled: [],
  refunded: [],
  pending: ['paid', 'cancelled'],
};

async function updateOrderStatus(orderId, status, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    const order = rows[0];
    if (!order) throw createError(404, 'Order not found');

    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(status)) {
      throw createError(400, `Cannot transition from ${order.status} to ${status}`);
    }

    const updated = await client.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, orderId]
    );

    if (status === 'refunded') {
      await client.query(
        `UPDATE payments SET status = 'refunded', updated_at = NOW() WHERE order_id = $1`,
        [orderId]
      );
    }

    await client.query('COMMIT');
    await writeAudit({
      actorId,
      action: 'order.status_update',
      entityType: 'order',
      entityId: orderId,
      meta: { from: order.status, to: status },
    });
    return mapOrder(updated.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { checkout, listOrders, getOrder, updateOrderStatus };
