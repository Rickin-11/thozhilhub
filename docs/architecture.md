# THOZHILHUB — System Architecture

## 1. Overview
THOZHILHUB is structured as a **modular monolith** with a Python/Flask REST & Socket.IO backend and a React/Vite/Tailwind single-page frontend housing three role-aware workspaces:
1. **Customer App** (`/`, `/discover`, `/customer`)
2. **Professional App** (`/professional`)
3. **Admin Dashboard** (`/admin`)

## 2. Backend Module Layout (`backend/`)
- `app.py` — Application factory (`create_app`), blueprint registration, error handlers, Socket.IO wiring, DB initialization & seeding.
- `config.py` — Environment-driven configuration (`DevelopmentConfig`, `ProductionConfig`, `TestingConfig`).
- `extensions.py` — Shared instances (`db`, `migrate`, `jwt`, `cors`, `socketio`).
- `database.py` — bcrypt password helpers and idempotent development seeding for Coimbatore.
- `models/` — 24 normalized SQLAlchemy models across `user.py`, `service.py`, `booking.py`, `finance.py`, `engagement.py`, `system.py`.
- `routes/` — REST Blueprints: `auth.py`, `catalog.py`, `customers.py`, `professionals.py`, `bookings.py`, `payments.py`, `admin.py`.
- `services/` — Business logic isolated from HTTP handlers:
  - `matching_service.py` (category, skills, verification gate, online status, radius, distance, rating, cancellations)
  - `geo_service.py` (Google Maps Geocoding with Coimbatore locality fallback + Haversine ETA)
  - `payment_service.py` (Razorpay order/signature verification, configurable commission calculation, earning ledger)
  - `notification_service.py` (persisted notifications + Socket.IO real-time push)
- `middleware/auth.py` — `role_required`, sliding-window `rate_limit`, and `record_audit_log`.
- `sockets/events.py` — JWT-authenticated Socket.IO rooms (`user_<id>`, `booking_<id>`), live location updates, read receipts.
- `utils/` — Serializers (including address-privacy masking for unclaimed jobs) and validated file uploads.

## 3. Security & Concurrency Decisions
- **Passwords:** Hashed with `bcrypt` (backward-compatible verification for legacy hashes).
- **Concurrency-Safe Booking Claim:** Conditional SQL `UPDATE bookings SET professional_id = :pro_id, status = 'ACCEPTED' WHERE id = :id AND professional_id IS NULL AND status IN ('REQUESTED', 'SEARCHING')`.
- **Verification Gate:** Professionals with `verification_status != 'VERIFIED'` cannot view open job requests, claim bookings, or submit quotations.
- **Financial Integrity:** Booking amounts, discounts, Razorpay HMAC-SHA256 signatures, and platform commissions are always verified and computed on the server.
