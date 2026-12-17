from flask import Blueprint, jsonify, request
from sqlalchemy import func

from extensions import db
from middleware.auth import get_current_user, record_audit_log, role_required
from models import (
    AdminSetting,
    AuditLog,
    Booking,
    Commission,
    Coupon,
    Dispute,
    Payment,
    ProfessionalEarning,
    ProfessionalProfile,
    User,
    utcnow,
)
from services.notification_service import push_notification
from utils.serializers import serial_booking, serial_payment, serial_professional, serial_user

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/overview")
@admin_bp.get("/dashboard")
@role_required("admin")
def dashboard():
    gross_value = db.session.query(func.coalesce(func.sum(Commission.gross_amount), 0)).scalar()
    platform_rev = db.session.query(func.coalesce(func.sum(Commission.platform_fee), 0)).scalar()
    pro_earnings_total = db.session.query(func.coalesce(func.sum(Commission.net_professional_amount), 0)).scalar()

    return jsonify({
        "customers": User.query.filter_by(role="customer").count(),
        "professionals": User.query.filter_by(role="professional").count(),
        "verified_professionals": ProfessionalProfile.query.filter_by(verification_status="VERIFIED").count(),
        "pending_verifications": ProfessionalProfile.query.filter_by(verification_status="PENDING").count(),
        "bookings": Booking.query.count(),
        "active_bookings": Booking.query.filter(Booking.status.in_(["REQUESTED", "SEARCHING", "ACCEPTED", "ON_THE_WAY", "ARRIVED", "IN_PROGRESS"])).count(),
        "completed_bookings": Booking.query.filter(Booking.status.in_(["COMPLETED", "PAID"])).count(),
        "cancelled_bookings": Booking.query.filter_by(status="CANCELLED").count(),
        "open_disputes": Dispute.query.filter(Dispute.status.in_(["OPEN", "UNDER_REVIEW"])).count(),
        "gross_booking_value": float(gross_value or 0),
        "platform_revenue": float(platform_rev or 0),
        "professional_payouts_total": float(pro_earnings_total or 0),
    })


@admin_bp.get("/users")
@role_required("admin")
def list_users():
    role = request.args.get("role")
    q = (request.args.get("q") or "").strip()
    query = User.query
    if role:
        query = query.filter_by(role=role)
    if q:
        query = query.filter(User.name.ilike(f"%{q}%") | User.email.ilike(f"%{q}%") | User.phone.ilike(f"%{q}%"))
    rows = query.order_by(User.created_at.desc()).all()
    return jsonify([serial_user(u) for u in rows])


@admin_bp.patch("/users/<int:user_id>")
@role_required("admin")
def update_user_status(user_id):
    admin_user = get_current_user()
    target = db.session.get(User, user_id)
    if not target:
        return jsonify({"error": "User not found"}), 404
    data = request.get_json() or {}
    if "active" in data:
        target.active = bool(data["active"])
    if "name" in data and (data["name"] or "").strip():
        target.name = data["name"].strip()
    record_audit_log(admin_user.id, "USER_UPDATED", "user", target.id, {"active": target.active})
    db.session.commit()
    return jsonify(serial_user(target))


@admin_bp.get("/professionals")
@role_required("admin")
def list_professionals_admin():
    status = request.args.get("status")
    query = User.query.join(ProfessionalProfile, ProfessionalProfile.user_id == User.id).filter(User.role == "professional")
    if status:
        query = query.filter(ProfessionalProfile.verification_status == status.upper())
    rows = query.order_by(User.created_at.desc()).all()
    return jsonify([serial_professional(u, include_sensitive=True) for u in rows])


@admin_bp.put("/professionals/<int:pro_id>/verify")
@role_required("admin")
def verify_professional(pro_id):
    admin_user = get_current_user()
    target = db.session.get(User, pro_id)
    if not target or not target.professional_profile:
        return jsonify({"error": "Professional not found"}), 404

    data = request.get_json() or {}
    status = (data.get("status") or "VERIFIED").upper()
    if status not in ("PENDING", "VERIFIED", "REJECTED", "SUSPENDED"):
        return jsonify({"error": "Invalid verification status"}), 400

    pro = target.professional_profile
    pro.verification_status = status
    pro.rejection_reason = data.get("reason")
    if status == "VERIFIED":
        pro.verified_at = utcnow()
        pro.verified_by = admin_user.id
        target.active = True
    elif status == "SUSPENDED":
        target.active = False

    push_notification(
        target.id,
        f"Verification Status: {status}",
        f"Your THOZHILHUB professional profile is now {status}.",
        category="SYSTEM",
    )
    record_audit_log(admin_user.id, "PRO_VERIFICATION_UPDATED", "professional", target.id, {"status": status})
    db.session.commit()
    return jsonify(serial_professional(target, include_sensitive=True))


@admin_bp.get("/bookings")
@role_required("admin")
def admin_bookings():
    status = request.args.get("status")
    query = Booking.query
    if status:
        query = query.filter_by(status=status.upper())
    rows = query.order_by(Booking.created_at.desc()).limit(200).all()
    return jsonify([serial_booking(b) for b in rows])


@admin_bp.get("/disputes")
@role_required("admin")
def admin_disputes():
    rows = Dispute.query.order_by(Dispute.created_at.desc()).all()
    return jsonify([
        {
            "id": d.id,
            "booking_id": d.booking_id,
            "raised_by": d.raised_by,
            "reason": d.reason,
            "description": d.description,
            "status": d.status,
            "resolution_notes": d.resolution_notes,
            "created_at": d.created_at.isoformat(),
        }
        for d in rows
    ])


@admin_bp.patch("/disputes/<int:dispute_id>")
@role_required("admin")
def resolve_dispute(dispute_id):
    admin_user = get_current_user()
    d = db.session.get(Dispute, dispute_id)
    if not d:
        return jsonify({"error": "Dispute not found"}), 404
    data = request.get_json() or {}
    d.status = (data.get("status") or "RESOLVED").upper()
    d.resolution_notes = data.get("resolution_notes")
    d.resolved_by = admin_user.id
    d.resolved_at = utcnow()
    record_audit_log(admin_user.id, "DISPUTE_UPDATED", "dispute", d.id, {"status": d.status})
    db.session.commit()
    return jsonify({"id": d.id, "status": d.status, "resolution_notes": d.resolution_notes})


@admin_bp.get("/coupons")
@role_required("admin")
def list_coupons():
    rows = Coupon.query.order_by(Coupon.created_at.desc()).all()
    return jsonify([
        {
            "id": c.id,
            "code": c.code,
            "title": c.title,
            "discount_type": c.discount_type,
            "discount_value": float(c.discount_value),
            "max_discount": float(c.max_discount),
            "min_booking_amount": float(c.min_booking_amount),
            "max_uses": c.max_uses,
            "used_count": c.used_count,
            "active": c.active,
        }
        for c in rows
    ])


@admin_bp.post("/coupons")
@role_required("admin")
def create_coupon():
    data = request.get_json() or {}
    code = (data.get("code") or "").strip().upper()
    title = (data.get("title") or "").strip()
    if not code or not title:
        return jsonify({"error": "Code and title are required"}), 400
    c = Coupon(
        code=code,
        title=title,
        discount_type=(data.get("discount_type") or "FLAT").upper(),
        discount_value=float(data.get("discount_value") or 50),
        max_discount=float(data.get("max_discount") or 200),
        min_booking_amount=float(data.get("min_booking_amount") or 200),
        max_uses=int(data.get("max_uses") or 100),
        active=bool(data.get("active", True)),
    )
    db.session.add(c)
    db.session.commit()
    return jsonify({"id": c.id, "code": c.code, "title": c.title}), 201


@admin_bp.get("/settings")
@role_required("admin")
def get_settings():
    rows = AdminSetting.query.order_by(AdminSetting.key).all()
    return jsonify([{"key": r.key, "value": r.value, "description": r.description} for r in rows])


@admin_bp.put("/settings")
@role_required("admin")
def update_settings():
    admin_user = get_current_user()
    data = request.get_json() or {}
    for key, value in data.items():
        setting = AdminSetting.query.filter_by(key=key).first()
        if not setting:
            setting = AdminSetting(key=key, value=str(value), updated_by=admin_user.id)
            db.session.add(setting)
        else:
            setting.value = str(value)
            setting.updated_by = admin_user.id
    record_audit_log(admin_user.id, "SETTINGS_UPDATED", "admin_settings", None, data)
    db.session.commit()
    return jsonify({"message": "Settings updated"})


@admin_bp.get("/reports")
@role_required("admin")
def financial_reports():
    commissions = Commission.query.order_by(Commission.created_at.desc()).all()
    payments = Payment.query.order_by(Payment.created_at.desc()).limit(100).all()
    earnings = ProfessionalEarning.query.order_by(ProfessionalEarning.created_at.desc()).limit(100).all()
    return jsonify({
        "totals": {
            "gross_volume": round(sum(float(c.gross_amount) for c in commissions), 2),
            "platform_commission": round(sum(float(c.platform_fee) for c in commissions), 2),
            "professional_net": round(sum(float(c.net_professional_amount) for c in commissions), 2),
        },
        "payments": [serial_payment(p) for p in payments],
        "earnings": [
            {
                "id": e.id,
                "professional_id": e.professional_id,
                "booking_id": e.booking_id,
                "gross_amount": float(e.gross_amount),
                "platform_fee": float(e.platform_fee),
                "net_amount": float(e.net_amount),
                "payout_status": e.payout_status,
                "created_at": e.created_at.isoformat(),
            }
            for e in earnings
        ],
    })


@admin_bp.post("/earnings/<int:earning_id>/settle")
@role_required("admin")
def settle_earning(earning_id):
    admin_user = get_current_user()
    e = db.session.get(ProfessionalEarning, earning_id)
    if not e:
        return jsonify({"error": "Earning record not found"}), 404
    data = request.get_json() or {}
    e.payout_status = "SETTLED"
    e.settled_at = utcnow()
    e.payout_reference = data.get("payout_reference") or f"NEFT-CBE-{e.id}"
    record_audit_log(admin_user.id, "EARNING_SETTLED", "professional_earning", e.id, {"ref": e.payout_reference})
    db.session.commit()
    return jsonify({"id": e.id, "payout_status": e.payout_status, "payout_reference": e.payout_reference})


@admin_bp.get("/audit-logs")
@role_required("admin")
def list_audit_logs():
    rows = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(100).all()
    return jsonify([
        {
            "id": r.id,
            "actor_id": r.actor_id,
            "action": r.action,
            "entity_type": r.entity_type,
            "entity_id": r.entity_id,
            "details": r.details,
            "ip_address": r.ip_address,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ])
