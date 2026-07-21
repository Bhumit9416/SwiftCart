const pool = require('../db/pool');
const { createError } = require('../middleware/errorHandler');

function mapCartItem(row) {
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    name: row.name,
    unitPriceCents: row.price_cents,
    inventory: row.inventory,
    quantity: row.quantity,
    lineTotalCents: row.quantity * row.price_cents,
  };
}

async function getCart(userId) {
  const { rows } = await pool.query(
    `SELECT ci.id, ci.product_id, ci.quantity, p.sku, p.name, p.price_cents, p.inventory
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1 AND p.is_active = TRUE AND p.deleted_at IS NULL
     ORDER BY ci.created_at ASC`,
    [userId]
  );

  const items = rows.map(mapCartItem);
  const subtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  return { items, subtotalCents, itemCount: items.reduce((n, i) => n + i.quantity, 0) };
}

async function upsertCartItem(userId, productId, quantity) {
  if (!productId || !Number.isInteger(quantity) || quantity < 1) {
    throw createError(400, 'productId and quantity (>= 1) are required');
  }

  const productResult = await pool.query(
    `SELECT id, inventory, reserved, is_active, deleted_at FROM products WHERE id = $1`,
    [productId]
  );
  const product = productResult.rows[0];
  if (!product || !product.is_active || product.deleted_at) {
    throw createError(404, 'Product not found');
  }
  const available = product.inventory - (product.reserved || 0);
  if (quantity > available) {
    throw createError(400, `Only ${available} units available`);
  }

  await pool.query(
    `INSERT INTO cart_items (user_id, product_id, quantity)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, product_id)
     DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = NOW()`,
    [userId, productId, quantity]
  );

  return getCart(userId);
}

async function removeCartItem(userId, productId) {
  await pool.query(
    `DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2`,
    [userId, productId]
  );
  return getCart(userId);
}

async function clearCart(userId, client = pool) {
  await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [userId]);
}

module.exports = {
  getCart,
  upsertCartItem,
  removeCartItem,
  clearCart,
};
