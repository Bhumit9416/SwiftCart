import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../api';
import ProductTile from '../components/ProductTile';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=2000&q=80';

export default function Home() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    api
      .products({ limit: 4 })
      .then((data) => setItems(data.items || []))
      .catch(() => setItems([]));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-brand">
            SwiftCart<span>↗</span>
          </p>
          <h1>Shop that moves as fast as you do.</h1>
          <p>Catalog, cart, and checkout built for speed — cached reads, locked inventory, clean checkout.</p>
          <div className="hero-actions">
            <Link className="btn btn-primary" to="/shop">
              Browse catalog
            </Link>
            <Link className="btn btn-ghost" to="/auth">
              Create account
            </Link>
          </div>
        </div>
        <div className="hero-media">
          <img src={HERO_IMAGE} alt="Apparel racks in a bright retail space" />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Fresh drops</h2>
            <p>Pulled live from the SwiftCart API with Redis-backed product reads.</p>
          </div>
          <Link className="btn btn-ghost" to="/shop">
            View all
          </Link>
        </div>
        {items.length ? (
          <div className="product-grid">
            {items.map((product, index) => (
              <ProductTile key={product.id} product={product} index={index} />
            ))}
          </div>
        ) : (
          <div className="empty">No products yet. Start the API and seed data.</div>
        )}
      </section>

      <p className="footer-note">Node · Express · PostgreSQL · Redis · Docker</p>
    </>
  );
}
