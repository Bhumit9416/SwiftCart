import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';
import { useAuth } from '../auth';

export default function Product() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .product(id)
      .then(setProduct)
      .catch((err) => setError(err.message));
  }, [id]);

  async function addToCart() {
    if (!user) {
      navigate('/auth');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api.upsertCart(product.id, Number(quantity));
      setMessage('Added to cart');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !product) {
    return (
      <div className="panel">
        <h1>Product</h1>
        <p className="error">{error}</p>
        <Link className="btn btn-ghost" to="/shop">
          Back to shop
        </Link>
      </div>
    );
  }

  if (!product) {
    return <div className="panel empty">Loading product…</div>;
  }

  return (
    <section className="detail">
      <div className="detail-media">
        <img src={productImage(product)} alt={product.name} />
      </div>
      <div className="detail-copy">
        <p className="muted">{product.sku}</p>
        <h1>{product.name}</h1>
        <div className="price">{formatMoney(product.priceCents)}</div>
        <p>{product.description}</p>
        <p className="muted">{product.inventory} available</p>

        <div className="qty-row">
          <label htmlFor="qty">Qty</label>
          <input
            id="qty"
            type="number"
            min="1"
            max={product.inventory}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>

        <div className="hero-actions">
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy || product.inventory < 1}
            onClick={addToCart}
          >
            {busy
              ? 'Adding…'
              : product.inventory < 1
                ? 'Out of stock'
                : user
                  ? 'Add to cart'
                  : 'Sign in & add to cart'}
          </button>
          <Link className="btn btn-ghost" to="/cart">
            Go to cart
          </Link>
        </div>
        {message && <p className="success">{message}</p>}
        {error && <p className="error">{error}</p>}
      </div>
    </section>
  );
}
