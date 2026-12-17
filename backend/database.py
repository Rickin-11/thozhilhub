import os
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt

from extensions import db
from models import (
    Address,
    AdminSetting,
    Coupon,
    CustomerProfile,
    ProfessionalProfile,
    ProfessionalService,
    Service,
    ServiceCategory,
    User,
)


def hash_password(raw_password: str) -> str:
    return bcrypt.hashpw(raw_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(raw_password: str, stored_hash: str) -> bool:
    if not stored_hash:
        return False
    if stored_hash.startswith("$2"):
        return bcrypt.checkpw(raw_password.encode("utf-8"), stored_hash.encode("utf-8"))
    # Backward-compatible check for legacy Werkzeug hashes
    from werkzeug.security import check_password_hash
    return check_password_hash(stored_hash, raw_password)


def seed_database():
    """Seed initial Coimbatore service categories, services, settings, coupons, and dev users."""
    categories_data = [
        ("Home Services", "வீட்டு சேவைகள்", "home-services", "Home", "Trusted experts for plumbing, electrical, AC, cleaning & repairs.", 1),
        ("Automotive", "வாகன சேவைகள்", "automotive", "Car", "On-site bike & car mechanics, washing, and roadside support.", 2),
        ("Personal Services", "தனிப்பட்ட சேவைகள்", "personal-services", "Sparkles", "At-home beauty, salon, fitness, and personal care specialists.", 3),
        ("Education", "கல்வி சேவைகள்", "education", "GraduationCap", "Home tutors, music teachers, computer & language trainers.", 4),
        ("Other Services", "பிற சேவைகள்", "other-services", "BriefcaseBusiness", "Packers & movers, gardening, photography, and interior services.", 5),
    ]

    cat_map = {}
    for name, name_ta, slug, icon, desc, order in categories_data:
        cat = ServiceCategory.query.filter_by(slug=slug).first()
        if not cat:
            cat = ServiceCategory(
                name=name,
                name_ta=name_ta,
                slug=slug,
                icon=icon,
                description=desc,
                sort_order=order,
                active=True,
            )
            db.session.add(cat)
            db.session.flush()
        cat_map[slug] = cat

    services_data = [
        ("home-services", "Plumbing", "குழாய் பழுது", "plumbing", "Tap, pipe leak repair, bathroom fittings & motor installation.", 349.00, 60),
        ("home-services", "Electrical Work", "மின்சார வேலை", "electrical-work", "Wiring, fan/light installation, MCB & inverter repair.", 299.00, 60),
        ("home-services", "Carpentry", "தச்சு வேலை", "carpentry", "Door hinges, furniture assembly, modular repair & woodwork.", 399.00, 90),
        ("home-services", "Painting", "வண்ணம் பூசுதல்", "painting", "Interior/exterior wall painting, waterproofing & touch-ups.", 999.00, 240),
        ("home-services", "AC Repair", "ஏசி பழுது", "ac-repair", "Split/window AC servicing, gas refilling & cooling diagnostics.", 499.00, 75),
        ("home-services", "Appliance Repair", "வீட்டு உபயோக பழுது", "appliance-repair", "Washing machine, fridge, microwave & RO purifier service.", 399.00, 60),
        ("home-services", "Cleaning", "வீடு சுத்தம்", "cleaning", "Deep home cleaning, kitchen degreasing & bathroom sanitization.", 799.00, 150),
        ("home-services", "Pest Control", "பூச்சி கட்டுப்பாடு", "pest-control", "Safe cockroach, termite, ant & mosquito treatment.", 899.00, 90),
        ("automotive", "Bike Repair", "இருசக்கர வாகன பழுது", "bike-repair", "Doorstep two-wheeler servicing, chain, clutch & brake tuning.", 349.00, 60),
        ("automotive", "Car Repair", "கார் பழுது", "car-repair", "Battery jumpstart, AC check, diagnostics & minor car repair.", 699.00, 90),
        ("automotive", "Vehicle Washing", "வாகன கழுவுதல்", "vehicle-washing", "Eco-foam car & bike wash at your home parking.", 299.00, 45),
        ("automotive", "Roadside Assistance", "சாலையோர உதவி", "roadside-assistance", "24x7 Coimbatore towing, puncture & breakdown recovery.", 599.00, 45),
        ("personal-services", "Beauty Services", "அழகு சேவைகள்", "beauty-services", "Facial, threading, waxing & bridal grooming at home.", 599.00, 90),
        ("personal-services", "Salon Services", "சலூன் சேவைகள்", "salon-services", "Men & kids haircut, beard styling & head massage at home.", 249.00, 45),
        ("personal-services", "Fitness Trainers", "உடற்பயிற்சி பயிற்சியாளர்", "fitness-trainers", "Certified personal yoga & strength coaching sessions.", 499.00, 60),
        ("education", "Home Tutors", "வீட்டு ஆசிரியர்கள்", "home-tutors", "1-on-1 school maths, science & board exam coaching.", 450.00, 60),
        ("education", "Music Teachers", "இசை ஆசிரியர்கள்", "music-teachers", "Carnatic vocal, keyboard & guitar lessons in Coimbatore.", 500.00, 60),
        ("education", "Computer Trainers", "கணினி பயிற்சியாளர்", "computer-trainers", "Coding, Excel, Tally & digital literacy sessions.", 550.00, 60),
        ("other-services", "Packers and Movers", "பொருட்கள் இடமாற்றம்", "packers-and-movers", "Safe home & office shifting across Coimbatore & Tamil Nadu.", 2499.00, 300),
        ("other-services", "Gardening", "தோட்டக்கலை", "gardening", "Terrace garden setup, pruning, soil care & lawn upkeep.", 499.00, 90),
        ("other-services", "Photography", "புகைப்படம் எடுத்தல்", "photography", "Family events, portraits & product shoots in Coimbatore.", 1999.00, 180),
        ("other-services", "Interior Services", "உள் அலங்காரம்", "interior-services", "Modular wardrobe, false ceiling & consultation.", 1499.00, 120),
    ]

    service_map = {}
    for cat_slug, name, name_ta, slug, desc, price, duration in services_data:
        svc = Service.query.filter_by(slug=slug).first()
        if not svc:
            svc = Service(
                category_id=cat_map[cat_slug].id,
                name=name,
                name_ta=name_ta,
                slug=slug,
                description=desc,
                base_price=price,
                estimated_duration_mins=duration,
                active=True,
            )
            db.session.add(svc)
            db.session.flush()
        service_map[slug] = svc

    # Default admin settings
    default_settings = [
        ("commission_percent", os.getenv("DEFAULT_COMMISSION_PERCENT", "10.0"), "Platform commission percentage charged on completed bookings"),
        ("default_city", "Coimbatore", "Launch city for THOZHILHUB marketplace"),
        ("support_email", "support@tholizhub.local", "Customer and professional support email"),
        ("support_phone", "+91-422-4001234", "Coimbatore helpline phone"),
        ("promo_banner", "Launch Offer in Coimbatore: Use code CBE100 for ₹100 off your first service!", "Active promotional banner text"),
    ]
    for key, val, desc in default_settings:
        if not AdminSetting.query.filter_by(key=key).first():
            db.session.add(AdminSetting(key=key, value=val, description=desc))

    # Default coupon
    if not Coupon.query.filter_by(code="CBE100").first():
        db.session.add(
            Coupon(
                code="CBE100",
                title="Coimbatore Launch ₹100 Off",
                discount_type="FLAT",
                discount_value=100.00,
                max_discount=100.00,
                min_booking_amount=300.00,
                max_uses=1000,
                active=True,
                expires_at=datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=365),
            )
        )

    # Admin account
    admin_email = os.getenv("ADMIN_EMAIL", "admin@tholizhub.local").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "Admin@12345")
    admin_user = User.query.filter_by(email=admin_email).first()
    if not admin_user:
        admin_user = User(
            name="THOZHILHUB Admin",
            email=admin_email,
            phone="+919000000001",
            password_hash=hash_password(admin_password),
            role="admin",
            active=True,
            is_email_verified=True,
            is_phone_verified=True,
            referral_code="THADMIN01",
        )
        db.session.add(admin_user)
        db.session.flush()

    # Seed realistic development professionals & sample customer in non-production environments
    if os.getenv("FLASK_ENV") != "production" and not User.query.filter_by(role="professional").first():
        demo_customer = User(
            name="Ananya Krishnan",
            email="customer@tholizhub.local",
            phone="+919842200001",
            password_hash=hash_password("Customer@123"),
            role="customer",
            active=True,
            is_email_verified=True,
            referral_code="THCBE001",
        )
        db.session.add(demo_customer)
        db.session.flush()
        db.session.add(CustomerProfile(user_id=demo_customer.id, default_city="Coimbatore", loyalty_points=120))
        db.session.add(
            Address(
                user_id=demo_customer.id,
                label="Home",
                line1="42 Diwan Bahadur Road",
                area="RS Puram",
                city="Coimbatore",
                state="Tamil Nadu",
                pincode="641002",
                lat=11.0085,
                lng=76.9502,
                is_default=True,
            )
        )

        pros = [
            {
                "name": "Karthik Sundaram",
                "email": "karthik.pro@tholizhub.local",
                "phone": "+919842200101",
                "bio": "Licensed master plumber & bathroom fitting specialist serving RS Puram, Race Course, and Gandhipuram.",
                "years_experience": 9,
                "skills": ["Leak Detection", "Pipe Fitting", "Motor Installation", "Bathroom Remodel"],
                "areas": ["RS Puram", "Gandhipuram", "Race Course", "Saibaba Colony"],
                "lat": 11.0124,
                "lng": 76.9558,
                "rate": 399.00,
                "rating": 4.90,
                "reviews": 48,
                "jobs": 134,
                "services": ["plumbing", "appliance-repair"],
                "status": "VERIFIED",
            },
            {
                "name": "Senthil Murugan",
                "email": "senthil.pro@tholizhub.local",
                "phone": "+919842200102",
                "bio": "Government-certified wireman & AC technician covering Peelamedu, Hopes, and Avinashi Road.",
                "years_experience": 7,
                "skills": ["House Wiring", "Inverter Setup", "Split AC Service", "MCB Panel"],
                "areas": ["Peelamedu", "Avinashi Road", "Singanallur", "Hopes College"],
                "lat": 11.0285,
                "lng": 77.0028,
                "rate": 349.00,
                "rating": 4.80,
                "reviews": 37,
                "jobs": 98,
                "services": ["electrical-work", "ac-repair"],
                "status": "VERIFIED",
            },
            {
                "name": "Meenakshi Devi",
                "email": "meenakshi.pro@tholizhub.local",
                "phone": "+919842200103",
                "bio": "Eco-safe deep cleaning & bridal beauty professional across Vadavalli and Saravanampatti.",
                "years_experience": 6,
                "skills": ["Deep Cleaning", "Kitchen Sanitization", "Bridal Grooming", "Facial Care"],
                "areas": ["Vadavalli", "Saravanampatti", "Thudiyalur", "RS Puram"],
                "lat": 11.0241,
                "lng": 76.9069,
                "rate": 549.00,
                "rating": 4.85,
                "reviews": 29,
                "jobs": 76,
                "services": ["cleaning", "beauty-services"],
                "status": "VERIFIED",
            },
            {
                "name": "Praveen Raj",
                "email": "praveen.pro@tholizhub.local",
                "phone": "+919842200104",
                "bio": "Two-wheeler & car mobile mechanic with full diagnostic kit for Coimbatore breakdowns.",
                "years_experience": 8,
                "skills": ["Bike Servicing", "Car Diagnostics", "Roadside Recovery", "Battery Service"],
                "areas": ["Ukkadam", "Podanur", "Town Hall", "Gandhipuram"],
                "lat": 10.9925,
                "lng": 76.9614,
                "rate": 399.00,
                "rating": 4.75,
                "reviews": 21,
                "jobs": 64,
                "services": ["bike-repair", "car-repair", "roadside-assistance"],
                "status": "VERIFIED",
            },
        ]

        for p in pros:
            u = User(
                name=p["name"],
                email=p["email"],
                phone=p["phone"],
                password_hash=hash_password("Pro@12345"),
                role="professional",
                active=True,
                is_email_verified=True,
                is_phone_verified=True,
                referral_code=f"THP{uuid.uuid4().hex[:5].upper()}",
            )
            db.session.add(u)
            db.session.flush()
            db.session.add(
                ProfessionalProfile(
                    user_id=u.id,
                    verification_status=p["status"],
                    bio=p["bio"],
                    years_experience=p["years_experience"],
                    skills=p["skills"],
                    service_areas=p["areas"],
                    city="Coimbatore",
                    service_radius_km=15.00,
                    base_lat=p["lat"],
                    base_lng=p["lng"],
                    current_lat=p["lat"],
                    current_lng=p["lng"],
                    is_online=True,
                    working_hours={"mon_sat": "08:00-20:00", "sun": "09:00-14:00"},
                    hourly_rate=p["rate"],
                    avg_rating=p["rating"],
                    total_reviews=p["reviews"],
                    completed_jobs=p["jobs"],
                    verified_at=datetime.now(timezone.utc).replace(tzinfo=None),
                    verified_by=admin_user.id,
                )
            )
            for slug in p["services"]:
                if slug in service_map:
                    db.session.add(
                        ProfessionalService(
                            professional_id=u.id,
                            service_id=service_map[slug].id,
                            custom_price=p["rate"],
                            experience_years=p["years_experience"],
                            active=True,
                        )
                    )

    db.session.commit()
