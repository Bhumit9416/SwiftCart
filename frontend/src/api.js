const TOKEN_KEY = 'swiftcart_token';
const REFRESH_KEY = 'swiftcart_refresh';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function setRefreshToken(token) {
  if (token) localStorage.setItem(REFRESH_KEY, token);
  else localStorage.removeItem(REFRESH_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(apiUrl(path), { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/api/auth/me'),
  products: (params = {}) => {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v != null)
    );
    const qs = new URLSearchParams(cleaned).toString();
    return request(`/api/products${qs ? `?${qs}` : ''}`);
  },
  product: (id) => request(`/api/products/${id}`),
  categories: () => request('/api/products/meta/categories'),
  reviews: (id) => request(`/api/products/${id}/reviews`),
  upsertReview: (id, body) =>
    request(`/api/products/${id}/reviews`, { method: 'POST', body: JSON.stringify(body) }),
  cart: () => request('/api/cart'),
  upsertCart: (productId, quantity) =>
    request('/api/cart/items', {
      method: 'PUT',
      body: JSON.stringify({ productId, quantity }),
    }),
  removeCartItem: (productId) => request(`/api/cart/items/${productId}`, { method: 'DELETE' }),
  checkout: (body = {}, idempotencyKey) =>
    request('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
    }),
  orders: () => request('/api/orders'),
  wishlist: () => request('/api/wishlist'),
  addWishlist: (productId) => request(`/api/wishlist/${productId}`, { method: 'POST' }),
  removeWishlist: (productId) => request(`/api/wishlist/${productId}`, { method: 'DELETE' }),
  previewCoupon: (code, subtotalCents) =>
    request('/api/coupons/preview', {
      method: 'POST',
      body: JSON.stringify({ code, subtotalCents }),
    }),
  adminDashboard: () => request('/api/admin/dashboard'),
  auditLogs: () => request('/api/admin/audit-logs?limit=40'),
  updateOrderStatus: (id, status) =>
    request(`/api/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};

const IMAGE_BY_SKU = {
  'SWIFT-TEE-001':
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1600&q=80',
  'SWIFT-HOOD-001':
    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1600&q=80',
  'SWIFT-CAP-001':
    'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=1600&q=80',
  'SWIFT-BOTTLE-001':
    'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=1600&q=80',
  'SWIFT-TOTE-001':
    'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1600&q=80',
  'SWIFT-SOCK-001':
    'https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?auto=format&fit=crop&w=1600&q=80',
};

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=1600&q=80',
];

export function productImage(product) {
  if (!product) return FALLBACK_IMAGES[0];
  return IMAGE_BY_SKU[product.sku] || FALLBACK_IMAGES[(product.name || '').length % FALLBACK_IMAGES.length];
}

export function formatMoney(cents) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format((cents || 0) / 100);
}
