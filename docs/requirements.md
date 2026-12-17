# THOZHILHUB — Functional & Non-Functional Requirements Summary

- **Target Launch:** Coimbatore, Tamil Nadu, India (`INR`, English & Tamil).
- **Roles:** `customer`, `professional`, `admin`.
- **Core Workflows:**
  1. Multi-modal auth (email or phone login, bcrypt hashing, JWT access + refresh, OTP verification, forgot/reset password).
  2. Dynamic service categories & catalog managed by Admin.
  3. Matching engine & discovery with category, locality, distance, price, rating, and online filters.
  4. Bookings (`INSTANT`, `SCHEDULED`, `QUOTATION`), full lifecycle statuses, concurrency-safe job claiming, and quotation comparison.
  5. Live Socket.IO chat, read receipts, booking updates, notifications, and live ETA/GPS updates.
  6. Server-verified Razorpay test-mode payments, invoices, configurable commission engine, and professional payout ledger.
  7. Admin verification, user suspension, dispute resolution, coupons, and audit logging.
