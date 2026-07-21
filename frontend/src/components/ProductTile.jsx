import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';
import { useAuth } from '../auth';

export default function ProductTile({ product, index = 0 }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function addToCart(e) {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      navigate('/auth');
      return;
    }

    setBusy(true);
    setNote('');
    try {
      await api.upsertCart(product.id, 1);
      setNote('Added');
      setTimeout(() => setNote(''), 1600);
    } catch (err) {
      setNote(err.message || 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className="product-tile"
      style={{ animationDelay: `${Math.min(index, 6) * 0.06}s` }}
    >
      <Link to={`/product/${product.id}`} className="product-tile-link">
        <img src={productImage(product)} alt={product.name} loading="lazy" />
        <div className="meta">
          <h3>{product.name}</h3>
          <div className="price">{formatMoney(product.priceCents)}</div>
          <div className="stock">{product.inventory} in stock</div>
        </div>
      </Link>
      <div className="tile-actions">
        <button
          className="btn btn-primary tile-add-btn"
          type="button"
          disabled={busy || product.inventory < 1}
          onClick={addToCart}
        >
          {busy ? 'Adding…' : product.inventory < 1 ? 'Out of stock' : 'Add to cart'}
        </button>
        {note && <span className={note === 'Added' ? 'success' : 'error'}>{note}</span>}
      </div>
    </article>
  );
}
