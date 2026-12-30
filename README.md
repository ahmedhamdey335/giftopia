# Giftopia

> **Live Storefront:** https://giftopia-seven.vercel.app  
> **Role:** Business Development & Digital Systems Partner (B.Sc. Commerce — Business Administration)

## Business Problem Solved

Made-to-order e-commerce brands (custom gifts, resin, printing, fashion, furniture) typically lose hours every day quoting prices manually in WhatsApp/Instagram DMs, chasing **InstaPay / Vodafone Cash transfer screenshots**, and tracking production in messy spreadsheets.

**Giftopia** replaces manual DM chaos with a production-ready end-to-end system:
- **Zero-DM Custom Quoting (`Studio`):** Customers configure options interactively and get an instant, server-verified price and time-limited quote.
- **Egypt & Online Payment Reliability:** Supports **InstaPay & Vodafone Cash transfer proof uploads** with staff verification in `/admin/payments`, plus **Paymob signed webhooks** (never trusting browser redirects) for deposits, balances, and refunds.
- **Full Workshop & Revenue Visibility (`/admin`):** Printable production sheets, customer personalization proof approvals, QC photo uploads, blackout calendar, refund claims, and executive KPI/funnel reports.

---

Giftopia is a made-to-order resin keepsake shop. Customers design a piece in
the Studio, receive a server-priced quote, place an order, submit manual
InstaPay / Vodafone Cash transfer proofs (or pay via online gateway), and
follow production and delivery. Staff manage the catalog, manual payment
verification, production queue and sheets, personalization proofs,
quality-control photos, blackout calendar, refund claims, and executive reports
from the built-in `/admin` workshop panel.

This repository contains two applications:

- **Backend:** Laravel 11 JSON API in [`backend/`](./backend/).
- **Frontend:** Next.js 16 customer storefront and `/admin` staff web app in [`frontend/`](./frontend/).

The backend is the source of truth for catalog choices, compatibility,
prices, quotes, order state, and payment status. The browser sends selected
IDs and text; it does not decide the final price or confirm a payment.

## Architecture at a glance

```text
Browser (Next.js)
      │
      ▼
Caddy (HTTPS in prod)
  ├─ /*           → Next.js standalone server
  └─ /api/*, /up  → Nginx → Laravel API → MySQL
                                     ├─ queue worker: email & background work
                                     └─ scheduler: expirations & auto-approvals
```

Laravel routes requests through middleware and request validation, then
controllers coordinate business services. Eloquent models store catalog,
quote, order, payment, production, proof, and refund records. API responses
use a consistent JSON envelope. More detail is in
[`docs/architecture.md`](./docs/architecture.md).

## Main business areas

| Area | What it means |
|---|---|
| Studio | Builds a design from a base item, mold, mood, technique, colors, inserts, and optional personalization. |
| Quotes and checkout | Validates the design, calculates its price, creates a time-limited quote, then turns an accepted quote into an order. |
| Payments | Supports manual InstaPay / Vodafone Cash transfers (with customer reference & receipt upload and staff confirmation in `/admin/payments`) as well as signed webhook online gateways (`paymob` / `fake`). |
| Production | Staff workshop queue (`/admin`), printable production sheets, scheduling, status transitions, checklists, and QC photo uploads. |
| Proofs | Customers approve or request changes to a personalization preview before production; staff upload revised proofs in `/admin`. |
| Refunds | Eligible customers submit claims with evidence photos; staff review and approve/reject in `/admin/refunds`. |
| Catalog & Reports | Admin CRUD and stock availability toggles (`/admin/catalog`), blackout calendar (`/admin/calendar`), and admin-only KPI / funnel / variance reports (`/admin/reports`). |

## Technologies

- PHP 8.3 and Laravel 11 (Sanctum personal access tokens + role middleware)
- MySQL 8 for persistent data
- Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4, light & dark themes)
- Docker Compose for local development and single-VPS production with Caddy TLS
- PHPUnit for backend tests; Vitest + Testing Library for frontend tests

---

## Run locally with Docker

1. Copy the backend environment template and configure local application values:

   ```sh
   cp backend/.env.example backend/.env
   ```

2. Start the local frontend and backend stack:

   ```sh
   docker compose up -d
   ```

3. Generate an application key on first setup, then migrate and seed:

   ```sh
   docker compose exec app php artisan key:generate
   docker compose exec app php artisan migrate --seed
   ```

   `DatabaseSeeder` seeds the resin catalog (`CatalogSeeder`) and disposable
   local accounts (`UserSeeder`, using `SEED_USER_PASSWORD`).

4. Access the local services:
   - Storefront & `/admin` panel: `http://localhost:3000`
   - API: `http://localhost:8080/api` (health: `http://localhost:8080/api/health` and `http://localhost:8080/up`)
   - MySQL: `127.0.0.1:3307`

### Common local commands

```sh
# Backend tests & style check
docker compose exec app php artisan test
docker compose exec app ./vendor/bin/pint --test

# Frontend lint, typecheck, unit tests & production build
docker compose exec frontend sh -c "npm run lint && npx tsc --noEmit && npm test && npm run build"
```

---

## Deploy to a Linux VPS (Docker Compose + Caddy)

The production stack in [`docker-compose.prod.yml`](./docker-compose.prod.yml)
runs Caddy (automatic Let's Encrypt HTTPS), Next.js standalone, Nginx,
PHP-FPM, Queue Worker, Scheduler, and MySQL 8 on an internal Docker network
with only ports `80` and `443` exposed.

### 1. Provision the VPS & DNS

- Ubuntu 22.04/24.04 VPS (minimum 2 vCPU, 2 GB RAM, 20 GB SSD) with Docker Engine & Compose plugin installed.
- Point an `A` (and optionally `AAAA`) DNS record for your domain (e.g. `giftopia.example.com`) to the VPS IP.
- Open firewall ports `22`, `80`, and `443` (`ufw allow 22,80,443/tcp && ufw enable`).

### 2. Configure production secrets

```sh
git clone <your-repo-url> /srv/giftopia
cd /srv/giftopia
cp .env.prod.example .env.prod
chmod 600 .env.prod
```

Edit `.env.prod` and set:

- `APP_DOMAIN` (bare domain, e.g. `giftopia.example.com`)
- `APP_KEY` (generate via `docker run --rm php:8.3-cli php -r 'echo "base64:".base64_encode(random_bytes(32)).PHP_EOL;'`)
- Strong `DB_PASSWORD` and `DB_ROOT_PASSWORD`
- `STUDIO_INSTAPAY_HANDLE`, `STUDIO_VODAFONE_CASH_NUMBER`, `STUDIO_PAYMENT_RECIPIENT_NAME`, `STUDIO_STAFF_EMAIL`
- SMTP / Resend credentials (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`)

### 3. Build and launch

```sh
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

### 4. Run database migrations, catalog seed & create your real admin account

```sh
# Migrate schema
docker compose -f docker-compose.prod.yml --env-file .env.prod exec app php artisan migrate --force

# Seed initial resin catalog (safe — does NOT create disposable test users)
docker compose -f docker-compose.prod.yml --env-file .env.prod exec app php artisan db:seed --class=CatalogSeeder --force

# Create your production admin account interactively via Tinker
docker compose -f docker-compose.prod.yml --env-file .env.prod exec app php artisan tinker --execute='
  \App\Models\User::create([
    "name" => "Studio Admin",
    "email" => "admin@yourdomain.com",
    "password" => \Illuminate\Support\Facades\Hash::make("REPLACE_WITH_STRONG_PASSWORD"),
    "role" => "admin",
  ]);
'
```

### 5. Verify health & enable daily backups

```sh
curl -fsS https://<APP_DOMAIN>/up
curl -fsS https://<APP_DOMAIN>/api/health
```

Schedule daily gzipped MySQL backups (14-day retention) with [`scripts/backup-db.sh`](./scripts/backup-db.sh):

```sh
crontab -e
# Add:
0 3 * * * /srv/giftopia/scripts/backup-db.sh >> /var/log/giftopia-backup.log 2>&1
```

Back up the `private_assets_data` Docker volume periodically alongside database dumps to preserve customer uploads, transfer receipts, digital proofs, and QC photos.

### Updating production

```sh
cd /srv/giftopia
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.prod exec app php artisan migrate --force
```
