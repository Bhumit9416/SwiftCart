import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../auth';

export default function Nav() {
  const { user, logout } = useAuth();

  return (
    <header className="site-nav">
      <Link to="/" className="brand">
        SwiftCart<span>↗</span>
      </Link>
      <nav className="nav-links">
        <NavLink to="/shop">Shop</NavLink>
        {user && <NavLink to="/wishlist">Wishlist</NavLink>}
        {user && <NavLink to="/orders">Orders</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        {user ? (
          <>
            <NavLink to="/cart">Cart</NavLink>
            <button className="btn btn-ghost" type="button" onClick={logout}>
              Sign out
            </button>
          </>
        ) : (
          <Link className="nav-cta" to="/auth">
            Sign in
          </Link>
        )}
      </nav>
    </header>
  );
}
