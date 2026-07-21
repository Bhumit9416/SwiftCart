const pool = require('../db/pool');
const { cacheDel, cacheDelByPattern } = require('../db/redis');
const { createError } = require('../middleware/errorHandler');

async function listReviews(productId) {
  const { rows } = await pool.query(
    `SELECT r.*, u.full_name
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.product_id = $1
     ORDER BY r.created_at DESC`,
    [productId]
  );
  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    userId: r.user_id,
    userName: r.full_name,
    rating: r.rating,
    title: r.title,
    body: r.body,
    createdAt: r.created_at,
  }));
}

async function upsertReview(userId, productId, { rating, title = '', body = '' }) {
  if (!rating || rating < 1 || rating > 5) throw createError(400, 'rating must be 1-5');

  const product = await pool.query(
    `SELECT id FROM products WHERE id = $1 AND deleted_at IS NULL`,
    [productId]
  );
  if (!product.rows[0]) throw createError(404, 'Product not found');

  const { rows } = await pool.query(
    `INSERT INTO reviews (product_id, user_id, rating, title, body)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (product_id, user_id)
     DO UPDATE SET rating = EXCLUDED.rating, title = EXCLUDED.title, body = EXCLUDED.body, updated_at = NOW()
     RETURNING *`,
    [productId, userId, rating, title, body]
  );

  await cacheDel(`products:item:v2:${productId}`);
  await cacheDelByPattern('products:list:*');
  return {
    id: rows[0].id,
    productId,
    userId,
    rating: rows[0].rating,
    title: rows[0].title,
    body: rows[0].body,
    createdAt: rows[0].created_at,
  };
}

module.exports = { listReviews, upsertReview };
