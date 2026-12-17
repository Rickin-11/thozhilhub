from datetime import datetime, timezone

from extensions import db


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(20), unique=True, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="customer", index=True)
    active = db.Column(db.Boolean, nullable=False, default=True)
    is_email_verified = db.Column(db.Boolean, nullable=False, default=False)
    is_phone_verified = db.Column(db.Boolean, nullable=False, default=False)
    preferred_language = db.Column(db.String(10), nullable=False, default="en")
    avatar_url = db.Column(db.String(255))
    referral_code = db.Column(db.String(20), unique=True, index=True)
    referred_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    customer_profile = db.relationship("CustomerProfile", backref="user", uselist=False, cascade="all, delete-orphan")
    professional_profile = db.relationship(
        "ProfessionalProfile",
        backref="user",
        uselist=False,
        foreign_keys="ProfessionalProfile.user_id",
        cascade="all, delete-orphan",
    )
    addresses = db.relationship("Address", backref="user", lazy="dynamic", cascade="all, delete-orphan")


class CustomerProfile(db.Model):
    __tablename__ = "customer_profiles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    default_city = db.Column(db.String(100), nullable=False, default="Coimbatore")
    default_address_id = db.Column(db.Integer, nullable=True)
    loyalty_points = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)


class ProfessionalProfile(db.Model):
    __tablename__ = "professional_profiles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False, index=True)
    verification_status = db.Column(db.String(20), nullable=False, default="PENDING", index=True)
    bio = db.Column(db.Text)
    years_experience = db.Column(db.Integer, nullable=False, default=0)
    skills = db.Column(db.JSON, nullable=False, default=list)
    service_areas = db.Column(db.JSON, nullable=False, default=list)
    city = db.Column(db.String(100), nullable=False, default="Coimbatore", index=True)
    service_radius_km = db.Column(db.Numeric(6, 2), nullable=False, default=12.00)
    base_lat = db.Column(db.Numeric(10, 7))
    base_lng = db.Column(db.Numeric(10, 7))
    current_lat = db.Column(db.Numeric(10, 7))
    current_lng = db.Column(db.Numeric(10, 7))
    is_online = db.Column(db.Boolean, nullable=False, default=False, index=True)
    working_hours = db.Column(db.JSON, nullable=False, default=dict)
    leave_dates = db.Column(db.JSON, nullable=False, default=list)
    hourly_rate = db.Column(db.Numeric(10, 2), nullable=False, default=350.00)
    avg_rating = db.Column(db.Numeric(3, 2), nullable=False, default=0.00)
    total_reviews = db.Column(db.Integer, nullable=False, default=0)
    completed_jobs = db.Column(db.Integer, nullable=False, default=0)
    cancelled_jobs = db.Column(db.Integer, nullable=False, default=0)
    id_document_url = db.Column(db.String(255))
    certificate_url = db.Column(db.String(255))
    portfolio_urls = db.Column(db.JSON, nullable=False, default=list)
    bank_account_name = db.Column(db.String(120))
    bank_account_last4 = db.Column(db.String(4))
    bank_ifsc = db.Column(db.String(20))
    upi_id = db.Column(db.String(100))
    rejection_reason = db.Column(db.String(255))
    verified_at = db.Column(db.DateTime)
    verified_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)


class Address(db.Model):
    __tablename__ = "addresses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    label = db.Column(db.String(50), nullable=False, default="Home")
    line1 = db.Column(db.String(255), nullable=False)
    line2 = db.Column(db.String(255))
    landmark = db.Column(db.String(150))
    area = db.Column(db.String(100), nullable=False, default="RS Puram")
    city = db.Column(db.String(100), nullable=False, default="Coimbatore")
    state = db.Column(db.String(100), nullable=False, default="Tamil Nadu")
    pincode = db.Column(db.String(12), nullable=False, default="641002")
    lat = db.Column(db.Numeric(10, 7))
    lng = db.Column(db.Numeric(10, 7))
    is_default = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
