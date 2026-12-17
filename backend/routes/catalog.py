import re
from flask import Blueprint, jsonify, request

from extensions import db
from middleware.auth import get_current_user, record_audit_log, role_required
from models import AdminSetting, Coupon, Service, ServiceCategory, utcnow
from services.geo_service import geocode_address
from utils.serializers import serial_category, serial_service

catalog_bp = Blueprint("catalog", __name__, url_prefix="/api")


def _slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


@catalog_bp.get("/categories")
def list_categories():
    include_inactive = request.args.get("include_inactive") == "true"
    query = ServiceCategory.query
    if not include_inactive:
        query = query.filter_by(active=True)
    cats = query.order_by(ServiceCategory.sort_order, ServiceCategory.name).all()
    return jsonify([serial_category(c) for c in cats])


@catalog_bp.post("/categories")
@role_required("admin")
def create_category():
    user = get_current_user()
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Category name is required"}), 400
    slug = data.get("slug") or _slugify(name)
    if ServiceCategory.query.filter((ServiceCategory.name == name) | (ServiceCategory.slug == slug)).first():
        return jsonify({"error": "Category already exists"}), 409
    cat = ServiceCategory(
        name=name,
        name_ta=(data.get("name_ta") or "").strip() or None,
        slug=slug,
        icon=data.get("icon", "Wrench"),
        description=data.get("description"),
        sort_order=int(data.get("sort_order") or 0),
        active=bool(data.get("active", True)),
    )
    db.session.add(cat)
    record_audit_log(user.id, "CATEGORY_CREATED", "service_category", None, {"name": name})
    db.session.commit()
    return jsonify(serial_category(cat)), 201


@catalog_bp.put("/categories/<int:category_id>")
@role_required("admin")
def update_category(category_id):
    user = get_current_user()
    cat = db.session.get(ServiceCategory, category_id)
    if not cat:
        return jsonify({"error": "Category not found"}), 404
    data = request.get_json() or {}
    for field in ("name", "name_ta", "icon", "description"):
        if field in data:
            setattr(cat, field, data[field])
    if "active" in data:
        cat.active = bool(data["active"])
    if "sort_order" in data:
        cat.sort_order = int(data["sort_order"])
    record_audit_log(user.id, "CATEGORY_UPDATED", "service_category", cat.id, {"active": cat.active})
    db.session.commit()
    return jsonify(serial_category(cat))


@catalog_bp.get("/services")
def list_services():
    category_id = request.args.get("category_id")
    include_inactive = request.args.get("include_inactive") == "true"
    query = Service.query.join(ServiceCategory, ServiceCategory.id == Service.category_id)
    if not include_inactive:
        query = query.filter(Service.active.is_(True), ServiceCategory.active.is_(True))
    if category_id:
        query = query.filter(Service.category_id == int(category_id))
    rows = query.order_by(Service.name).all()
    return jsonify([serial_service(r) for r in rows])


@catalog_bp.post("/services")
@role_required("admin")
def create_service():
    user = get_current_user()
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    category_id = data.get("category_id")
    if not name or not category_id:
        return jsonify({"error": "Service name and category_id are required"}), 400
    slug = data.get("slug") or _slugify(name)
    svc = Service(
        category_id=int(category_id),
        name=name,
        name_ta=(data.get("name_ta") or "").strip() or None,
        slug=slug,
        description=data.get("description"),
        base_price=float(data.get("base_price") or 299.0),
        estimated_duration_mins=int(data.get("estimated_duration_mins") or 60),
        active=bool(data.get("active", True)),
    )
    db.session.add(svc)
    record_audit_log(user.id, "SERVICE_CREATED", "service", None, {"name": name})
    db.session.commit()
    return jsonify(serial_service(svc)), 201


@catalog_bp.put("/services/<int:service_id>")
@role_required("admin")
def update_service(service_id):
    svc = db.session.get(Service, service_id)
    if not svc:
        return jsonify({"error": "Service not found"}), 404
    data = request.get_json() or {}
    for field in ("name", "name_ta", "description"):
        if field in data:
            setattr(svc, field, data[field])
    if "base_price" in data:
        svc.base_price = float(data["base_price"])
    if "active" in data:
        svc.active = bool(data["active"])
    db.session.commit()
    return jsonify(serial_service(svc))


@catalog_bp.get("/services/search")
def search_services():
    q = (request.args.get("q") or "").strip()
    category_id = request.args.get("category_id")
    max_price = request.args.get("max_price")
    query = Service.query.join(ServiceCategory).filter(Service.active.is_(True), ServiceCategory.active.is_(True))
    if q:
        query = query.filter(
            Service.name.ilike(f"%{q}%")
            | Service.description.ilike(f"%{q}%")
            | ServiceCategory.name.ilike(f"%{q}%")
        )
    if category_id:
        query = query.filter(Service.category_id == int(category_id))
    if max_price:
        query = query.filter(Service.base_price <= float(max_price))
    rows = query.order_by(Service.name).all()
    return jsonify([serial_service(r) for r in rows])


@catalog_bp.post("/geo/geocode")
def geocode():
    data = request.get_json() or {}
    res = geocode_address(
        data.get("address", ""),
        area=data.get("area"),
        city=data.get("city", "Coimbatore"),
    )
    return jsonify(res)


@catalog_bp.post("/coupons/validate")
def validate_coupon():
    data = request.get_json() or {}
    code = (data.get("code") or "").strip().upper()
    amount = float(data.get("amount") or 0)
    coupon = Coupon.query.filter_by(code=code, active=True).first()
    if not coupon:
        return jsonify({"error": "Invalid coupon code"}), 404
    if coupon.expires_at and coupon.expires_at < utcnow():
        return jsonify({"error": "Coupon expired"}), 400
    if coupon.used_count >= coupon.max_uses:
        return jsonify({"error": "Coupon usage limit reached"}), 400
    if amount < float(coupon.min_booking_amount or 0):
        return jsonify({"error": f"Minimum booking amount ₹{coupon.min_booking_amount} required"}), 400

    if coupon.discount_type == "PERCENT":
        discount = min(amount * float(coupon.discount_value) / 100.0, float(coupon.max_discount or amount))
    else:
        discount = min(float(coupon.discount_value), amount)

    return jsonify({
        "valid": True,
        "code": coupon.code,
        "title": coupon.title,
        "discount_amount": round(discount, 2),
        "final_amount": round(max(0.0, amount - discount), 2),
    })


@catalog_bp.get("/banners")
def public_banner():
    banner = AdminSetting.query.filter_by(key="promo_banner").first()
    return jsonify({"promo_banner": banner.value if banner else ""})
