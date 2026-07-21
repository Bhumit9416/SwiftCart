import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';
import { useToast } from '../components/Toast';

export default function Cart() {
  const toast = useToast();
  const [cart, setCart] = useState(null);
  const [couponCode, setCouponCode] = useState('SWIFT10');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api.cart();
    setCart(data);
    setError('');
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function applyCoupon() {
    if (!cart) return;
    try {
      const data = await api.previewCoupon(couponCode, cart.subtotalCents);
      setPreview(data);
      toast.push(data.eligible ? 'Coupon applied' : 'Coupon not eligible yet');
    } catch (err) {
      setPreview(null);
      toast.push(err.message, 'error');
    }
  }

  async function checkout() {
    setBusy(true);
    setError('');
    try {
      const key = crypto.randomUUID();
      const order = await api.checkout(
        {
          couponCode: preview?.eligible ? couponCode : undefined,
          shippingAddress: { line1: '1 Market St', city: 'San Francisco', country: 'US' },
        },
        key
      );
      toast.push(`Order placed · ${formatMoney(order.totalCents)}`);
      setPreview(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!cart && !error) return <div className="panel empty">Loading cart…</div>;

  return (
    <div className="panel">
      <h1>Your cart</h1>
      <p>Checkout uses row locks, coupon redemption, mock payment capture, and idempotency keys.</p>
      {error && <p className="error">{error}</p>}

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
                    {formatMoney(item.unitPriceCents)} · qty {item.quantity}
                  </div>
                </div>
                <strong>{formatMoney(item.lineTotalCents)}</strong>
              </div>
            ))}
          </div>

          <div className="coupon-row">
            <input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Coupon code" />
            <button className="btn btn-ghost" type="button" onClick={applyCoupon}>
              Preview coupon
            </button>
          </div>
          {preview && (
            <p className="success">
              {preview.coupon.code}: −{formatMoney(preview.discountCents)} → {formatMoney(preview.finalCents)}
            </p>
          )}

          <div className="cart-actions">
            <strong style={{ alignSelf: 'center' }}>
              Subtotal {formatMoney(cart.subtotalCents)}
              {preview?.eligible ? ` · Pay ${formatMoney(preview.finalCents)}` : ''}
            </strong>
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
