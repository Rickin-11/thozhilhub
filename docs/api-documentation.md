# THOZHILHUB — REST & Socket.IO API Reference

Base URL: `http://127.0.0.1:5000`

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register customer or professional (`name`, `email`, `password`, optional `phone`, `role`, `referral_code`)
- `POST /api/auth/login` — Login with `identifier` (email or phone) and `password`; returns `access_token`, `refresh_token`, `user`
- `POST /api/auth/refresh` — Refresh JWT access token (requires refresh token)
- `GET /api/auth/profile` | `PUT /api/auth/profile` — Get or update user profile & language (`en`/`ta`)
- `POST /api/auth/send-otp` | `POST /api/auth/verify-otp` — Generate & verify 6-digit OTP (attempt-limited)
- `POST /api/auth/forgot-password` | `POST /api/auth/reset-password` — OTP-based password reset

## Catalog, Geo & Coupons (`/api`)
- `GET /api/categories` — List active categories (`POST/PUT` admin-only)
- `GET /api/services` | `GET /api/services/search` — List & search services (`POST/PUT` admin-only)
- `POST /api/geo/geocode` — Geocode Coimbatore address (Google Maps or locality fallback)
- `POST /api/coupons/validate` — Validate coupon code (e.g., `CBE100`)
- `GET /api/banners` — Active promotional banner

## Customers, Notifications & Uploads (`/api`)
- `GET/PUT /api/customers/profile`
- `GET/POST /api/customers/addresses`, `DELETE /api/customers/addresses/:id`
- `GET/POST /api/customers/favorites`, `DELETE /api/customers/favorites/:pro_id`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`
- `POST /api/uploads` (multipart `file` + `subfolder`), `GET /api/uploads/:subfolder/:filename`

## Professionals (`/api/professionals`)
- `GET /api/professionals` — Search/match verified professionals (`q`, `category_id`, `area`, `min_rating`, `max_price`, `online_only`, `sort`)
- `GET /api/professionals/nearby` — Radius-based nearby verified professionals
- `GET /api/professionals/:id` | `GET /api/professionals/:id/reviews`
- `POST /api/professionals/register` — Complete professional onboarding (skills, areas, radius, docs, bank/UPI)
- `GET/PUT /api/professionals/me` — Availability (`is_online`), working hours, leave dates, live coordinates
- `GET /api/professionals/me/earnings` — Gross, commission, net earnings & payout ledger

## Bookings, Quotations, Chat, Reviews & Disputes (`/api`)
- `POST /api/bookings` — Create `INSTANT`, `SCHEDULED`, or `QUOTATION` booking
- `GET /api/bookings` | `GET /api/bookings/:id` — Role-filtered bookings
- `PUT /api/bookings/:id/status` (and `PATCH /api/bookings/:id`) — Role-authorized status transitions & atomic claim
- `POST /api/bookings/:id/cancel` | `POST /api/bookings/:id/images` | `POST /api/bookings/:id/location`
- `GET/POST /api/bookings/:id/quotations` | `POST /api/quotations/:id/accept`
- `GET/POST /api/bookings/:id/messages`
- `POST /api/reviews` | `GET/POST /api/disputes`

## Payments (`/api/payments`)
- `POST /api/payments/create-order` — Create server-priced Razorpay or `test_mode` order
- `POST /api/payments/verify` — Verify HMAC-SHA256 signature, mark `PAID`, record `Commission` & `ProfessionalEarning`
- `GET /api/payments/history` | `GET /api/payments/:id/invoice` | `POST /api/payments/:id/refund` (admin)

## Admin (`/api/admin`)
- `GET /api/admin/dashboard` (alias `/api/admin/overview`)
- `GET /api/admin/users`, `PATCH /api/admin/users/:id`
- `GET /api/admin/professionals`, `PUT /api/admin/professionals/:id/verify`
- `GET /api/admin/bookings`, `GET/PATCH /api/admin/disputes`
- `GET/POST /api/admin/coupons`, `GET/PUT /api/admin/settings`
- `GET /api/admin/reports`, `POST /api/admin/earnings/:id/settle`, `GET /api/admin/audit-logs`

## Socket.IO Events
- Client emits: `join_user`, `join_booking`, `location_update`, `mark_messages_read` (all JWT-authenticated)
- Server emits: `notification`, `booking_updated`, `new_message`, `location_updated`, `messages_read`
