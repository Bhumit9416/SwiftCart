# SwiftCart↗

**Live storefront:** https://swiftcart-web-pi.vercel.app  
**Live API:** https://swiftcart-api.vercel.app  
**API docs:** https://swiftcart-api.vercel.app/api/docs  

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://swiftcart-web-pi.vercel.app)
[![API](https://img.shields.io/badge/API-Online-22c55e?style=for-the-badge)](https://swiftcart-api.vercel.app/health)
[![Docs](https://img.shields.io/badge/Swagger-OpenAPI-85ea2d?style=for-the-badge&logo=swagger)](https://swiftcart-api.vercel.app/api/docs)

Production-style **full-stack e-commerce platform** — React storefront + Node/Express API with JWT/refresh auth, Neon PostgreSQL, optional Redis cache, coupons, reviews, wishlist, mock payments, idempotent checkout, admin analytics, audit logs, OpenAPI docs, tests, and CI.

## Live demo

| Layer | URL |
|---|---|
| **Storefront** | https://swiftcart-web-pi.vercel.app |
| **API** | https://swiftcart-api.vercel.app |
| **API docs** | https://swiftcart-api.vercel.app/api/docs |
| **Health** | https://swiftcart-api.vercel.app/health |
| Database | Neon Postgres (Vercel) |
| Repository | https://github.com/Bhumit9416/SwiftCart |

**Admin login:** `admin@swiftcart.dev` / `Admin@12345`  
**Demo coupons:** `SWIFT10`, `SAVE500`

---

## Architecture

```text
Browser (React/Vite on Vercel)
        │
        ▼
Express API (Vercel Serverless)
  ├─ Auth: access JWT + rotating refresh tokens
  ├─ Catalog: filters/sort/tags/categories + Redis cache (optional)
  ├─ Cart / Wishlist / Reviews
  ├─ Checkout: BEGIN…FOR UPDATE…COMMIT (anti-oversell)
  │    + coupons + mock payment capture + idempotency keys
  ├─ Admin: KPIs, low-stock, fulfillment transitions, audit trail
  └─ Observability: pino logs, request IDs, /health, OpenAPI
        │
        ▼
Neon PostgreSQL
```

### Why this is “heavy”

- Transactional checkout with row-level locks + inventory guards under concurrency  
- Idempotent checkout (`Idempotency-Key`) to prevent double charges on retries  
- Coupon engine with redemption limits / min spend  
- Order status state machine (`paid → processing → shipped → fulfilled`)  
- Soft-delete catalog + reserved inventory fields  
- Reviews/ratings aggregated into product listings  
- Wishlist, refresh tokens, audit logs  
- Admin ops console with KPIs / top SKUs / low stock  
- Zod validation, structured logging, Swagger UI  
- GitHub Actions CI (API unit tests + frontend build)

---

## Local Docker

```bash
docker compose up --build -d
```

| Service | URL/Port |
|---|---|
| Storefront | http://localhost:8080 |
| API | http://localhost:3000 |
| Docs | http://localhost:3000/api/docs |
| Postgres | 5432 |
| Redis | 6379 |

---

## API surface (high level)

- `POST /api/auth/register|login|refresh|logout` · `GET /api/auth/me`
- `GET /api/products` (q, category, tag, sort, price filters)
- `GET/POST /api/products/:id/reviews`
- `GET/PUT/DELETE /api/cart...`
- `POST /api/orders/checkout` (+ coupon + shipping + idempotency)
- `PATCH /api/orders/:id/status` (admin fulfillment)
- `GET/POST/DELETE /api/wishlist...`
- `POST /api/coupons/preview`
- `GET /api/admin/dashboard` · `GET /api/admin/audit-logs`

---

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React, Vite, React Router |
| API | Node.js, Express, Zod, Pino, Swagger |
| Auth | JWT access + hashed refresh tokens |
| DB | PostgreSQL / Neon |
| Cache | Redis (optional) |
| Deploy | Vercel + Neon · Docker Compose · AWS EC2 ready |
| CI | GitHub Actions |

---

## Resume bullets (suggested)

- Architected a full-stack e-commerce platform (React + Express + Neon Postgres) with JWT/refresh auth, role-based admin, and OpenAPI docs  
- Implemented transactional checkout with row-level locks, coupon redemptions, mock payment capture, and idempotency keys to prevent oversell/double-charge  
- Built catalog search/filter/sort, reviews, wishlist, and Redis-optional caching for hot product reads  
- Shipped admin analytics (KPIs, low-stock, fulfillment transitions, audit logs) and CI via GitHub Actions  

---

## License

MIT
