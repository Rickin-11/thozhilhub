from flask_jwt_extended import decode_token
from flask_socketio import emit, join_room

from extensions import db, socketio
from models import Booking, Message, User, utcnow
from routes.bookings import can_access_booking
from services.geo_service import estimate_eta_minutes, haversine_km


def _authenticate_socket(token):
    if not token:
        return None
    try:
        decoded = decode_token(token)
        user_id = int(decoded["sub"])
        user = db.session.get(User, user_id)
        if not user or not user.active:
            return None
        return user
    except Exception:
        return None


@socketio.on("join_user")
def join_user_room(data):
    data = data or {}
    user = _authenticate_socket(data.get("access_token"))
    if not user:
        emit("error", {"message": "Invalid or expired access token"})
        return
    join_room(f"user_{user.id}")
    emit("user_joined", {"user_id": user.id})


@socketio.on("join_booking")
def join_booking_room(data):
    data = data or {}
    user = _authenticate_socket(data.get("access_token"))
    booking_id = data.get("booking_id")
    if not user or not booking_id:
        emit("error", {"message": "Valid token and booking_id are required"})
        return

    booking = db.session.get(Booking, int(booking_id))
    if not booking or not can_access_booking(user, booking):
        emit("error", {"message": "You cannot access this booking"})
        return

    join_room(f"booking_{booking.id}")
    emit("joined", {"booking_id": booking.id, "message": "Joined booking room"})


@socketio.on("location_update")
def handle_location_update(data):
    data = data or {}
    user = _authenticate_socket(data.get("access_token"))
    booking_id = data.get("booking_id")
    lat, lng = data.get("lat"), data.get("lng")
    if not user or user.role != "professional" or not booking_id or lat is None or lng is None:
        emit("error", {"message": "Unauthorized or invalid location payload"})
        return

    booking = db.session.get(Booking, int(booking_id))
    if not booking or booking.professional_id != user.id:
        emit("error", {"message": "Forbidden"})
        return

    pro = user.professional_profile
    if pro:
        pro.current_lat = float(lat)
        pro.current_lng = float(lng)
    dist = haversine_km(lat, lng, booking.lat, booking.lng)
    eta = estimate_eta_minutes(dist)
    booking.eta_minutes = eta
    db.session.commit()

    emit(
        "location_updated",
        {"booking_id": booking.id, "lat": float(lat), "lng": float(lng), "distance_km": dist, "eta_minutes": eta},
        room=f"booking_{booking.id}",
    )


@socketio.on("mark_messages_read")
def handle_mark_messages_read(data):
    data = data or {}
    user = _authenticate_socket(data.get("access_token"))
    booking_id = data.get("booking_id")
    if not user or not booking_id:
        return
    booking = db.session.get(Booking, int(booking_id))
    if not booking or not can_access_booking(user, booking):
        return
    Message.query.filter(
        Message.booking_id == booking.id,
        Message.sender_id != user.id,
        Message.is_read.is_(False),
    ).update({"is_read": True, "read_at": utcnow()})
    db.session.commit()
    emit("messages_read", {"booking_id": booking.id, "reader_id": user.id}, room=f"booking_{booking.id}")
