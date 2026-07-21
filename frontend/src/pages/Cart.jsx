import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';

export default function Cart() {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const data = await api.cart();
      setCart(data);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function updateQty(productId, quantity) {
    setBusy(true);
    try {
      const data = await api.upsertCart(productId, Number(quantity));
      setCart(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(productId) {
    setBusy(true);
    try {
      const data = await api.removeCartItem(productId);
      setCart(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function checkout() {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const order = await api.checkout();
      setMessage(`Order placed · ${formatMoney(order.totalCents)}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!cart && !error) {
    return <div className="panel empty">Loading cart…</div>;
  }

  return (
    <div className="panel">
      <h1>Your cart</h1>
      <p>Checkout runs in a PostgreSQL transaction with row locks to prevent overselling.</p>

      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}

      {!cart?.items?.length ? (
        <div className="empty">
          Cart is empty. <Link to="/shop">Browse the catalog</Link>
        </div>
      ) : (
        <>
          <div className="cart-list">
            {cart.items.map((item) => (
              <div className="cart-row" key={item.id}>
                <img src={productImage({ sku: item.sku, name: item.name })} alt={item.name} />
                <div>
                  <h3>{item.name}</h3>
                  <div className="muted">
                    {formatMoney(item.unitPriceCents)} · {item.inventory} left
                  </div>
                  <div className="qty-row" style={{ margin: '0.7rem 0 0' }}>
                    <input
                      type="number"
                      min="1"
                      max={item.inventory}
                      value={item.quantity}
                      disabled={busy}
                      onChange={(e) => updateQty(item.productId, e.target.value)}
                    />
                    <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => removeItem(item.productId)}>
                      Remove
                    </button>
                  </div>
                </div>
                <strong>{formatMoney(item.lineTotalCents)}</strong>
              </div>
            ))}
          </div>

          <div className="cart-actions">
            <strong style={{ alignSelf: 'center' }}>Subtotal {formatMoney(cart.subtotalCents)}</strong>
            <button className="btn btn-primary" type="button" disabled={busy} onClick={checkout}>
              Checkout now
            </button>
            <Link className="btn btn-ghost" to="/orders">
              View orders
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
