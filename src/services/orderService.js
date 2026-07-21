const pool = require('../db/pool');
const { cacheDel, cacheDelByPattern } = require('../db/redis');
const { clearCart } = require('./cartService');
const { createError } = require('../middleware/errorHandler');

function mapOrder(row, items = []) {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    totalCents: row.total_cents,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
}

/**
 * Place order inside a single DB transaction.
 * Locks product rows (FOR UPDATE) so concurrent checkouts cannot oversell.
 */
async function checkout(userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const cartResult = await client.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.price_cents, p.inventory
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = $1 AND p.is_active = TRUE
       FOR UPDATE OF p`,
      [userId]
    );

    if (!cartResult.rows.length) {
      throw createError(400, 'Cart is empty');
    }

    let totalCents = 0;
    const orderItems = [];

    for (const row of cartResult.rows) {
      if (row.quantity > row.inventory) {
        throw createError(
          409,
          `Insufficient inventory for ${row.name}. Available: ${row.inventory}, requested: ${row.quantity}`
        );
      }

      const lineTotal = row.quantity * row.price_cents;
      totalCents += lineTotal;
      orderItems.push({
        productId: row.product_id,
        productName: row.name,
        unitPriceCents: row.price_cents,
        quantity: row.quantity,
        lineTotalCents: lineTotal,
      });
    }

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, status, total_cents)
       VALUES ($1, 'paid', $2)
       RETURNING id, user_id, status, total_cents, created_at, updated_at`,
      [userId, totalCents]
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

      // Atomic decrement with guard — second safety net against oversell
      const update = await client.query(
        `UPDATE products
         SET inventory = inventory - $1, updated_at = NOW()
         WHERE id = $2 AND inventory >= $1
         RETURNING id`,
        [item.quantity, item.productId]
      );
      if (!update.rows.length) {
        throw createError(409, `Inventory conflict for ${item.productName}`);
      }

      await cacheDel(`products:item:${item.productId}`, `products:inventory:${item.productId}`);
    }

    await clearCart(userId, client);
    await client.query('COMMIT');
    await cacheDelByPattern('products:list:*');

    return mapOrder(order, orderItems);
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
    `SELECT id, user_id, status, total_cents, created_at, updated_at
     FROM orders
     ${where}
     ORDER BY created_at DESC`,
    params
  );
  return rows.map((row) => mapOrder(row));
}

async function getOrder(orderId, userId, role) {
  const { rows } = await pool.query(
    `SELECT id, user_id, status, total_cents, created_at, updated_at
     FROM orders WHERE id = $1`,
    [orderId]
  );
  const order = rows[0];
  if (!order) throw createError(404, 'Order not found');
  if (role !== 'admin' && order.user_id !== userId) {
    throw createError(403, 'Forbidden');
  }

  const itemsResult = await pool.query(
    `SELECT product_id, product_name, unit_price_cents, quantity, line_total_cents
     FROM order_items WHERE order_id = $1`,
    [orderId]
  );

  return mapOrder(
    order,
    itemsResult.rows.map((item) => ({
      productId: item.product_id,
      productName: item.product_name,
      unitPriceCents: item.unit_price_cents,
      quantity: item.quantity,
      lineTotalCents: item.line_total_cents,
    }))
  );
}

module.exports = { checkout, listOrders, getOrder };
