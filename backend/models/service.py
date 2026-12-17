from extensions import db
from models.user import utcnow


class ServiceCategory(db.Model):
    __tablename__ = "service_categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    name_ta = db.Column(db.String(150))
    slug = db.Column(db.String(120), unique=True, nullable=False, index=True)
    icon = db.Column(db.String(60), default="Wrench")
    description = db.Column(db.String(255))
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    services = db.relationship("Service", backref="category", lazy="dynamic")


class Service(db.Model):
    __tablename__ = "services"

    id = db.Column(db.Integer, primary_key=True)
    category_id = db.Column(db.Integer, db.ForeignKey("service_categories.id"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    name_ta = db.Column(db.String(150))
    slug = db.Column(db.String(120), unique=True, nullable=False, index=True)
    description = db.Column(db.Text)
    base_price = db.Column(db.Numeric(10, 2), nullable=False, default=299.00)
    estimated_duration_mins = db.Column(db.Integer, nullable=False, default=60)
    active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class ProfessionalService(db.Model):
    __tablename__ = "professional_services"

    id = db.Column(db.Integer, primary_key=True)
    professional_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    service_id = db.Column(db.Integer, db.ForeignKey("services.id"), nullable=False, index=True)
    custom_price = db.Column(db.Numeric(10, 2))
    experience_years = db.Column(db.Integer, nullable=False, default=1)
    active = db.Column(db.Boolean, nullable=False, default=True)

    __table_args__ = (
        db.UniqueConstraint("professional_id", "service_id", name="uq_professional_service"),
    )
