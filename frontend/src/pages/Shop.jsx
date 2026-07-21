import { useEffect, useState } from 'react';
import { api } from '../api';
import ProductTile from '../components/ProductTile';

export default function Shop() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [tag, setTag] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    api.categories().then((d) => setCategories(d.items || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .products({ q, category, sort, tag, limit: 24 })
      .then((data) => {
        if (!alive) return;
        setItems(data.items || []);
        setTotal(data.total || 0);
        setError('');
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [q, category, sort, tag]);

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>Catalog</h2>
          <p>
            Filtered catalog with sort, tags, categories, and ratings — {total} live SKUs.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name} ({c.productCount})
            </option>
          ))}
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">All tags</option>
          <option value="bestseller">Bestseller</option>
          <option value="new">New</option>
          <option value="utility">Utility</option>
          <option value="winter">Winter</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option>
          <option value="price_asc">Price ↑</option>
          <option value="price_desc">Price ↓</option>
          <option value="rating">Top rated</option>
          <option value="name">Name</option>
        </select>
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
        <div className="empty">No products matched those filters.</div>
      )}
    </section>
  );
}
