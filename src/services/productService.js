const pool = require('../db/pool');
const { cacheGet, cacheSet, cacheDel, cacheDelByPattern } = require('../db/redis');
const { createError } = require('../middleware/errorHandler');

function mapProduct(row) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    inventory: row.inventory,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function listProducts({ page = 1, limit = 20, q } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;
  const queryKey = (q || '').trim().toLowerCase();
  const cacheKey = `products:list:${safePage}:${safeLimit}:${queryKey}`;

  const cached = await cacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const params = [];
  let where = 'WHERE is_active = TRUE';
  if (queryKey) {
    params.push(`%${queryKey}%`);
    where += ` AND (LOWER(name) LIKE $${params.length} OR LOWER(sku) LIKE $${params.length})`;
  }

  params.push(safeLimit, offset);
  const { rows } = await pool.query(
    `SELECT id, sku, name, description, price_cents, inventory, is_active, created_at, updated_at
     FROM products
     ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const countParams = queryKey ? [`%${queryKey}%`] : [];
  const countWhere = queryKey
    ? 'WHERE is_active = TRUE AND (LOWER(name) LIKE $1 OR LOWER(sku) LIKE $1)'
    : 'WHERE is_active = TRUE';
  const countResult = await pool.query(`SELECT COUNT(*)::int AS total FROM products ${countWhere}`, countParams);

  const payload = {
    items: rows.map(mapProduct),
    page: safePage,
    limit: safeLimit,
    total: countResult.rows[0].total,
    cached: false,
  };

  await cacheSet(cacheKey, payload);
  return payload;
}

async function getProduct(id) {
  const cacheKey = `products:item:${id}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const { rows } = await pool.query(
    `SELECT id, sku, name, description, price_cents, inventory, is_active, created_at, updated_at
     FROM products WHERE id = $1 AND is_active = TRUE`,
    [id]
  );
  if (!rows[0]) throw createError(404, 'Product not found');

  const product = mapProduct(rows[0]);
  await cacheSet(cacheKey, product);
  return { ...product, cached: false };
}

async function getInventory(id) {
  const cacheKey = `products:inventory:${id}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const { rows } = await pool.query(
    `SELECT id, sku, inventory FROM products WHERE id = $1 AND is_active = TRUE`,
    [id]
  );
  if (!rows[0]) throw createError(404, 'Product not found');

  const payload = {
    productId: rows[0].id,
    sku: rows[0].sku,
    inventory: rows[0].inventory,
  };
  await cacheSet(cacheKey, payload, 60);
  return { ...payload, cached: false };
}

async function createProduct(input) {
  const { sku, name, description = '', priceCents, inventory = 0 } = input;
  if (!sku || !name || priceCents == null) {
    throw createError(400, 'sku, name, and priceCents are required');
  }

  const { rows } = await pool.query(
    `INSERT INTO products (sku, name, description, price_cents, inventory)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, sku, name, description, price_cents, inventory, is_active, created_at, updated_at`,
    [sku, name, description, priceCents, inventory]
  );

  await cacheDelByPattern('products:list:*');
  return mapProduct(rows[0]);
}

async function updateProduct(id, input) {
  const fields = [];
  const values = [];
  const map = {
    sku: 'sku',
    name: 'name',
    description: 'description',
    priceCents: 'price_cents',
    inventory: 'inventory',
    isActive: 'is_active',
  };

  for (const [key, column] of Object.entries(map)) {
    if (input[key] !== undefined) {
      values.push(input[key]);
      fields.push(`${column} = $${values.length}`);
    }
  }

  if (!fields.length) throw createError(400, 'No fields to update');

  values.push(id);
  const { rows } = await pool.query(
    `UPDATE products
     SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${values.length}
     RETURNING id, sku, name, description, price_cents, inventory, is_active, created_at, updated_at`,
    values
  );
  if (!rows[0]) throw createError(404, 'Product not found');

  await cacheDel(`products:item:${id}`, `products:inventory:${id}`);
  await cacheDelByPattern('products:list:*');
  return mapProduct(rows[0]);
}

module.exports = {
  listProducts,
  getProduct,
  getInventory,
  createProduct,
  updateProduct,
};
