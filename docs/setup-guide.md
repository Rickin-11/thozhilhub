# THOZHILHUB — Windows Setup & Deployment Guide

## 1. Prerequisites
- Python 3.11+ (verified on Python 3.15)
- Node.js 20+ & npm
- MySQL Server 8.0+ (running on `localhost:3306` with database `tholizh_hub`)

## 2. Environment Setup
1. Copy `.env.example` to `.env` in `E:\mini project\.env`.
2. Set `DB_USER`, `DB_PASSWORD`, `DB_NAME=tholizh_hub`, `JWT_SECRET_KEY`, and `ADMIN_PASSWORD`.
3. Optionally create the MySQL schema manually using `database/schema.sql` and `database/seed.sql` in MySQL Workbench, or let Flask initialize the tables and seed data automatically on startup.

## 3. Running Locally (Windows PowerShell)

**MySQL Server:** Ensure the `MySQL80` Windows service is running (`Start-Service MySQL80` if needed).

**Flask Backend (port 5000):**
```powershell
cd "E:\mini project\backend"
python -m pip install -r requirements.txt
python app.py
```

**Frontend (Customer + Professional + Admin SPA on port 5173):**
```powershell
cd "E:\mini project\frontend"
npm install
npm run dev
```

Open `http://localhost:5173`.

## 4. Database Migrations (`Flask-Migrate`)
```powershell
cd "E:\mini project\backend"
python -m flask --app app:app db migrate -m "Describe schema change"
python -m flask --app app:app db upgrade
```

## 5. Production Build & Checklist
```powershell
cd "E:\mini project\frontend"
npm run build
```
- Set `FLASK_ENV=production`, a strong `JWT_SECRET_KEY` and `SECRET_KEY`, and restrict `CORS_ORIGINS` to your production domain.
- Configure `GOOGLE_MAPS_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `SMS_PROVIDER_KEY`, and `EMAIL_PROVIDER_KEY`.
- Serve behind HTTPS with a production WSGI/ASGI server (e.g., Gunicorn/Waitress/Eventlet on Linux/Windows) and regular MySQL backups (`mysqldump`).
