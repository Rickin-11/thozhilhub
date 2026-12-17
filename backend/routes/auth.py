import hashlib
import secrets
import uuid
from datetime import timedelta

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    get_jwt_identity,
    jwt_required,
)

from database import hash_password, verify_password
from extensions import db
from middleware.auth import get_current_user, rate_limit, record_audit_log
from models import CustomerProfile, OtpVerification, ProfessionalProfile, User, utcnow
from utils.serializers import serial_user

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _hash_otp(otp: str) -> str:
    secret = current_app.config["JWT_SECRET_KEY"]
    return hashlib.sha256(f"{secret}:{otp}".encode("utf-8")).hexdigest()


@auth_bp.post("/register")
@rate_limit(max_requests=25, window_seconds=60, bucket="auth_register")
def register():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    phone = (data.get("phone") or "").strip() or None
    role = data.get("role", "customer")
    lang = data.get("preferred_language", "en")

    if not name or not email or not password:
        return jsonify({"error": "Name, email and password are required"}), 400
    if role not in ("customer", "professional"):
        return jsonify({"error": "Invalid role"}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must contain at least 8 characters"}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 409
    if phone and User.query.filter_by(phone=phone).first():
        return jsonify({"error": "Phone number already registered"}), 409

    referred_by_id = None
    ref_code = (data.get("referral_code") or "").strip().upper()
    if ref_code:
        ref_user = User.query.filter_by(referral_code=ref_code).first()
        if ref_user:
            referred_by_id = ref_user.id

    user = User(
        name=name,
        email=email,
        phone=phone,
        role=role,
        preferred_language=lang if lang in ("en", "ta") else "en",
        referral_code=f"TH{uuid.uuid4().hex[:6].upper()}",
        referred_by=referred_by_id,
        password_hash=hash_password(password),
    )
    db.session.add(user)
    db.session.flush()

    if role == "customer":
        db.session.add(CustomerProfile(user_id=user.id, default_city="Coimbatore"))
    else:
        db.session.add(
            ProfessionalProfile(
                user_id=user.id,
                verification_status="PENDING",
                city=(data.get("city") or "Coimbatore").strip(),
                bio=(data.get("bio") or "").strip(),
                years_experience=int(data.get("years_experience") or 0),
                skills=data.get("skills") or [],
                service_areas=data.get("service_areas") or ["Coimbatore"],
            )
        )

    record_audit_log(user.id, "USER_REGISTERED", "user", user.id, {"role": role})
    db.session.commit()

    access_token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    refresh_token = create_refresh_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({
        "message": "Registration successful",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": serial_user(user),
    }), 201


@auth_bp.post("/login")
@rate_limit(max_requests=30, window_seconds=60, bucket="auth_login")
def login():
    data = request.get_json() or {}
    identifier = (data.get("identifier") or data.get("email") or data.get("phone") or "").strip()
    password = data.get("password") or ""

    if not identifier or not password:
        return jsonify({"error": "Email or phone and password are required"}), 400

    user = User.query.filter_by(email=identifier.lower()).first()
    if not user:
        user = User.query.filter_by(phone=identifier).first()

    if not user or not verify_password(password, user.password_hash):
        return jsonify({"error": "Invalid credentials"}), 401
    if not user.active:
        return jsonify({"error": "Account suspended"}), 403

    record_audit_log(user.id, "USER_LOGIN", "user", user.id)
    db.session.commit()

    access_token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    refresh_token = create_refresh_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": serial_user(user),
    })


@auth_bp.post("/refresh")
@jwt_required(refresh=True)
def refresh():
    identity = get_jwt_identity()
    user = db.session.get(User, int(identity))
    if not user or not user.active:
        return jsonify({"error": "User unavailable"}), 403
    token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({"access_token": token})


@auth_bp.get("/profile")
@jwt_required()
def get_profile():
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(serial_user(user))


@auth_bp.put("/profile")
@jwt_required()
def update_profile():
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found"}), 404
    data = request.get_json() or {}
    if "name" in data and (data["name"] or "").strip():
        user.name = data["name"].strip()
    if "preferred_language" in data and data["preferred_language"] in ("en", "ta"):
        user.preferred_language = data["preferred_language"]
    if "phone" in data:
        phone = (data["phone"] or "").strip() or None
        if phone and phone != user.phone and User.query.filter_by(phone=phone).first():
            return jsonify({"error": "Phone number already in use"}), 409
        user.phone = phone
    db.session.commit()
    return jsonify(serial_user(user))


@auth_bp.post("/send-otp")
@rate_limit(max_requests=10, window_seconds=60, bucket="auth_otp")
def send_otp():
    data = request.get_json() or {}
    target = (data.get("target") or data.get("phone") or data.get("email") or "").strip().lower()
    purpose = data.get("purpose", "VERIFY_PHONE")
    if not target:
        return jsonify({"error": "Target email or phone is required"}), 400

    otp = f"{secrets.randbelow(900000) + 100000}"
    record = OtpVerification(
        target=target,
        purpose=purpose,
        otp_hash=_hash_otp(otp),
        attempts=0,
        max_attempts=5,
        expires_at=utcnow() + timedelta(minutes=10),
    )
    db.session.add(record)
    db.session.commit()

    # In production with SMS/email keys, deliver via provider; in local dev/test expose test preview only when unconfigured
    sms_configured = bool(current_app.config.get("SMS_PROVIDER_KEY") or current_app.config.get("EMAIL_PROVIDER_KEY"))
    response = {
        "message": "OTP generated",
        "expires_in_seconds": 600,
        "provider_configured": sms_configured,
    }
    if not sms_configured and not current_app.config.get("TESTING", False):
        response["dev_otp_preview"] = otp
    elif current_app.config.get("TESTING", False):
        response["dev_otp_preview"] = otp
    return jsonify(response), 201


@auth_bp.post("/verify-otp")
@rate_limit(max_requests=15, window_seconds=60, bucket="auth_verify_otp")
def verify_otp():
    data = request.get_json() or {}
    target = (data.get("target") or data.get("phone") or data.get("email") or "").strip().lower()
    otp = (data.get("otp") or "").strip()
    purpose = data.get("purpose", "VERIFY_PHONE")

    record = (
        OtpVerification.query
        .filter_by(target=target, purpose=purpose, verified_at=None)
        .order_by(OtpVerification.created_at.desc())
        .first()
    )
    if not record:
        return jsonify({"error": "No pending OTP found"}), 404
    if record.expires_at < utcnow():
        return jsonify({"error": "OTP expired"}), 400
    if record.attempts >= record.max_attempts:
        return jsonify({"error": "Maximum OTP attempts exceeded"}), 429

    record.attempts += 1
    if record.otp_hash != _hash_otp(otp):
        db.session.commit()
        return jsonify({"error": "Invalid OTP"}), 400

    record.verified_at = utcnow()
    user = User.query.filter((User.email == target) | (User.phone == target)).first()
    if user:
        if "@" in target:
            user.is_email_verified = True
        else:
            user.is_phone_verified = True
    db.session.commit()
    return jsonify({"message": "OTP verified successfully", "verified": True})


@auth_bp.post("/forgot-password")
@rate_limit(max_requests=10, window_seconds=60, bucket="forgot_pw")
def forgot_password():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"message": "If an account exists, a reset OTP has been generated."})

    otp = f"{secrets.randbelow(900000) + 100000}"
    db.session.add(
        OtpVerification(
            target=email,
            purpose="RESET_PASSWORD",
            otp_hash=_hash_otp(otp),
            expires_at=utcnow() + timedelta(minutes=15),
        )
    )
    db.session.commit()
    res = {"message": "If an account exists, a reset OTP has been generated."}
    if not current_app.config.get("EMAIL_PROVIDER_KEY"):
        res["dev_otp_preview"] = otp
    return jsonify(res)


@auth_bp.post("/reset-password")
@rate_limit(max_requests=10, window_seconds=60, bucket="reset_pw")
def reset_password():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    otp = (data.get("otp") or "").strip()
    new_password = data.get("new_password") or ""
    if len(new_password) < 8:
        return jsonify({"error": "Password must contain at least 8 characters"}), 400

    record = (
        OtpVerification.query
        .filter_by(target=email, purpose="RESET_PASSWORD", verified_at=None)
        .order_by(OtpVerification.created_at.desc())
        .first()
    )
    if not record or record.expires_at < utcnow() or record.attempts >= record.max_attempts:
        return jsonify({"error": "Invalid or expired reset code"}), 400

    record.attempts += 1
    if record.otp_hash != _hash_otp(otp):
        db.session.commit()
        return jsonify({"error": "Invalid reset code"}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "User not found"}), 404

    record.verified_at = utcnow()
    user.password_hash = hash_password(new_password)
    record_audit_log(user.id, "PASSWORD_RESET", "user", user.id)
    db.session.commit()
    return jsonify({"message": "Password updated successfully"})
