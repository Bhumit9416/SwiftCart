import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney } from '../api';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .orders()
      .then((data) => setOrders(data.items || []))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="panel">
      <h1>Orders</h1>
      <p>Every checkout is a durable order record with line items and inventory decrements.</p>
      {error && <p className="error">{error}</p>}

      {!orders.length ? (
        <div className="empty">
          No orders yet. <Link to="/shop">Start shopping</Link>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <div className="order-row" key={order.id}>
              <div
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, rgba(200,245,96,0.25), rgba(224,138,74,0.2))',
                }}
              />
              <div>
                <h3>Order {order.id.slice(0, 8)}</h3>
                <div className="muted">
                  {order.status} · {new Date(order.createdAt).toLocaleString()}
                </div>
              </div>
              <strong>{formatMoney(order.totalCents)}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
