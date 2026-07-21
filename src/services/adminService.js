const pool = require('../db/pool');

async function getDashboard() {
  const [users, products, orders, revenue, lowStock, recentOrders, topProducts, statusBreakdown] =
    await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS count FROM users`),
      pool.query(`SELECT COUNT(*)::int AS count FROM products WHERE deleted_at IS NULL`),
      pool.query(`SELECT COUNT(*)::int AS count FROM orders`),
      pool.query(
        `SELECT COALESCE(SUM(total_cents), 0)::int AS revenue
         FROM orders WHERE status NOT IN ('cancelled')`
      ),
      pool.query(
        `SELECT id, sku, name, inventory
         FROM products
         WHERE deleted_at IS NULL AND inventory <= 10
         ORDER BY inventory ASC
         LIMIT 10`
      ),
      pool.query(
        `SELECT id, status, total_cents, created_at
         FROM orders ORDER BY created_at DESC LIMIT 8`
      ),
      pool.query(
        `SELECT p.id, p.name, p.sku, COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
                COALESCE(SUM(oi.line_total_cents), 0)::int AS revenue_cents
         FROM products p
         LEFT JOIN order_items oi ON oi.product_id = p.id
         WHERE p.deleted_at IS NULL
         GROUP BY p.id
         ORDER BY units_sold DESC
         LIMIT 5`
      ),
      pool.query(
        `SELECT status, COUNT(*)::int AS count
         FROM orders GROUP BY status ORDER BY count DESC`
      ),
    ]);

  return {
    kpis: {
      users: users.rows[0].count,
      products: products.rows[0].count,
      orders: orders.rows[0].count,
      revenueCents: revenue.rows[0].revenue,
    },
    lowStock: lowStock.rows,
    recentOrders: recentOrders.rows.map((o) => ({
      id: o.id,
      status: o.status,
      totalCents: o.total_cents,
      createdAt: o.created_at,
    })),
    topProducts: topProducts.rows.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      unitsSold: p.units_sold,
      revenueCents: p.revenue_cents,
    })),
    statusBreakdown: statusBreakdown.rows,
  };
}

async function listAuditLogs({ limit = 50 } = {}) {
  const { rows } = await pool.query(
    `SELECT a.*, u.email AS actor_email
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT $1`,
    [Math.min(200, Number(limit) || 50)]
  );
  return rows.map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    actorEmail: r.actor_email,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    meta: r.meta,
    createdAt: r.created_at,
  }));
}

module.exports = { getDashboard, listAuditLogs };
