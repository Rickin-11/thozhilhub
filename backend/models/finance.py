from extensions import db
from models.user import utcnow


class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    currency = db.Column(db.String(10), nullable=False, default="INR")
    provider = db.Column(db.String(30), nullable=False, default="test_mode")
    razorpay_order_id = db.Column(db.String(100), index=True)
    razorpay_payment_id = db.Column(db.String(100), index=True)
    razorpay_signature = db.Column(db.String(255))
    status = db.Column(db.String(20), nullable=False, default="CREATED", index=True)
    invoice_number = db.Column(db.String(50), unique=True)
    refund_id = db.Column(db.String(100))
    refund_reason = db.Column(db.String(255))
    paid_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class Commission(db.Model):
    __tablename__ = "commissions"

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), unique=True, nullable=False)
    payment_id = db.Column(db.Integer, db.ForeignKey("payments.id"), nullable=True)
    gross_amount = db.Column(db.Numeric(10, 2), nullable=False)
    commission_percent = db.Column(db.Numeric(5, 2), nullable=False)
    platform_fee = db.Column(db.Numeric(10, 2), nullable=False)
    net_professional_amount = db.Column(db.Numeric(10, 2), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class ProfessionalEarning(db.Model):
    __tablename__ = "professional_earnings"

    id = db.Column(db.Integer, primary_key=True)
    professional_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), unique=True, nullable=False)
    commission_id = db.Column(db.Integer, db.ForeignKey("commissions.id"), nullable=False)
    gross_amount = db.Column(db.Numeric(10, 2), nullable=False)
    platform_fee = db.Column(db.Numeric(10, 2), nullable=False)
    net_amount = db.Column(db.Numeric(10, 2), nullable=False)
    payout_status = db.Column(db.String(20), nullable=False, default="PENDING", index=True)
    settled_at = db.Column(db.DateTime)
    payout_reference = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class Coupon(db.Model):
    __tablename__ = "coupons"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    title = db.Column(db.String(120), nullable=False)
    discount_type = db.Column(db.String(20), nullable=False, default="PERCENT")
    discount_value = db.Column(db.Numeric(10, 2), nullable=False)
    max_discount = db.Column(db.Numeric(10, 2), nullable=False, default=200.00)
    min_booking_amount = db.Column(db.Numeric(10, 2), nullable=False, default=0.00)
    max_uses = db.Column(db.Integer, nullable=False, default=100)
    used_count = db.Column(db.Integer, nullable=False, default=0)
    active = db.Column(db.Boolean, nullable=False, default=True)
    expires_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class CouponUsage(db.Model):
    __tablename__ = "coupon_usage"

    id = db.Column(db.Integer, primary_key=True)
    coupon_id = db.Column(db.Integer, db.ForeignKey("coupons.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    booking_id = db.Column(db.Integer, db.ForeignKey("bookings.id"), nullable=False)
    discount_applied = db.Column(db.Numeric(10, 2), nullable=False)
    used_at = db.Column(db.DateTime, nullable=False, default=utcnow)
