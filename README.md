# SwiftCart↗

Full-stack e-commerce app: React storefront + Node backend for **catalog**, **cart**, and **checkout**.

## Live demo

| Layer | URL |
|---|---|
| Storefront (Vercel) | https://swiftcart-web-pi.vercel.app |
| API (Vercel) | https://swiftcart-api.vercel.app |
| Database | Neon Postgres (via Vercel) |

Login: `admin@swiftcart.dev` / `Admin@12345`

| Layer | Tech |
|---|---|
| Frontend | React + Vite → Vercel |
| API | Node.js + Express → Vercel Serverless |
| Auth | JWT + role-based access (`customer` / `admin`) |
| DB | Neon PostgreSQL (transactional checkout, row locks) |
| Cache | Redis optional (Docker local / Upstash) |
| Local / AWS | Docker Compose → EC2 |

---

## Features

- Storefront: home, shop, product detail, cart, orders, sign-in/register
- JWT register/login with `customer` and `admin` roles
- Product catalog with Redis caching (list / item / inventory)
- Cart CRUD for authenticated users
- Checkout in a **single PostgreSQL transaction** with `FOR UPDATE` row locks + atomic inventory decrement (prevents overselling under concurrency)
- Dockerized web + API + Postgres + Redis

---

## Project structure

```text
frontend/          # React storefront
src/
  config/          # env config
  db/              # postgres pool, redis, migrate, seed
  middleware/      # auth + errors
  routes/          # HTTP routes
  services/        # business logic
  app.js
  server.js
docker/
  entrypoint.js    # migrate (+ optional seed) then start API
docker-compose.yml
Dockerfile
```

---

## Quick start (Docker — recommended)

**Prerequisites:** Docker Desktop installed and running.

```bash
# from project root
docker compose up --build -d
```

This starts:

| Service | Port |
|---|---|
| Storefront | `http://localhost:8080` |
| API | `http://localhost:3000` |
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |

On boot the API container:

1. Runs migrations  
2. Seeds sample products + admin user (`RUN_SEED=true` by default)  
3. Starts the server  

Check health:

```bash
curl http://localhost:3000/health
```

Stop:

```bash
docker compose down
```

Wipe DB/Redis volumes:

```bash
docker compose down -v
```

---

## Local start (API + frontend separately)

Still easiest to run Postgres + Redis via Docker:

```bash
docker compose up -d postgres redis
cp .env.example .env
npm install
npm run migrate
npm run seed
npm run dev
```

Frontend (new terminal):

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` — Vite proxies `/api` and `/health` to the API on port 3000.

---

## API cheat sheet

### Auth

```bash
# Register
curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"you@example.com\",\"password\":\"password123\",\"fullName\":\"You\"}"

# Login
curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@swiftcart.dev\",\"password\":\"Admin@12345\"}"
```

Save the `token` from the response.

### Catalog

```bash
curl http://localhost:3000/api/products
curl http://localhost:3000/api/products/<PRODUCT_ID>
curl http://localhost:3000/api/products/<PRODUCT_ID>/inventory
```

Admin create product:

```bash
curl -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d "{\"sku\":\"SWIFT-NEW-001\",\"name\":\"New Item\",\"description\":\"Demo\",\"priceCents\":1500,\"inventory\":40}"
```

### Cart + checkout

```bash
# Add / update item
curl -X PUT http://localhost:3000/api/cart/items \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d "{\"productId\":\"<PRODUCT_ID>\",\"quantity\":2}"

# View cart
curl http://localhost:3000/api/cart -H "Authorization: Bearer <TOKEN>"

# Checkout (transactional, anti-oversell)
curl -X POST http://localhost:3000/api/orders/checkout \
  -H "Authorization: Bearer <TOKEN>"

# Orders
curl http://localhost:3000/api/orders -H "Authorization: Bearer <TOKEN>"
```

Default seeded admin:

- Email: `admin@swiftcart.dev`
- Password: `Admin@12345`

---

## Deploy to AWS EC2 (Docker + Redis + Postgres)

### 1) Launch EC2

1. AWS Console → **EC2** → **Launch instance**
2. AMI: **Ubuntu Server 22.04 LTS**
3. Instance type: `t3.small` (or `t3.micro` for demos)
4. Key pair: create/download `.pem`
5. Security group inbound rules:
   - **22** TCP from your IP (SSH)
   - **3000** TCP from `0.0.0.0/0` (API) — or put Nginx/ALB in front later
6. Storage: 20 GB gp3 is enough
7. Launch the instance and note the **public IP / DNS**

### 2) SSH in

```bash
ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>
```

### 3) Install Docker on the instance

```bash
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo $VERSION_CODENAME) stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update -y
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker ubuntu
```

Log out and SSH back in so the `docker` group applies.

Verify:

```bash
docker --version
docker compose version
```

### 4) Get the code onto EC2

**Option A — GitHub**

```bash
sudo apt-get install -y git
git clone https://github.com/<YOUR_USER>/<YOUR_REPO>.git
cd <YOUR_REPO>
```

**Option B — copy from your laptop**

```bash
# run on your machine
scp -i your-key.pem -r ./projwct1 ubuntu@<EC2_PUBLIC_IP>:~/swiftcart
```

Then on EC2:

```bash
cd ~/swiftcart
```

### 5) Set production secrets

```bash
nano .env
```

Minimum values:

```env
JWT_SECRET=replace-with-a-long-random-string
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=use-a-strong-password
RUN_SEED=true
```

Generate a secret:

```bash
openssl rand -hex 32
```

### 6) Start the stack

```bash
docker compose up --build -d
docker compose ps
curl http://127.0.0.1:3000/health
```

Public test from your browser/laptop:

```text
http://<EC2_PUBLIC_IP>:3000/health
http://<EC2_PUBLIC_IP>:3000/api/products
```

### 7) Useful ops commands

```bash
# logs
docker compose logs -f api

# restart after code pull
git pull
docker compose up --build -d

# stop
docker compose down

# stop + wipe data
docker compose down -v
```

### 8) Hardening checklist (staging → production)

1. Change `JWT_SECRET`, admin password, and Postgres password (update `docker-compose.yml` + `DATABASE_URL`)
2. Do **not** expose Postgres `5432` / Redis `6379` publicly — remove those ports from `docker-compose.yml` on EC2
3. Set `RUN_SEED=false` after first deploy
4. Prefer Nginx + HTTPS (or an ALB) in front of port 3000
5. Take EC2 snapshots / use EBS backups for the Docker volumes
6. Restrict SSH to your IP only

Example: remove public DB/Redis ports in `docker-compose.yml` on the server by deleting the `ports:` blocks under `postgres` and `redis` (containers still talk on the Docker network).

---

## How the “resume bullets” map to code

| Claim | Implementation |
|---|---|
| Role-based JWT auth | `src/middleware/auth.js`, `src/services/authService.js` |
| Redis caching for hot product/inventory reads | `src/services/productService.js` + `src/db/redis.js` |
| Transactional order placement / no oversell | `src/services/orderService.js` (`BEGIN` + `FOR UPDATE` + guarded `inventory -= qty`) |
| Docker + AWS EC2 | `Dockerfile`, `docker-compose.yml`, deploy steps above |

---

## License

MIT
