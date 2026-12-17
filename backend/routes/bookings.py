import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy import update

from extensions import db, socketio
from middleware.auth import get_current_user, record_audit_log, role_required
from models import (
    Booking,
    BookingImage,
    Conversation,
    Coupon,
    CouponUsage,
    Dispute,
    Message,
    ProfessionalProfile,
    Quotation,
    Review,
    Service,
    User,
    utcnow,
)
from services.geo_service import estimate_eta_minutes, geocode_address, haversine_km
from services.notification_service import push_notification
from utils.serializers import serial_booking, serial_quotation

bookings_bp = Blueprint("bookings", __name__, url_prefix="/api")

ALLOWED_STATUSES = {
    "REQUESTED",
    "SEARCHING",
    "ACCEPTED",
    "ON_THE_WAY",
    "ARRIVED",
    "IN_PROGRESS",
    "COMPLETED",
    "PAID",
    "REJECTED",
    "EXPIRED",
    "CANCELLED",
    "DISPUTED",
    "REFUNDED",
}


def can_access_booking(user, booking):
    if not user or not booking:
        return False
    if user.role == "admin":
        return True
    if user.id == booking.customer_id:
        return True
    if user.id == booking.professional_id:
        return True
    return False


@bookings_bp.post("/bookings")
@role_required("customer")
def create_booking():
    user = get_current_user()
    data = request.get_json() or {}

    service_id = data.get("service_id")
    service_obj = db.session.get(Service, int(service_id)) if service_id else None
    service_name = (data.get("service") or (service_obj.name if service_obj else "")).strip()
    if not service_name:
        return jsonify({"error": "Service is required"}), 400
    if not service_obj:
        service_obj = Service.query.filter(Service.name.ilike(service_name)).first()

    address_text = (data.get("address") or data.get("address_text") or "").strip()
    if not address_text:
        return jsonify({"error": "Service address is required"}), 400

    booking_type = (data.get("booking_type") or "INSTANT").upper()
    if booking_type not in ("INSTANT", "SCHEDULED", "QUOTATION"):
        return jsonify({"error": "Invalid booking_type"}), 400

    urgency = (data.get("urgency") or "NORMAL").upper()
    if urgency not in ("NORMAL", "URGENT", "EMERGENCY"):
        urgency = "NORMAL"

    scheduled_at = None
    if data.get("scheduled_at"):
        try:
            dt = datetime.fromisoformat(str(data["scheduled_at"]).replace("Z", "+00:00"))
            if dt.tzinfo is not None:
                dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
            scheduled_at = dt
        except (ValueError, TypeError):
            return jsonify({"error": "Invalid scheduled_at format"}), 400

    area = (data.get("area") or "RS Puram").strip()
    city = (data.get("city") or "Coimbatore").strip()
    geo = geocode_address(address_text, area=area, city=city)
    lat = data.get("lat") or geo["lat"]
    lng = data.get("lng") or geo["lng"]

    base_amount = float(data.get("estimated_amount") or (service_obj.base_price if service_obj else 399.0))
    discount_amount = 0.0
    coupon_code = (data.get("coupon_code") or "").strip().upper() or None
    applied_coupon = None
    if coupon_code:
        coupon = Coupon.query.filter_by(code=coupon_code, active=True).first()
        if coupon and (not coupon.expires_at or coupon.expires_at >= utcnow()) and coupon.used_count < coupon.max_uses:
            if base_amount >= float(coupon.min_booking_amount or 0):
                if coupon.discount_type == "PERCENT":
                    discount_amount = min(base_amount * float(coupon.discount_value) / 100.0, float(coupon.max_discount or base_amount))
                else:
                    discount_amount = min(float(coupon.discount_value), base_amount)
                applied_coupon = coupon

    preferred_pro_id = data.get("professional_id")
    assigned_pro = None
    if preferred_pro_id:
        candidate = db.session.get(User, int(preferred_pro_id))
        if candidate and candidate.role == "professional" and candidate.professional_profile and candidate.professional_profile.verification_status == "VERIFIED":
            assigned_pro = candidate

    booking = Booking(
        public_id=f"TH-{uuid.uuid4().hex[:10].upper()}",
        customer_id=user.id,
        professional_id=assigned_pro.id if assigned_pro else None,
        service_id=service_obj.id if service_obj else None,
        service_name=service_name,
        booking_type=booking_type,
        description=data.get("description"),
        urgency=urgency,
        address_text=address_text,
        area=area,
        city=city,
        lat=lat,
        lng=lng,
        scheduled_at=scheduled_at,
        status="REQUESTED" if booking_type != "QUOTATION" else "SEARCHING",
        estimated_amount=max(0.0, round(base_amount - discount_amount, 2)),
        discount_amount=round(discount_amount, 2),
        coupon_code=coupon_code if applied_coupon else None,
        special_instructions=data.get("special_instructions"),
    )
    db.session.add(booking)
    db.session.flush()

    if applied_coupon:
        applied_coupon.used_count += 1
        db.session.add(
            CouponUsage(
                coupon_id=applied_coupon.id,
                user_id=user.id,
                booking_id=booking.id,
                discount_applied=round(discount_amount, 2),
            )
        )

    for url in data.get("image_urls") or []:
        if url:
            db.session.add(BookingImage(booking_id=booking.id, uploaded_by=user.id, image_type="ISSUE", file_url=url))

    db.session.add(Conversation(booking_id=booking.id, customer_id=user.id, professional_id=booking.professional_id))
    push_notification(
        user.id,
        "Booking Created",
        f"Your {booking.service_name} booking ({booking.public_id}) has been submitted.",
        category="BOOKING",
        booking_id=booking.id,
    )
    if assigned_pro:
        push_notification(
            assigned_pro.id,
            "New Job Request",
            f"You received a direct {booking.service_name} request in {booking.area}.",
            category="BOOKING",
            booking_id=booking.id,
        )

    record_audit_log(user.id, "BOOKING_CREATED", "booking", booking.id, {"public_id": booking.public_id})
    db.session.commit()

    payload = serial_booking(booking, viewer=user)
    socketio.emit("booking_updated", payload, room=f"booking_{booking.id}")
    return jsonify(payload), 201


@bookings_bp.get("/bookings")
@jwt_required()
def list_bookings():
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found"}), 404

    status_filter = request.args.get("status")
    page = request.args.get("page", default=1, type=int)
    per_page = min(request.args.get("per_page", default=50, type=int), 100)

    if user.role == "admin":
        query = Booking.query
    elif user.role == "professional":
        pro = user.professional_profile
        is_verified = bool(pro and pro.verification_status == "VERIFIED")
        if is_verified:
            query = Booking.query.filter(
                (Booking.professional_id == user.id)
                | ((Booking.professional_id.is_(None)) & (Booking.status.in_(["REQUESTED", "SEARCHING"])))
            )
        else:
            # Unverified professionals only see bookings directly tied to them (none initially)
            query = Booking.query.filter(Booking.professional_id == user.id)
    else:
        query = Booking.query.filter_by(customer_id=user.id)

    if status_filter:
        query = query.filter(Booking.status == status_filter.upper())

    rows = query.order_by(Booking.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
    return jsonify([serial_booking(r, viewer=user) for r in rows])


@bookings_bp.get("/bookings/<int:booking_id>")
@jwt_required()
def get_booking(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking:
        return jsonify({"error": "Booking not found"}), 404
    if not can_access_booking(user, booking):
        if not (
            user.role == "professional"
            and user.professional_profile
            and user.professional_profile.verification_status == "VERIFIED"
            and booking.professional_id is None
            and booking.status in ("REQUESTED", "SEARCHING")
        ):
            return jsonify({"error": "Forbidden"}), 403
    return jsonify(serial_booking(booking, viewer=user))


def _update_booking_status_impl(booking_id):
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found"}), 404

    booking = db.session.get(Booking, booking_id)
    if not booking:
        return jsonify({"error": "Booking not found"}), 404

    data = request.get_json() or {}
    status = (data.get("status") or "").upper()
    if status not in ALLOWED_STATUSES:
        return jsonify({"error": "Invalid booking status"}), 400

    if user.role == "admin":
        booking.status = status
    elif user.role == "customer":
        if user.id != booking.customer_id:
            return jsonify({"error": "Forbidden"}), 403
        if status != "CANCELLED":
            return jsonify({"error": "Customers can only cancel their bookings"}), 403
        if booking.status in ("COMPLETED", "PAID", "REFUNDED"):
            return jsonify({"error": "This booking cannot be cancelled"}), 400
        booking.status = "CANCELLED"
        booking.cancellation_reason = data.get("reason") or "Cancelled by customer"
        booking.cancelled_by = user.id
    elif user.role == "professional":
        pro = user.professional_profile
        if not pro or pro.verification_status != "VERIFIED":
            return jsonify({"error": "Only verified professionals can accept or update jobs"}), 403

        if status not in ("ACCEPTED", "REJECTED", "ON_THE_WAY", "ARRIVED", "IN_PROGRESS", "COMPLETED", "DISPUTED"):
            return jsonify({"error": "Invalid professional status update"}), 403

        if booking.professional_id is None:
            if booking.status not in ("REQUESTED", "SEARCHING") or status not in ("ACCEPTED", "REJECTED"):
                return jsonify({"error": "Booking is not available"}), 409

            if status == "REJECTED":
                return jsonify({"message": "Booking skipped", "booking": serial_booking(booking, viewer=user)})

            # Concurrency-safe atomic claim
            result = db.session.execute(
                update(Booking)
                .where(
                    Booking.id == booking.id,
                    Booking.professional_id.is_(None),
                    Booking.status.in_(["REQUESTED", "SEARCHING"]),
                )
                .values(professional_id=user.id, status="ACCEPTED")
            )
            if result.rowcount != 1:
                db.session.rollback()
                return jsonify({"error": "Booking already claimed by another professional"}), 409

            db.session.commit()
            db.session.refresh(booking)

            # Sync conversation participant + ETA
            conv = Conversation.query.filter_by(booking_id=booking.id).first()
            if conv:
                conv.professional_id = user.id
            dist = haversine_km(pro.current_lat or pro.base_lat, pro.current_lng or pro.base_lng, booking.lat, booking.lng)
            booking.eta_minutes = estimate_eta_minutes(dist)
            push_notification(
                booking.customer_id,
                "Professional Assigned",
                f"{user.name} accepted your booking {booking.public_id}. ETA ~{booking.eta_minutes} mins.",
                category="BOOKING",
                booking_id=booking.id,
            )
            db.session.commit()
            payload = serial_booking(booking, viewer=user)
            socketio.emit("booking_updated", payload, room=f"booking_{booking.id}")
            return jsonify(payload)

        if booking.professional_id != user.id:
            return jsonify({"error": "This booking belongs to another professional"}), 403

        booking.status = status
        if data.get("final_amount") is not None:
            booking.final_amount = float(data["final_amount"])
        if status == "COMPLETED":
            booking.completed_at = utcnow()
            if not booking.final_amount:
                booking.final_amount = booking.estimated_amount or 399.00
            pro.completed_jobs += 1
        elif status == "ON_THE_WAY":
            dist = haversine_km(pro.current_lat or pro.base_lat, pro.current_lng or pro.base_lng, booking.lat, booking.lng)
            booking.eta_minutes = estimate_eta_minutes(dist)

        push_notification(
            booking.customer_id,
            f"Booking {status.replace('_', ' ').title()}",
            f"Booking {booking.public_id} is now {status}.",
            category="BOOKING",
            booking_id=booking.id,
        )
    else:
        return jsonify({"error": "Forbidden"}), 403

    record_audit_log(user.id, "BOOKING_STATUS_UPDATED", "booking", booking.id, {"status": booking.status})
    db.session.commit()

    payload = serial_booking(booking, viewer=user)
    socketio.emit("booking_updated", payload, room=f"booking_{booking.id}")
    return jsonify(payload)


@bookings_bp.patch("/bookings/<int:booking_id>")
@bookings_bp.put("/bookings/<int:booking_id>/status")
@jwt_required()
def update_booking_status(booking_id):
    return _update_booking_status_impl(booking_id)


@bookings_bp.post("/bookings/<int:booking_id>/cancel")
@jwt_required()
def cancel_booking(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking or not can_access_booking(user, booking):
        return jsonify({"error": "Forbidden"}), 403
    if booking.status in ("COMPLETED", "PAID", "REFUNDED"):
        return jsonify({"error": "Completed or paid booking cannot be cancelled"}), 400
    data = request.get_json() or {}
    booking.status = "CANCELLED"
    booking.cancellation_reason = data.get("reason") or f"Cancelled by {user.role}"
    booking.cancelled_by = user.id
    if user.role == "professional" and user.professional_profile:
        user.professional_profile.cancelled_jobs += 1
    db.session.commit()
    payload = serial_booking(booking, viewer=user)
    socketio.emit("booking_updated", payload, room=f"booking_{booking.id}")
    return jsonify(payload)


@bookings_bp.post("/bookings/<int:booking_id>/images")
@jwt_required()
def add_booking_image(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking or not can_access_booking(user, booking):
        return jsonify({"error": "Forbidden"}), 403
    data = request.get_json() or {}
    file_url = (data.get("file_url") or "").strip()
    if not file_url:
        return jsonify({"error": "file_url is required"}), 400
    image_type = (data.get("image_type") or ("COMPLETION" if user.role == "professional" else "ISSUE")).upper()
    img = BookingImage(booking_id=booking.id, uploaded_by=user.id, image_type=image_type, file_url=file_url)
    db.session.add(img)
    db.session.commit()
    return jsonify({"id": img.id, "image_type": img.image_type, "file_url": img.file_url}), 201


@bookings_bp.post("/bookings/<int:booking_id>/location")
@role_required("professional")
def update_booking_live_location(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking or booking.professional_id != user.id:
        return jsonify({"error": "Forbidden"}), 403
    data = request.get_json() or {}
    lat = data.get("lat")
    lng = data.get("lng")
    if lat is None or lng is None:
        return jsonify({"error": "lat and lng are required"}), 400
    pro = user.professional_profile
    pro.current_lat = float(lat)
    pro.current_lng = float(lng)
    dist = haversine_km(lat, lng, booking.lat, booking.lng)
    eta = estimate_eta_minutes(dist)
    booking.eta_minutes = eta
    db.session.commit()
    loc_payload = {
        "booking_id": booking.id,
        "lat": float(lat),
        "lng": float(lng),
        "distance_km": dist,
        "eta_minutes": eta,
    }
    socketio.emit("location_updated", loc_payload, room=f"booking_{booking.id}")
    return jsonify(loc_payload)


# ---------------- QUOTATIONS ---------------- #

@bookings_bp.post("/bookings/<int:booking_id>/quotations")
@role_required("professional")
def submit_quotation(booking_id):
    user = get_current_user()
    pro = user.professional_profile
    if not pro or pro.verification_status != "VERIFIED":
        return jsonify({"error": "Only verified professionals can submit quotations"}), 403

    booking = db.session.get(Booking, booking_id)
    if not booking or booking.status not in ("REQUESTED", "SEARCHING"):
        return jsonify({"error": "Booking is not accepting quotations"}), 400

    data = request.get_json() or {}
    price = data.get("estimated_price")
    desc = (data.get("description") or "").strip()
    if price is None or float(price) <= 0 or not desc:
        return jsonify({"error": "Valid estimated_price and description are required"}), 400

    q = Quotation(
        booking_id=booking.id,
        professional_id=user.id,
        estimated_price=float(price),
        additional_charges=float(data.get("additional_charges") or 0),
        description=desc,
        expected_duration=data.get("expected_duration") or "1-2 hours",
        availability_note=data.get("availability_note") or "Available today",
        status="PENDING",
    )
    db.session.add(q)
    push_notification(
        booking.customer_id,
        "New Quotation Received",
        f"{user.name} quoted ₹{float(price):.2f} for {booking.service_name}.",
        category="QUOTATION",
        booking_id=booking.id,
    )
    db.session.commit()
    return jsonify(serial_quotation(q, user)), 201


@bookings_bp.get("/bookings/<int:booking_id>/quotations")
@jwt_required()
def list_quotations(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking:
        return jsonify({"error": "Booking not found"}), 404
    if user.role == "customer" and booking.customer_id != user.id:
        return jsonify({"error": "Forbidden"}), 403

    query = Quotation.query.filter_by(booking_id=booking.id)
    if user.role == "professional":
        query = query.filter_by(professional_id=user.id)

    rows = query.order_by(Quotation.created_at.desc()).all()
    return jsonify([serial_quotation(r, db.session.get(User, r.professional_id)) for r in rows])


@bookings_bp.post("/quotations/<int:quotation_id>/accept")
@role_required("customer")
def accept_quotation(quotation_id):
    user = get_current_user()
    q = db.session.get(Quotation, quotation_id)
    if not q:
        return jsonify({"error": "Quotation not found"}), 404
    booking = db.session.get(Booking, q.booking_id)
    if not booking or booking.customer_id != user.id:
        return jsonify({"error": "Forbidden"}), 403
    if booking.professional_id is not None or booking.status not in ("REQUESTED", "SEARCHING"):
        return jsonify({"error": "Booking already assigned"}), 409

    # Atomic assignment
    res = db.session.execute(
        update(Booking)
        .where(Booking.id == booking.id, Booking.professional_id.is_(None))
        .values(
            professional_id=q.professional_id,
            status="ACCEPTED",
            estimated_amount=float(q.estimated_price) + float(q.additional_charges or 0),
        )
    )
    if res.rowcount != 1:
        db.session.rollback()
        return jsonify({"error": "Booking already assigned"}), 409

    q.status = "ACCEPTED"
    Quotation.query.filter(Quotation.booking_id == booking.id, Quotation.id != q.id).update({"status": "REJECTED"})
    conv = Conversation.query.filter_by(booking_id=booking.id).first()
    if conv:
        conv.professional_id = q.professional_id
    push_notification(
        q.professional_id,
        "Quotation Accepted",
        f"Your quotation for {booking.public_id} was accepted by the customer.",
        category="QUOTATION",
        booking_id=booking.id,
    )
    db.session.commit()
    db.session.refresh(booking)
    payload = serial_booking(booking, viewer=user)
    socketio.emit("booking_updated", payload, room=f"booking_{booking.id}")
    return jsonify({"message": "Quotation accepted", "booking": payload})


# ---------------- MESSAGES ---------------- #

@bookings_bp.get("/bookings/<int:booking_id>/messages")
@jwt_required()
def get_messages(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking or not can_access_booking(user, booking):
        return jsonify({"error": "Forbidden"}), 403

    Message.query.filter(
        Message.booking_id == booking_id,
        Message.sender_id != user.id,
        Message.is_read.is_(False),
    ).update({"is_read": True, "read_at": utcnow()})
    db.session.commit()

    rows = Message.query.filter_by(booking_id=booking_id).order_by(Message.created_at).all()
    return jsonify([
        {
            "id": r.id,
            "booking_id": r.booking_id,
            "sender_id": r.sender_id,
            "sender_name": (db.session.get(User, r.sender_id).name if db.session.get(User, r.sender_id) else "User"),
            "body": r.body,
            "attachment_url": r.attachment_url,
            "is_read": r.is_read,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ])


@bookings_bp.post("/bookings/<int:booking_id>/messages")
@jwt_required()
def send_message(booking_id):
    user = get_current_user()
    booking = db.session.get(Booking, booking_id)
    if not booking or not can_access_booking(user, booking):
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json() or {}
    body = (data.get("body") or "").strip()
    if not body:
        return jsonify({"error": "Message body is required"}), 400

    conv = Conversation.query.filter_by(booking_id=booking.id).first()
    if not conv:
        conv = Conversation(booking_id=booking.id, customer_id=booking.customer_id, professional_id=booking.professional_id)
        db.session.add(conv)
        db.session.flush()

    msg = Message(
        conversation_id=conv.id,
        booking_id=booking.id,
        sender_id=user.id,
        body=body,
        attachment_url=data.get("attachment_url"),
    )
    db.session.add(msg)
    db.session.commit()

    payload = {
        "id": msg.id,
        "booking_id": booking.id,
        "sender_id": user.id,
        "sender_name": user.name,
        "body": msg.body,
        "attachment_url": msg.attachment_url,
        "is_read": msg.is_read,
        "created_at": msg.created_at.isoformat(),
    }
    socketio.emit("new_message", payload, room=f"booking_{booking.id}")
    return jsonify(payload), 201


# ---------------- REVIEWS & DISPUTES ---------------- #

@bookings_bp.post("/reviews")
@role_required("customer")
def create_review():
    user = get_current_user()
    data = request.get_json() or {}
    booking_id = data.get("booking_id")
    rating = data.get("rating")
    booking = db.session.get(Booking, int(booking_id)) if booking_id else None
    if not booking or booking.customer_id != user.id:
        return jsonify({"error": "Booking not found"}), 404
    if booking.status not in ("COMPLETED", "PAID"):
        return jsonify({"error": "You can only review completed or paid bookings"}), 400
    if not booking.professional_id:
        return jsonify({"error": "No professional assigned to this booking"}), 400
    if rating is None or not (1 <= int(rating) <= 5):
        return jsonify({"error": "Rating must be between 1 and 5"}), 400
    if Review.query.filter_by(booking_id=booking.id).first():
        return jsonify({"error": "Review already submitted for this booking"}), 409

    review = Review(
        booking_id=booking.id,
        customer_id=user.id,
        professional_id=booking.professional_id,
        rating=int(rating),
        comment=(data.get("comment") or "").strip(),
    )
    db.session.add(review)
    db.session.flush()

    pro = ProfessionalProfile.query.filter_by(user_id=booking.professional_id).first()
    if pro:
        all_reviews = Review.query.filter_by(professional_id=booking.professional_id).all()
        pro.total_reviews = len(all_reviews)
        pro.avg_rating = round(sum(r.rating for r in all_reviews) / len(all_reviews), 2)

    db.session.commit()
    return jsonify({"id": review.id, "rating": review.rating, "comment": review.comment}), 201


@bookings_bp.post("/disputes")
@jwt_required()
def create_dispute():
    user = get_current_user()
    data = request.get_json() or {}
    booking_id = data.get("booking_id")
    reason = (data.get("reason") or "").strip()
    desc = (data.get("description") or "").strip()
    booking = db.session.get(Booking, int(booking_id)) if booking_id else None
    if not booking or not can_access_booking(user, booking):
        return jsonify({"error": "Forbidden"}), 403
    if not reason or not desc:
        return jsonify({"error": "Reason and description are required"}), 400

    dispute = Dispute(booking_id=booking.id, raised_by=user.id, reason=reason, description=desc)
    booking.status = "DISPUTED"
    db.session.add(dispute)
    record_audit_log(user.id, "DISPUTE_CREATED", "booking", booking.id, {"reason": reason})
    db.session.commit()
    return jsonify({"id": dispute.id, "status": dispute.status, "reason": dispute.reason}), 201


@bookings_bp.get("/disputes")
@jwt_required()
def list_my_disputes():
    user = get_current_user()
    query = Dispute.query if user.role == "admin" else Dispute.query.filter_by(raised_by=user.id)
    rows = query.order_by(Dispute.created_at.desc()).all()
    return jsonify([
        {
            "id": d.id,
            "booking_id": d.booking_id,
            "reason": d.reason,
            "description": d.description,
            "status": d.status,
            "resolution_notes": d.resolution_notes,
            "created_at": d.created_at.isoformat(),
        }
        for d in rows
    ])
