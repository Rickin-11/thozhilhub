from extensions import db
from models.user import utcnow


class Booking(db.Model):
    __tablename__ = "bookings"

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(db.String(40), unique=True, nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    professional_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    service_id = db.Column(db.Integer, db.ForeignKey("services.id"), nullable=True, index=True)
    service_name = db.Column(db.String(120), nullable=False)
    booking_type = db.Column(db.String(20), nullable=False, default="INSTANT", index=True)
    description = db.Column(db.Text)
    urgency = db.Column(db.String(20), nullable=False, default="NORMAL")
    address_text = db.Column(db.String(255), nullable=False)
    area = db.Column(db.String(100), default="RS Puram")
    city = db.Column(db.String(100), nullable=False, default="Coimbatore")
    lat = db.Column(db.Numeric(10, 7))
    lng = db.Column(db.Numeric(10, 7))
    scheduled_at = db.Column(db.DateTime)
    status = db.Column(db.String(30), nullable=False, default="REQUESTED", index=True)
    estimated_amount = db.Column(db.Numeric(10, 2), nullable=False, default=0.00)
    final_amount = db.Column(db.Numeric(10, 2))
    discount_amount = db.Column(db.Numeric(10, 2), nullable=False, default=0.00)
    coupon_code = db.Column(db.String(40))
    special_instructions = db.Column(db.Text)
    eta_minutes = db.Column(db.Integer)
    cancellation_reason = db.Column(db.String(255))
    cancelled_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    completed_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    images = db.relationship("BookingImage", backref="booking", lazy="dynamic", cascade="all, delete-orphan")
    quotations = db.relationship("Quotation", backref="booking", lazy="dynamic", cascade="all, delete-orphan")


class BookingImage(db.Model):
    __tablename__ = "booking_images"

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), nullable=False, index=True)
    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    image_type = db.Column(db.String(20), nullable=False, default="ISSUE")
    file_url = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class Quotation(db.Model):
    __tablename__ = "quotations"

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), nullable=False, index=True)
    professional_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    estimated_price = db.Column(db.Numeric(10, 2), nullable=False)
    additional_charges = db.Column(db.Numeric(10, 2), nullable=False, default=0.00)
    description = db.Column(db.Text, nullable=False)
    expected_duration = db.Column(db.String(60))
    availability_note = db.Column(db.String(120))
    status = db.Column(db.String(20), nullable=False, default="PENDING", index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)
