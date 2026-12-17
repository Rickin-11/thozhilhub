from flask import Blueprint, current_app, jsonify, request, send_from_directory
from flask_jwt_extended import jwt_required

from extensions import db
from middleware.auth import get_current_user, role_required
from models import Address, CustomerProfile, Favorite, Notification, User
from services.geo_service import geocode_address
from utils.serializers import serial_address, serial_notification, serial_professional, serial_user
from utils.uploads import save_uploaded_file

customers_bp = Blueprint("customers", __name__, url_prefix="/api")


@customers_bp.get("/customers/profile")
@role_required("customer", "admin")
def get_customer_profile():
    user = get_current_user()
    if not user.customer_profile:
        db.session.add(CustomerProfile(user_id=user.id, default_city="Coimbatore"))
        db.session.commit()
    return jsonify(serial_user(user))


@customers_bp.put("/customers/profile")
@role_required("customer")
def update_customer_profile():
    user = get_current_user()
    data = request.get_json() or {}
    if "name" in data and (data["name"] or "").strip():
        user.name = data["name"].strip()
    if "preferred_language" in data and data["preferred_language"] in ("en", "ta"):
        user.preferred_language = data["preferred_language"]
    if not user.customer_profile:
        db.session.add(CustomerProfile(user_id=user.id))
        db.session.flush()
    if "default_city" in data and (data["default_city"] or "").strip():
        user.customer_profile.default_city = data["default_city"].strip()
    db.session.commit()
    return jsonify(serial_user(user))


@customers_bp.get("/customers/addresses")
@role_required("customer", "admin")
def list_addresses():
    user = get_current_user()
    rows = Address.query.filter_by(user_id=user.id).order_by(Address.is_default.desc(), Address.created_at.desc()).all()
    return jsonify([serial_address(r) for r in rows])


@customers_bp.post("/customers/addresses")
@role_required("customer")
def create_address():
    user = get_current_user()
    data = request.get_json() or {}
    line1 = (data.get("line1") or "").strip()
    if not line1:
        return jsonify({"error": "Address line1 is required"}), 400
    area = (data.get("area") or "RS Puram").strip()
    city = (data.get("city") or "Coimbatore").strip()
    geo = geocode_address(line1, area=area, city=city)
    is_default = bool(data.get("is_default", False))
    if is_default:
        Address.query.filter_by(user_id=user.id).update({"is_default": False})
    addr = Address(
        user_id=user.id,
        label=(data.get("label") or "Home").strip(),
        line1=line1,
        line2=data.get("line2"),
        landmark=data.get("landmark"),
        area=area,
        city=city,
        state=(data.get("state") or "Tamil Nadu").strip(),
        pincode=(data.get("pincode") or "641002").strip(),
        lat=data.get("lat") or geo["lat"],
        lng=data.get("lng") or geo["lng"],
        is_default=is_default,
    )
    db.session.add(addr)
    db.session.commit()
    return jsonify(serial_address(addr)), 201


@customers_bp.delete("/customers/addresses/<int:address_id>")
@role_required("customer")
def delete_address(address_id):
    user = get_current_user()
    addr = Address.query.filter_by(id=address_id, user_id=user.id).first()
    if not addr:
        return jsonify({"error": "Address not found"}), 404
    db.session.delete(addr)
    db.session.commit()
    return jsonify({"message": "Address removed"})


@customers_bp.get("/customers/favorites")
@role_required("customer")
def list_favorites():
    user = get_current_user()
    favs = Favorite.query.filter_by(customer_id=user.id).all()
    pros = []
    for f in favs:
        pro_user = db.session.get(User, f.professional_id)
        if pro_user and pro_user.professional_profile:
            pros.append(serial_professional(pro_user))
    return jsonify(pros)


@customers_bp.post("/customers/favorites")
@role_required("customer")
def add_favorite():
    user = get_current_user()
    data = request.get_json() or {}
    pro_id = data.get("professional_id")
    pro = db.session.get(User, int(pro_id)) if pro_id else None
    if not pro or pro.role != "professional":
        return jsonify({"error": "Professional not found"}), 404
    if not Favorite.query.filter_by(customer_id=user.id, professional_id=pro.id).first():
        db.session.add(Favorite(customer_id=user.id, professional_id=pro.id))
        db.session.commit()
    return jsonify({"message": "Added to favorites"}), 201


@customers_bp.delete("/customers/favorites/<int:pro_id>")
@role_required("customer")
def remove_favorite(pro_id):
    user = get_current_user()
    fav = Favorite.query.filter_by(customer_id=user.id, professional_id=pro_id).first()
    if fav:
        db.session.delete(fav)
        db.session.commit()
    return jsonify({"message": "Removed from favorites"})


@customers_bp.get("/notifications")
@jwt_required()
def list_notifications():
    user = get_current_user()
    rows = (
        Notification.query
        .filter_by(user_id=user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    unread = Notification.query.filter_by(user_id=user.id, is_read=False).count()
    return jsonify({"unread_count": unread, "items": [serial_notification(r) for r in rows]})


@customers_bp.patch("/notifications/<int:notif_id>/read")
@jwt_required()
def mark_notification_read(notif_id):
    user = get_current_user()
    n = Notification.query.filter_by(id=notif_id, user_id=user.id).first()
    if not n:
        return jsonify({"error": "Notification not found"}), 404
    n.is_read = True
    db.session.commit()
    return jsonify(serial_notification(n))


@customers_bp.post("/notifications/read-all")
@jwt_required()
def mark_all_notifications_read():
    user = get_current_user()
    Notification.query.filter_by(user_id=user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": "All notifications marked as read"})


@customers_bp.post("/uploads")
@jwt_required()
def upload_file():
    if "file" not in request.files:
        return jsonify({"error": "No file field provided"}), 400
    subfolder = request.form.get("subfolder", "general")
    if subfolder not in ("general", "bookings", "documents", "portfolio", "avatars"):
        subfolder = "general"
    try:
        url = save_uploaded_file(request.files["file"], subfolder=subfolder)
        return jsonify({"file_url": url}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@customers_bp.get("/uploads/<subfolder>/<filename>")
def serve_upload(subfolder, filename):
    upload_dir = f"{current_app.config['UPLOAD_FOLDER']}/{subfolder}"
    return send_from_directory(upload_dir, filename)
