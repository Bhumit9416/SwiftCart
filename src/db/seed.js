const bcrypt = require('bcryptjs');
const pool = require('./pool');
const config = require('../config');

const sampleProducts = [
  {
    sku: 'SWIFT-TEE-001',
    name: 'SwiftCart Classic Tee',
    description: 'Soft cotton tee with a clean everyday fit.',
    price_cents: 2499,
    inventory: 120,
  },
  {
    sku: 'SWIFT-HOOD-001',
    name: 'SwiftCart Hoodie',
    description: 'Midweight hoodie for cool evenings.',
    price_cents: 5999,
    inventory: 60,
  },
  {
    sku: 'SWIFT-CAP-001',
    name: 'SwiftCart Cap',
    description: 'Structured cap with embroidered mark.',
    price_cents: 1999,
    inventory: 200,
  },
  {
    sku: 'SWIFT-BOTTLE-001',
    name: 'Insulated Bottle',
    description: 'Keeps drinks cold for 24 hours.',
    price_cents: 3299,
    inventory: 80,
  },
];

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const passwordHash = await bcrypt.hash(config.admin.password, 12);
    await client.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = 'admin',
           updated_at = NOW()`,
      [config.admin.email, passwordHash, 'SwiftCart Admin']
    );

    for (const product of sampleProducts) {
      await client.query(
        `INSERT INTO products (sku, name, description, price_cents, inventory)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (sku) DO UPDATE
         SET name = EXCLUDED.name,
             description = EXCLUDED.description,
             price_cents = EXCLUDED.price_cents,
             inventory = EXCLUDED.inventory,
             is_active = TRUE,
             updated_at = NOW()`,
        [product.sku, product.name, product.description, product.price_cents, product.inventory]
      );
    }

    await client.query('COMMIT');
    console.log('Seed completed');
    console.log(`Admin login: ${config.admin.email} / ${config.admin.password}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
