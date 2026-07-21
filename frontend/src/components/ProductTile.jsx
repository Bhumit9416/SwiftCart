import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';
import { useAuth } from '../auth';
import { useToast } from './Toast';

export default function ProductTile({ product, index = 0 }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function addToCart(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/auth');
      return;
    }
    setBusy(true);
    try {
      await api.upsertCart(product.id, 1);
      toast.push('Added to cart');
    } catch (err) {
      toast.push(err.message || 'Failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveWishlist(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      await api.addWishlist(product.id);
      toast.push('Saved to wishlist');
    } catch (err) {
      toast.push(err.message || 'Failed', 'error');
    }
  }

  return (
    <article className="product-tile" style={{ animationDelay: `${Math.min(index, 6) * 0.06}s` }}>
      <Link to={`/product/${product.id}`} className="product-tile-link">
        <img src={productImage(product)} alt={product.name} loading="lazy" />
        <div className="meta">
          <div className="tag-row">
            {(product.tags || []).slice(0, 2).map((t) => (
              <span key={t} className="chip">
                {t}
              </span>
            ))}
          </div>
          <h3>{product.name}</h3>
          <div className="price">{formatMoney(product.priceCents)}</div>
          <div className="stock">
            {product.available ?? product.inventory} left
            {product.avgRating != null && product.reviewCount > 0
              ? ` · ★ ${product.avgRating.toFixed(1)} (${product.reviewCount})`
              : ''}
          </div>
        </div>
      </Link>
      <div className="tile-actions">
        <button
          className="btn btn-primary tile-add-btn"
          type="button"
          disabled={busy || (product.available ?? product.inventory) < 1}
          onClick={addToCart}
        >
          {busy ? 'Adding…' : 'Add to cart'}
        </button>
        <button className="btn btn-ghost tile-add-btn" type="button" onClick={saveWishlist}>
          Wishlist
        </button>
      </div>
    </article>
  );
}
