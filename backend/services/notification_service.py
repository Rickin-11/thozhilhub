from extensions import db, socketio
from models import Notification
from utils.serializers import serial_notification


def push_notification(user_id, title, message, category="BOOKING", booking_id=None, link=None, channel="IN_APP"):
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        category=category,
        booking_id=booking_id,
        link=link,
        channel=channel,
    )
    db.session.add(notif)
    db.session.flush()
    socketio.emit("notification", serial_notification(notif), room=f"user_{user_id}")
    return notif
