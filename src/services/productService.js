const pool = require('../db/pool');
const { cacheGet, cacheSet, cacheDel, cacheDelByPattern } = require('../db/redis');
const { createError } = require('../middleware/errorHandler');
const { writeAudit } = require('../utils/audit');

function mapProduct(row) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    inventory: row.inventory,
    available: Math.max(0, row.inventory - (row.reserved || 0)),
    reserved: row.reserved || 0,
    categoryId: row.category_id,
    categorySlug: row.category_slug || null,
    categoryName: row.category_name || null,
    tags: row.tags || [],
    avgRating: row.avg_rating != null ? Number(row.avg_rating) : null,
    reviewCount: row.review_count != null ? Number(row.review_count) : 0,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function listProducts({
  page = 1,
  limit = 20,
  q,
  category,
  tag,
  minPrice,
  maxPrice,
  sort = 'newest',
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;
  const cacheKey = `products:list:v2:${safePage}:${safeLimit}:${q || ''}:${category || ''}:${tag || ''}:${minPrice || ''}:${maxPrice || ''}:${sort}`;

  const cached = await cacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const params = [];
  const where = ['p.deleted_at IS NULL', 'p.is_active = TRUE'];

  if (q) {
    params.push(`%${String(q).trim().toLowerCase()}%`);
    where.push(`(LOWER(p.name) LIKE $${params.length} OR LOWER(p.sku) LIKE $${params.length} OR LOWER(p.description) LIKE $${params.length})`);
  }
  if (category) {
    params.push(category);
    where.push(`c.slug = $${params.length}`);
  }
  if (tag) {
    params.push(tag);
    where.push(`$${params.length} = ANY(p.tags)`);
  }
  if (minPrice != null && minPrice !== '') {
    params.push(Number(minPrice));
    where.push(`p.price_cents >= $${params.length}`);
  }
  if (maxPrice != null && maxPrice !== '') {
    params.push(Number(maxPrice));
    where.push(`p.price_cents <= $${params.length}`);
  }

  let orderBy = 'p.created_at DESC';
  if (sort === 'price_asc') orderBy = 'p.price_cents ASC';
  if (sort === 'price_desc') orderBy = 'p.price_cents DESC';
  if (sort === 'rating') orderBy = 'avg_rating DESC NULLS LAST';
  if (sort === 'name') orderBy = 'p.name ASC';

  params.push(safeLimit, offset);
  const { rows } = await pool.query(
    `SELECT p.*, c.slug AS category_slug, c.name AS category_name,
            COALESCE(AVG(r.rating), 0)::float AS avg_rating,
            COUNT(r.id)::int AS review_count
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN reviews r ON r.product_id = p.id
     WHERE ${where.join(' AND ')}
     GROUP BY p.id, c.slug, c.name
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const countParams = params.slice(0, -2);
  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE ${where.join(' AND ')}`,
    countParams
  );

  const payload = {
    items: rows.map(mapProduct),
    page: safePage,
    limit: safeLimit,
    total: countResult.rows[0].total,
    sort,
    cached: false,
  };
  await cacheSet(cacheKey, payload);
  return payload;
}

async function getProduct(id) {
  const cacheKey = `products:item:v2:${id}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const { rows } = await pool.query(
    `SELECT p.*, c.slug AS category_slug, c.name AS category_name,
            COALESCE(AVG(r.rating), 0)::float AS avg_rating,
            COUNT(r.id)::int AS review_count
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN reviews r ON r.product_id = p.id
     WHERE p.id = $1 AND p.deleted_at IS NULL AND p.is_active = TRUE
     GROUP BY p.id, c.slug, c.name`,
    [id]
  );
  if (!rows[0]) throw createError(404, 'Product not found');
  const product = mapProduct(rows[0]);
  await cacheSet(cacheKey, product);
  return { ...product, cached: false };
}

async function getInventory(id) {
  const { rows } = await pool.query(
    `SELECT id, sku, inventory, reserved FROM products
     WHERE id = $1 AND deleted_at IS NULL AND is_active = TRUE`,
    [id]
  );
  if (!rows[0]) throw createError(404, 'Product not found');
  return {
    productId: rows[0].id,
    sku: rows[0].sku,
    inventory: rows[0].inventory,
    reserved: rows[0].reserved,
    available: Math.max(0, rows[0].inventory - rows[0].reserved),
  };
}

async function createProduct(input, actorId) {
  const {
    sku,
    name,
    description = '',
    priceCents,
    inventory = 0,
    categoryId = null,
    tags = [],
  } = input;
  if (!sku || !name || priceCents == null) {
    throw createError(400, 'sku, name, and priceCents are required');
  }

  const { rows } = await pool.query(
    `INSERT INTO products (sku, name, description, price_cents, inventory, category_id, tags)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [sku, name, description, priceCents, inventory, categoryId, tags]
  );
  await cacheDelByPattern('products:list:*');
  await writeAudit({
    actorId,
    action: 'product.create',
    entityType: 'product',
    entityId: rows[0].id,
    meta: { sku },
  });
  return mapProduct(rows[0]);
}

async function updateProduct(id, input, actorId) {
  const fields = [];
  const values = [];
  const map = {
    sku: 'sku',
    name: 'name',
    description: 'description',
    priceCents: 'price_cents',
    inventory: 'inventory',
    categoryId: 'category_id',
    tags: 'tags',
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
     WHERE id = $${values.length} AND deleted_at IS NULL
     RETURNING *`,
    values
  );
  if (!rows[0]) throw createError(404, 'Product not found');

  await cacheDel(`products:item:v2:${id}`, `products:inventory:${id}`);
  await cacheDelByPattern('products:list:*');
  await writeAudit({
    actorId,
    action: 'product.update',
    entityType: 'product',
    entityId: id,
    meta: input,
  });
  return mapProduct(rows[0]);
}

async function softDeleteProduct(id, actorId) {
  const { rows } = await pool.query(
    `UPDATE products
     SET deleted_at = NOW(), is_active = FALSE, updated_at = NOW()
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING id`,
    [id]
  );
  if (!rows[0]) throw createError(404, 'Product not found');
  await cacheDelByPattern('products:*');
  await writeAudit({
    actorId,
    action: 'product.delete',
    entityType: 'product',
    entityId: id,
  });
  return { ok: true };
}

async function listCategories() {
  const { rows } = await pool.query(
    `SELECT c.*, COUNT(p.id)::int AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id AND p.deleted_at IS NULL AND p.is_active = TRUE
     GROUP BY c.id
     ORDER BY c.name ASC`
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    productCount: r.product_count,
  }));
}

module.exports = {
  listProducts,
  getProduct,
  getInventory,
  createProduct,
  updateProduct,
  softDeleteProduct,
  listCategories,
};
