import hashlib
import hmac
import uuid
from decimal import Decimal, ROUND_HALF_UP

from flask import current_app

from extensions import db
from models import AdminSetting, Commission, Payment, ProfessionalEarning
from models.user import utcnow


def get_commission_percent() -> Decimal:
    setting = AdminSetting.query.filter_by(key="commission_percent").first()
    raw = setting.value if setting else current_app.config.get("DEFAULT_COMMISSION_PERCENT", 10.0)
    return Decimal(str(raw)).quantize(Decimal("0.01"))


def calculate_commission(gross_amount, commission_percent=None):
    gross = Decimal(str(gross_amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    pct = commission_percent if commission_percent is not None else get_commission_percent()
    fee = (gross * pct / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    net = (gross - fee).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return gross, pct, fee, net


def create_payment_order(booking, customer_id, amount_inr):
    amount = Decimal(str(amount_inr)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if amount <= 0:
        raise ValueError("Payment amount must be greater than zero")

    key_id = current_app.config.get("RAZORPAY_KEY_ID", "")
    key_secret = current_app.config.get("RAZORPAY_KEY_SECRET", "")
    paise = int(amount * 100)

    if key_id and key_secret:
        import razorpay
        client = razorpay.Client(auth=(key_id, key_secret))
        order = client.order.create({
            "amount": paise,
            "currency": "INR",
            "receipt": booking.public_id,
            "notes": {"booking_id": str(booking.id), "public_id": booking.public_id},
        })
        order_id = order["id"]
        provider = "razorpay"
    else:
        order_id = f"order_test_{uuid.uuid4().hex[:14]}"
        provider = "test_mode"

    payment = Payment(
        booking_id=booking.id,
        customer_id=customer_id,
        amount=amount,
        currency="INR",
        provider=provider,
        razorpay_order_id=order_id,
        status="CREATED",
        invoice_number=f"INV-{booking.public_id}-{uuid.uuid4().hex[:4].upper()}",
    )
    db.session.add(payment)
    db.session.flush()
    return payment, key_id or "rzp_test_local_placeholder"


def generate_test_signature(order_id, payment_id, secret=None):
    key = secret or current_app.config.get("RAZORPAY_KEY_SECRET") or current_app.config["JWT_SECRET_KEY"]
    payload = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(key.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def verify_and_capture_payment(payment, razorpay_order_id, razorpay_payment_id, razorpay_signature):
    if payment.razorpay_order_id != razorpay_order_id:
        raise ValueError("Order ID mismatch")

    key_secret = current_app.config.get("RAZORPAY_KEY_SECRET", "")
    if payment.provider == "razorpay" and key_secret:
        expected = generate_test_signature(razorpay_order_id, razorpay_payment_id, key_secret)
    else:
        expected = generate_test_signature(razorpay_order_id, razorpay_payment_id)

    if not hmac.compare_digest(expected, razorpay_signature or ""):
        payment.status = "FAILED"
        db.session.flush()
        raise ValueError("Invalid payment signature")

    payment.razorpay_payment_id = razorpay_payment_id
    payment.razorpay_signature = razorpay_signature
    payment.status = "CAPTURED"
    payment.paid_at = utcnow()
    return payment


def record_commission_and_earning(booking, payment):
    """Create server-calculated Commission and ProfessionalEarning ledger rows once per booking."""
    existing = Commission.query.filter_by(booking_id=booking.id).first()
    if existing:
        return existing

    gross, pct, fee, net = calculate_commission(payment.amount)
    commission = Commission(
        booking_id=booking.id,
        payment_id=payment.id,
        gross_amount=gross,
        commission_percent=pct,
        platform_fee=fee,
        net_professional_amount=net,
    )
    db.session.add(commission)
    db.session.flush()

    if booking.professional_id:
        earning = ProfessionalEarning(
            professional_id=booking.professional_id,
            booking_id=booking.id,
            commission_id=commission.id,
            gross_amount=gross,
            platform_fee=fee,
            net_amount=net,
            payout_status="PENDING",
        )
        db.session.add(earning)

    return commission
