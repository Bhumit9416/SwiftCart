import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney, productImage } from '../api';
import { useToast } from '../components/Toast';

export default function Wishlist() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    const data = await api.wishlist();
    setItems(data.items || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function remove(productId) {
    try {
      const data = await api.removeWishlist(productId);
      setItems(data.items || []);
      toast.push('Removed from wishlist');
    } catch (err) {
      toast.push(err.message, 'error');
    }
  }

  async function moveToCart(productId) {
    try {
      await api.upsertCart(productId, 1);
      toast.push('Moved to cart');
    } catch (err) {
      toast.push(err.message, 'error');
    }
  }

  return (
    <div className="panel">
      <h1>Wishlist</h1>
      <p>Saved SKUs across sessions for the signed-in customer.</p>
      {error && <p className="error">{error}</p>}
      {!items.length ? (
        <div className="empty">
          Wishlist is empty. <Link to="/shop">Find products</Link>
        </div>
      ) : (
        <div className="cart-list">
          {items.map((item) => (
            <div className="cart-row" key={item.id}>
              <img src={productImage(item)} alt={item.name} />
              <div>
                <h3>{item.name}</h3>
                <div className="muted">{formatMoney(item.priceCents)}</div>
                <div className="qty-row" style={{ marginTop: '0.7rem' }}>
                  <button className="btn btn-primary" type="button" onClick={() => moveToCart(item.productId)}>
                    Add to cart
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => remove(item.productId)}>
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
