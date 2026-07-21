import { useEffect, useState } from 'react';
import { api } from '../api';
import ProductTile from '../components/ProductTile';

export default function Shop() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .products({ q: q.trim() || undefined, limit: 24 })
      .then((data) => {
        if (alive) {
          setItems(data.items || []);
          setError('');
        }
      })
      .catch((err) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [q]);

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>Catalog</h2>
          <p>Live inventory from PostgreSQL, served through cached product endpoints.</p>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search products"
          aria-label="Search products"
          style={{
            borderRadius: 999,
            border: '1px solid var(--line)',
            background: 'rgba(26,33,40,0.8)',
            color: 'var(--fog)',
            padding: '0.75rem 1rem',
            minWidth: 220,
          }}
        />
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <div className="empty">Loading catalog…</div>
      ) : items.length ? (
        <div className="product-grid">
          {items.map((product, index) => (
            <ProductTile key={product.id} product={product} index={index} />
          ))}
        </div>
      ) : (
        <div className="empty">No products matched that search.</div>
      )}
    </section>
  );
}
