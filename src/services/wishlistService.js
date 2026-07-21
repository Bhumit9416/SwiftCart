const pool = require('../db/pool');
const { createError } = require('../middleware/errorHandler');

async function listWishlist(userId) {
  const { rows } = await pool.query(
    `SELECT w.id, w.product_id, w.created_at, p.sku, p.name, p.price_cents, p.inventory
     FROM wishlists w
     JOIN products p ON p.id = w.product_id
     WHERE w.user_id = $1 AND p.deleted_at IS NULL
     ORDER BY w.created_at DESC`,
    [userId]
  );
  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    sku: r.sku,
    name: r.name,
    priceCents: r.price_cents,
    inventory: r.inventory,
    createdAt: r.created_at,
  }));
}

async function addWishlist(userId, productId) {
  const product = await pool.query(
    `SELECT id FROM products WHERE id = $1 AND deleted_at IS NULL AND is_active = TRUE`,
    [productId]
  );
  if (!product.rows[0]) throw createError(404, 'Product not found');

  await pool.query(
    `INSERT INTO wishlists (user_id, product_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, product_id) DO NOTHING`,
    [userId, productId]
  );
  return listWishlist(userId);
}

async function removeWishlist(userId, productId) {
  await pool.query(`DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2`, [
    userId,
    productId,
  ]);
  return listWishlist(userId);
}

module.exports = { listWishlist, addWishlist, removeWishlist };
