import { useEffect, useState } from 'react';
import { api, formatMoney } from '../api';
import { useToast } from '../components/Toast';

export default function Admin() {
  const toast = useToast();
  const [dash, setDash] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.adminDashboard(), api.auditLogs()])
      .then(([d, l]) => {
        setDash(d);
        setLogs(l.items || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function advance(order) {
    const next = {
      paid: 'processing',
      processing: 'shipped',
      shipped: 'fulfilled',
    }[order.status];
    if (!next) return;
    try {
      await api.updateOrderStatus(order.id, next);
      const d = await api.adminDashboard();
      setDash(d);
      toast.push(`Order → ${next}`);
    } catch (err) {
      toast.push(err.message, 'error');
    }
  }

  if (error) {
    return (
      <div className="panel">
        <h1>Admin</h1>
        <p className="error">{error}</p>
      </div>
    );
  }

  if (!dash) return <div className="panel empty">Loading control plane…</div>;

  return (
    <div className="panel wide">
      <h1>Ops console</h1>
      <p>Admin analytics, fulfillment transitions, inventory alerts, and audit trail.</p>

      <div className="kpi-grid">
        <div className="kpi">
          <span>Users</span>
          <strong>{dash.kpis.users}</strong>
        </div>
        <div className="kpi">
          <span>Products</span>
          <strong>{dash.kpis.products}</strong>
        </div>
        <div className="kpi">
          <span>Orders</span>
          <strong>{dash.kpis.orders}</strong>
        </div>
        <div className="kpi">
          <span>Revenue</span>
          <strong>{formatMoney(dash.kpis.revenueCents)}</strong>
        </div>
      </div>

      <div className="admin-grid">
        <section>
          <h2>Recent orders</h2>
          <div className="order-list">
            {dash.recentOrders.map((o) => (
              <div className="order-row" key={o.id}>
                <div className="status-dot" data-status={o.status} />
                <div>
                  <h3>{o.id.slice(0, 8)}</h3>
                  <div className="muted">
                    {o.status} · {formatMoney(o.totalCents)}
                  </div>
                </div>
                <button className="btn btn-ghost" type="button" onClick={() => advance(o)}>
                  Advance
                </button>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2>Top products</h2>
          <div className="order-list">
            {dash.topProducts.map((p) => (
              <div className="order-row" key={p.id}>
                <div className="status-dot" />
                <div>
                  <h3>{p.name}</h3>
                  <div className="muted">
                    {p.unitsSold} sold · {formatMoney(p.revenueCents)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2>Low stock</h2>
          <div className="order-list">
            {dash.lowStock.length ? (
              dash.lowStock.map((p) => (
                <div className="order-row" key={p.id}>
                  <div className="status-dot warn" />
                  <div>
                    <h3>{p.name}</h3>
                    <div className="muted">
                      {p.sku} · {p.inventory} left
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty">Inventory healthy.</div>
            )}
          </div>
        </section>

        <section>
          <h2>Audit log</h2>
          <div className="order-list">
            {logs.map((l) => (
              <div className="order-row" key={l.id}>
                <div className="status-dot" />
                <div>
                  <h3>{l.action}</h3>
                  <div className="muted">
                    {l.actorEmail || 'system'} · {new Date(l.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
