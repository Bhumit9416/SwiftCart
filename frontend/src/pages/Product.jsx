import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';
import { useAuth } from '../auth';
import { useToast } from '../components/Toast';

export default function Product() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.product(id), api.reviews(id)])
      .then(([p, r]) => {
        setProduct(p);
        setReviews(r.items || []);
      })
      .catch((err) => setError(err.message));
  }, [id]);

  async function addToCart() {
    if (!user) return navigate('/auth');
    setBusy(true);
    try {
      await api.upsertCart(product.id, Number(quantity));
      toast.push('Added to cart');
    } catch (err) {
      toast.push(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!user) return navigate('/auth');
    try {
      await api.upsertReview(id, { rating: Number(rating), title, body });
      const r = await api.reviews(id);
      setReviews(r.items || []);
      toast.push('Review saved');
      setTitle('');
      setBody('');
    } catch (err) {
      toast.push(err.message, 'error');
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

  if (!product) return <div className="panel empty">Loading product…</div>;

  return (
    <section className="detail">
      <div className="detail-media">
        <img src={productImage(product)} alt={product.name} />
      </div>
      <div className="detail-copy">
        <p className="muted">
          {product.sku}
          {product.categoryName ? ` · ${product.categoryName}` : ''}
        </p>
        <h1>{product.name}</h1>
        <div className="price">{formatMoney(product.priceCents)}</div>
        <p>{product.description}</p>
        <p className="muted">
          {product.available ?? product.inventory} available
          {product.reviewCount ? ` · ★ ${Number(product.avgRating || 0).toFixed(1)} (${product.reviewCount})` : ''}
        </p>

        <div className="qty-row">
          <label htmlFor="qty">Qty</label>
          <input
            id="qty"
            type="number"
            min="1"
            max={product.available ?? product.inventory}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>

        <div className="hero-actions">
          <button className="btn btn-primary" type="button" disabled={busy} onClick={addToCart}>
            Add to cart
          </button>
          <Link className="btn btn-ghost" to="/cart">
            Go to cart
          </Link>
        </div>

        <div className="review-block">
          <h2>Reviews</h2>
          <form className="auth-form" onSubmit={submitReview}>
            <label>
              Rating
              <select value={rating} onChange={(e) => setRating(e.target.value)}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Review
              <input value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            <button className="btn btn-primary" type="submit">
              Submit review
            </button>
          </form>

          <div className="order-list" style={{ marginTop: '1.2rem' }}>
            {reviews.length ? (
              reviews.map((r) => (
                <div className="order-row" key={r.id}>
                  <div
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 12,
                      background: 'linear-gradient(135deg, rgba(200,245,96,.2), rgba(224,138,74,.15))',
                    }}
                  />
                  <div>
                    <h3>
                      ★ {r.rating} · {r.title || 'Review'}
                    </h3>
                    <div className="muted">
                      {r.userName} · {r.body}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty">No reviews yet.</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
