# THOZHILHUB — Local Services. One Platform.

THOZHILHUB is a full-stack local-services marketplace built for **Coimbatore, Tamil Nadu, India** (`INR` currency, **English & Tamil** UI support). It connects households with verified service professionals across Home Services, Automotive, Personal Services, Education, and Other Services.

---

## Architecture Highlights

- **Frontend (`frontend/src/`):** React 19 + Vite + Tailwind CSS + React Router + Axios + Context API + Lucide Icons + Socket.IO Client
  - **Customer Application:** [customer/](file:///e:/mini%20project/frontend/src/customer) — Landing page, EN/TA switcher, Coimbatore area selector, service/professional discovery with filters, booking wizard (Instant / Scheduled / Multiple Quotations), saved addresses, favorites, coupons (`CBE100`), real-time chat, live ETA tracking, Razorpay test-mode checkout + invoices, reviews & disputes.
  - **Professional Application:** [professional/](file:///e:/mini%20project/frontend/src/professional) — Onboarding & ID/certificate upload, admin verification workflow, online/offline availability toggle, nearby job feed, quotation submission, live GPS sharing, status progression, completion photos, earnings & commission ledger.
  - **Admin Dashboard:** [admin/](file:///e:/mini%20project/frontend/src/admin) — KPI metrics, professional verification queue (Approve/Reject/Suspend), user suspension/reactivation, dynamic category & service catalog management, dispute resolution, financial reports & payout settlement, configurable commission rate, audit logs.
- **Backend (`backend/`):** Modular Flask monolith with Blueprints (`auth`, `catalog`, `customers`, `professionals`, `bookings`, `payments`, `admin`), Flask-SQLAlchemy (24 tables), Flask-Migrate, Flask-JWT-Extended (access + refresh tokens), bcrypt password hashing, rate limiting, secure file uploads, matching engine, and Flask-SocketIO.
- **Database (`database/`):** MySQL 8+ schema ([schema.sql](file:///e:/mini%20project/database/schema.sql)) and seed ([seed.sql](file:///e:/mini%20project/database/seed.sql)), plus SQLAlchemy auto-initialization and Flask-Migrate (`backend/migrations/`).

---

## Quick Start (Windows PowerShell)

### 1. Backend (Flask + MySQL)
```powershell
cd "E:\mini project\backend"
python -m pip install -r requirements.txt
python app.py
```
Runs on `http://127.0.0.1:5000`. Uses `.env` at the project root (`DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`, or `DATABASE_URL`).

### 2. Frontend (React + Vite + Tailwind)
```powershell
cd "E:\mini project\frontend"
npm install
npm run dev
```
Open **`http://localhost:5173`**.

---

## Automated Tests

```powershell
# Backend tests (in-memory SQLite test config)
cd "E:\mini project\backend"
python -m pytest -v

# Frontend tests & production build
cd "E:\mini project\frontend"
npm test
npm run build
```

---

## Seeded Development Accounts

- **Admin:** Configured via `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` (defaults to `admin@tholizhub.local` / `Admin@12345`).
- **Sample Customer:** `customer@tholizhub.local` / `Customer@123`
- **Sample Verified Professionals:** `karthik.pro@tholizhub.local`, `senthil.pro@tholizhub.local`, `meenakshi.pro@tholizhub.local`, `praveen.pro@tholizhub.local` (password `Pro@12345`).

> Change or disable development seed accounts before deploying to production.

---

## Credential-Dependent External Integrations

- **Google Maps Platform (`GOOGLE_MAPS_API_KEY`):** Uses Google Geocoding API when configured; falls back gracefully to Coimbatore neighborhood coordinates & Haversine distance/ETA locally.
- **Razorpay (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`):** Creates real Razorpay orders when configured; runs a server-verified HMAC-SHA256 `test_mode` order/signature flow locally without pretending external bank settlements occurred.
- **SMS / Email OTP (`SMS_PROVIDER_KEY`, `EMAIL_PROVIDER_KEY`):** Generates hashed, rate-limited, expiring OTPs in `otp_verifications`. External SMS/email delivery requires provider keys.

See [docs/setup-guide.md](file:///e:/mini%20project/docs/setup-guide.md), [docs/architecture.md](file:///e:/mini%20project/docs/architecture.md), and [docs/api-documentation.md](file:///e:/mini%20project/docs/api-documentation.md) for full details.
