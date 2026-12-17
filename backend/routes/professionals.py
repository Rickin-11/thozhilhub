from flask import Blueprint, jsonify, request
from sqlalchemy import func

from extensions import db
from middleware.auth import get_current_user, record_audit_log, role_required
from models import (
    Booking,
    ProfessionalEarning,
    ProfessionalProfile,
    ProfessionalService,
    Review,
    Service,
    User,
)
from services.geo_service import geocode_address
from services.matching_service import match_professionals
from utils.serializers import serial_professional

professionals_bp = Blueprint("professionals", __name__, url_prefix="/api/professionals")


@professionals_bp.get("")
def list_professionals():
    results = match_professionals(
        service_id=request.args.get("service_id"),
        service_query=request.args.get("q"),
        category_id=request.args.get("category_id"),
        city=request.args.get("city", "Coimbatore"),
        area=request.args.get("area"),
        lat=request.args.get("lat", type=float),
        lng=request.args.get("lng", type=float),
        max_distance_km=request.args.get("max_distance", type=float),
        min_rating=request.args.get("min_rating", default=0.0, type=float),
        max_price=request.args.get("max_price", type=float),
        online_only=request.args.get("online_only") == "true",
        sort_by=request.args.get("sort", "relevance"),
    )
    return jsonify([serial_professional(u, distance_km=d) for u, d in results])


@professionals_bp.get("/nearby")
def nearby_professionals():
    lat = request.args.get("lat", type=float)
    lng = request.args.get("lng", type=float)
    area = request.args.get("area", "RS Puram")
    if lat is None or lng is None:
        geo = geocode_address("", area=area, city=request.args.get("city", "Coimbatore"))
        lat, lng = geo["lat"], geo["lng"]
    results = match_professionals(
        service_id=request.args.get("service_id"),
        lat=lat,
        lng=lng,
        max_distance_km=request.args.get("radius", default=15.0, type=float),
        sort_by="distance",
    )
    return jsonify([serial_professional(u, distance_km=d) for u, d in results])


@professionals_bp.get("/<int:pro_id>")
def get_professional(pro_id):
    user = db.session.get(User, pro_id)
    if not user or user.role != "professional" or not user.professional_profile:
        return jsonify({"error": "Professional not found"}), 404
    reviews = Review.query.filter_by(professional_id=pro_id).order_by(Review.created_at.desc()).limit(20).all()
    payload = serial_professional(user)
    payload["reviews"] = [
        {
            "id": r.id,
            "rating": r.rating,
            "comment": r.comment,
            "customer_name": (db.session.get(User, r.customer_id).name if db.session.get(User, r.customer_id) else "Customer"),
            "created_at": r.created_at.isoformat(),
        }
        for r in reviews
    ]
    return jsonify(payload)


@professionals_bp.get("/<int:pro_id>/reviews")
def professional_reviews(pro_id):
    rows = Review.query.filter_by(professional_id=pro_id).order_by(Review.created_at.desc()).all()
    return jsonify([
        {
            "id": r.id,
            "booking_id": r.booking_id,
            "rating": r.rating,
            "comment": r.comment,
            "customer_name": (db.session.get(User, r.customer_id).name if db.session.get(User, r.customer_id) else "Customer"),
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ])


@professionals_bp.post("/register")
@role_required("professional")
def complete_professional_onboarding():
    user = get_current_user()
    pro = user.professional_profile
    if not pro:
        pro = ProfessionalProfile(user_id=user.id)
        db.session.add(pro)
        db.session.flush()

    data = request.get_json() or {}
    if "bio" in data:
        pro.bio = data["bio"]
    if "years_experience" in data:
        pro.years_experience = int(data["years_experience"] or 0)
    if "skills" in data and isinstance(data["skills"], list):
        pro.skills = data["skills"]
    if "service_areas" in data and isinstance(data["service_areas"], list):
        pro.service_areas = data["service_areas"]
    if "city" in data:
        pro.city = data["city"]
    if "service_radius_km" in data:
        pro.service_radius_km = float(data["service_radius_km"] or 12)
    if "hourly_rate" in data:
        pro.hourly_rate = float(data["hourly_rate"] or 350)
    if "id_document_url" in data:
        pro.id_document_url = data["id_document_url"]
    if "certificate_url" in data:
        pro.certificate_url = data["certificate_url"]
    if "bank_account_name" in data:
        pro.bank_account_name = data["bank_account_name"]
    if "bank_account_last4" in data:
        pro.bank_account_last4 = str(data["bank_account_last4"])[-4:]
    if "bank_ifsc" in data:
        pro.bank_ifsc = data["bank_ifsc"]
    if "upi_id" in data:
        pro.upi_id = data["upi_id"]

    area = (pro.service_areas[0] if pro.service_areas else "RS Puram")
    geo = geocode_address(data.get("address", ""), area=area, city=pro.city)
    pro.base_lat = data.get("lat") or geo["lat"]
    pro.base_lng = data.get("lng") or geo["lng"]
    pro.current_lat = pro.base_lat
    pro.current_lng = pro.base_lng

    service_ids = data.get("service_ids") or []
    if isinstance(service_ids, list) and service_ids:
        ProfessionalService.query.filter_by(professional_id=user.id).delete()
        for sid in service_ids:
            if db.session.get(Service, int(sid)):
                db.session.add(
                    ProfessionalService(
                        professional_id=user.id,
                        service_id=int(sid),
                        custom_price=pro.hourly_rate,
                        experience_years=pro.years_experience,
                        active=True,
                    )
                )

    record_audit_log(user.id, "PRO_ONBOARDING_UPDATED", "professional_profile", pro.id)
    db.session.commit()
    return jsonify(serial_professional(user, include_sensitive=True))


@professionals_bp.get("/me")
@role_required("professional")
def get_my_professional_profile():
    user = get_current_user()
    if not user.professional_profile:
        return jsonify({"error": "Professional profile not found"}), 404
    return jsonify(serial_professional(user, include_sensitive=True))


@professionals_bp.put("/me")
@role_required("professional")
def update_my_professional_settings():
    user = get_current_user()
    pro = user.professional_profile
    if not pro:
        return jsonify({"error": "Professional profile not found"}), 404
    data = request.get_json() or {}
    if "is_online" in data:
        pro.is_online = bool(data["is_online"])
    if "working_hours" in data and isinstance(data["working_hours"], dict):
        pro.working_hours = data["working_hours"]
    if "leave_dates" in data and isinstance(data["leave_dates"], list):
        pro.leave_dates = data["leave_dates"]
    if "service_radius_km" in data:
        pro.service_radius_km = float(data["service_radius_km"])
    if "hourly_rate" in data:
        pro.hourly_rate = float(data["hourly_rate"])
    if "bio" in data:
        pro.bio = data["bio"]
    if "lat" in data and "lng" in data:
        pro.current_lat = float(data["lat"])
        pro.current_lng = float(data["lng"])
    db.session.commit()
    return jsonify(serial_professional(user, include_sensitive=True))


@professionals_bp.get("/me/earnings")
@role_required("professional")
def my_earnings():
    user = get_current_user()
    rows = (
        ProfessionalEarning.query
        .filter_by(professional_id=user.id)
        .order_by(ProfessionalEarning.created_at.desc())
        .all()
    )
    total_gross = sum(float(r.gross_amount) for r in rows)
    total_commission = sum(float(r.platform_fee) for r in rows)
    total_net = sum(float(r.net_amount) for r in rows)
    pending_settlement = sum(float(r.net_amount) for r in rows if r.payout_status == "PENDING")
    settled_amount = sum(float(r.net_amount) for r in rows if r.payout_status == "SETTLED")

    return jsonify({
        "summary": {
            "total_gross": round(total_gross, 2),
            "total_commission": round(total_commission, 2),
            "total_net_earnings": round(total_net, 2),
            "pending_settlement": round(pending_settlement, 2),
            "settled_amount": round(settled_amount, 2),
            "completed_jobs": user.professional_profile.completed_jobs if user.professional_profile else 0,
            "avg_rating": float(user.professional_profile.avg_rating) if user.professional_profile else 0.0,
        },
        "transactions": [
            {
                "id": r.id,
                "booking_id": r.booking_id,
                "gross_amount": float(r.gross_amount),
                "platform_fee": float(r.platform_fee),
                "net_amount": float(r.net_amount),
                "payout_status": r.payout_status,
                "payout_reference": r.payout_reference,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    })
