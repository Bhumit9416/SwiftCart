const bcrypt = require('bcryptjs');
const pool = require('./pool');
const config = require('../config');
const schemaSql = require('./schema.sql');
const logger = require('../utils/logger');

let ready;

const categories = [
  { slug: 'apparel', name: 'Apparel', description: 'Everyday wear engineered for speed.' },
  { slug: 'accessories', name: 'Accessories', description: 'Finishing pieces for the kit.' },
  { slug: 'gear', name: 'Gear', description: 'Utility objects for the commute.' },
];

const sampleProducts = [
  {
    sku: 'SWIFT-TEE-001',
    name: 'SwiftCart Classic Tee',
    description: 'Soft cotton tee with a clean everyday fit.',
    price_cents: 2499,
    inventory: 120,
    category: 'apparel',
    tags: ['bestseller', 'cotton'],
  },
  {
    sku: 'SWIFT-HOOD-001',
    name: 'SwiftCart Hoodie',
    description: 'Midweight hoodie for cool evenings.',
    price_cents: 5999,
    inventory: 60,
    category: 'apparel',
    tags: ['winter', 'fleece'],
  },
  {
    sku: 'SWIFT-CAP-001',
    name: 'SwiftCart Cap',
    description: 'Structured cap with embroidered mark.',
    price_cents: 1999,
    inventory: 200,
    category: 'accessories',
    tags: ['bestseller'],
  },
  {
    sku: 'SWIFT-BOTTLE-001',
    name: 'Insulated Bottle',
    description: 'Keeps drinks cold for 24 hours.',
    price_cents: 3299,
    inventory: 80,
    category: 'gear',
    tags: ['utility'],
  },
  {
    sku: 'SWIFT-TOTE-001',
    name: 'Transit Tote',
    description: 'Water-resistant tote with laptop sleeve.',
    price_cents: 4499,
    inventory: 45,
    category: 'gear',
    tags: ['new', 'utility'],
  },
  {
    sku: 'SWIFT-SOCK-001',
    name: 'Merino Crew Socks',
    description: 'Three-pack merino blend socks.',
    price_cents: 1799,
    inventory: 150,
    category: 'apparel',
    tags: ['new'],
  },
];

async function seedIfEmpty() {
  for (const category of categories) {
    await pool.query(
      `INSERT INTO categories (slug, name, description)
       VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO UPDATE
       SET name = EXCLUDED.name, description = EXCLUDED.description`,
      [category.slug, category.name, category.description]
    );
  }

  const catRows = await pool.query('SELECT id, slug FROM categories');
  const catMap = Object.fromEntries(catRows.rows.map((r) => [r.slug, r.id]));

  for (const product of sampleProducts) {
    await pool.query(
      `INSERT INTO products (sku, name, description, price_cents, inventory, category_id, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (sku) DO UPDATE
       SET category_id = EXCLUDED.category_id,
           tags = EXCLUDED.tags,
           description = EXCLUDED.description,
           updated_at = NOW()`,
      [
        product.sku,
        product.name,
        product.description,
        product.price_cents,
        product.inventory,
        catMap[product.category],
        product.tags,
      ]
    );
  }

  const passwordHash = await bcrypt.hash(config.admin.password, 12);
  await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO UPDATE
     SET password_hash = EXCLUDED.password_hash, role = 'admin', updated_at = NOW()`,
    [config.admin.email, passwordHash, 'SwiftCart Admin']
  );

  await pool.query(
    `INSERT INTO coupons (code, description, percent_off, min_subtotal_cents, max_redemptions, ends_at)
     VALUES ('SWIFT10', '10% off orders over $20', 10, 2000, 1000, NOW() + INTERVAL '180 days')
     ON CONFLICT (code) DO NOTHING`
  );
  await pool.query(
    `INSERT INTO coupons (code, description, amount_off_cents, min_subtotal_cents, max_redemptions, ends_at)
     VALUES ('SAVE500', '$5 off orders over $35', 500, 3500, 500, NOW() + INTERVAL '180 days')
     ON CONFLICT (code) DO NOTHING`
  );
}

async function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      await pool.query(schemaSql);
      if (process.env.RUN_SEED !== 'false') {
        await seedIfEmpty();
      }
      logger.info('schema ready');
    })().catch((err) => {
      ready = undefined;
      throw err;
    });
  }
  return ready;
}

module.exports = { ensureSchema, seedIfEmpty };
