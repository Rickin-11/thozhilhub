import uuid
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import jwt_required

from extensions import db, socketio
from middleware.auth import get_current_user, record_audit_log, role_required
from models import Booking, Commission, Payment, ProfessionalEarning, User
from services.notification_service import push_notification
from services.payment_service import (
    create_payment_order,
    generate_test_signature,
    record_commission_and_earning,
    verify_and_capture_payment,
)
from utils.serializers import serial_booking, serial_payment

payments_bp = Blueprint("payments", __name__, url_prefix="/api/payments")


@payments_bp.post("/create-order")
@role_required("customer")
def create_order():
    user = get_current_user()
    data = request.get_json() or {}
    booking_id = data.get("booking_id")
    booking = db.session.get(Booking, int(booking_id)) if booking_id else None
    if not booking or booking.customer_id != user.id:
        return jsonify({"error": "Booking not found"}), 404
    if booking.status == "PAID":
        return jsonify({"error": "Booking is already paid"}), 400

    # Server determines authoritative amount from booking (never trust arbitrary frontend amount)
    authoritative_amount = float(booking.final_amount or booking.estimated_amount or 399.00)
    if authoritative_amount <= 0:
        return jsonify({"error": "Booking amount must be positive"}), 400

    payment, key_id = create_payment_order(booking, user.id, authoritative_amount)
    db.session.commit()

    resp = {
        "payment": serial_payment(payment),
        "razorpay_key_id": key_id,
        "order_id": payment.razorpay_order_id,
        "amount_paise": int(float(payment.amount) * 100),
        "currency": "INR",
    }
    # In test_mode without live Razorpay keys, provide a helper payload for simulated test checkout
    if payment.provider == "test_mode":
        test_pid = f"pay_test_{uuid.uuid4().hex[:12]}"
        resp["test_checkout_hint"] = {
            "razorpay_payment_id": test_pid,
            "razorpay_signature": generate_test_signature(payment.razorpay_order_id, test_pid),
        }
    return jsonify(resp), 201


@payments_bp.post("/verify")
@role_required("customer")
def verify_payment():
    user = get_current_user()
    data = request.get_json() or {}
    order_id = data.get("razorpay_order_id")
    payment_id = data.get("razorpay_payment_id")
    signature = data.get("razorpay_signature")

    payment = Payment.query.filter_by(razorpay_order_id=order_id, customer_id=user.id).first()
    if not payment:
        return jsonify({"error": "Payment order not found"}), 404
    if payment.status == "CAPTURED":
        return jsonify({"error": "Payment already verified"}), 409

    booking = db.session.get(Booking, payment.booking_id)
    if not booking:
        return jsonify({"error": "Booking not found"}), 404

    try:
        verify_and_capture_payment(payment, order_id, payment_id, signature)
    except ValueError as exc:
        db.session.commit()
        return jsonify({"error": str(exc)}), 400

    booking.status = "PAID"
    booking.final_amount = payment.amount
    commission = record_commission_and_earning(booking, payment)

    push_notification(
        user.id,
        "Payment Successful",
        f"Payment of ₹{float(payment.amount):.2f} received for {booking.public_id}. Invoice {payment.invoice_number}.",
        category="PAYMENT",
        booking_id=booking.id,
    )
    if booking.professional_id:
        push_notification(
            booking.professional_id,
            "Job Paid",
            f"₹{float(commission.net_professional_amount):.2f} net earning credited for {booking.public_id}.",
            category="PAYMENT",
            booking_id=booking.id,
        )

    record_audit_log(user.id, "PAYMENT_CAPTURED", "payment", payment.id, {"amount": float(payment.amount)})
    db.session.commit()

    socketio.emit("booking_updated", serial_booking(booking, viewer=user), room=f"booking_{booking.id}")
    return jsonify({
        "message": "Payment verified and booking marked PAID",
        "payment": serial_payment(payment),
        "commission": {
            "gross_amount": float(commission.gross_amount),
            "commission_percent": float(commission.commission_percent),
            "platform_fee": float(commission.platform_fee),
            "net_professional_amount": float(commission.net_professional_amount),
        },
        "booking": serial_booking(booking, viewer=user),
    })


@payments_bp.get("/history")
@jwt_required()
def payment_history():
    user = get_current_user()
    if user.role == "admin":
        rows = Payment.query.order_by(Payment.created_at.desc()).all()
    else:
        rows = Payment.query.filter_by(customer_id=user.id).order_by(Payment.created_at.desc()).all()
    return jsonify([serial_payment(r) for r in rows])


@payments_bp.get("/<int:payment_id>/invoice")
@jwt_required()
def get_invoice(payment_id):
    user = get_current_user()
    payment = db.session.get(Payment, payment_id)
    if not payment:
        return jsonify({"error": "Payment not found"}), 404
    booking = db.session.get(Booking, payment.booking_id)
    if user.role != "admin" and payment.customer_id != user.id and (not booking or booking.professional_id != user.id):
        return jsonify({"error": "Forbidden"}), 403
    customer = db.session.get(User, payment.customer_id)
    pro = db.session.get(User, booking.professional_id) if booking and booking.professional_id else None
    commission = Commission.query.filter_by(booking_id=booking.id).first() if booking else None

    return jsonify({
        "invoice_number": payment.invoice_number,
        "issued_at": (payment.paid_at or payment.created_at).isoformat(),
        "status": payment.status,
        "currency": payment.currency,
        "amount": float(payment.amount),
        "booking_public_id": booking.public_id if booking else None,
        "service": booking.service_name if booking else None,
        "city": booking.city if booking else "Coimbatore",
        "customer_name": customer.name if customer else None,
        "professional_name": pro.name if pro else None,
        "platform_fee": float(commission.platform_fee) if commission else 0.0,
    })


@payments_bp.post("/<int:payment_id>/refund")
@role_required("admin")
def refund_payment(payment_id):
    admin_user = get_current_user()
    payment = db.session.get(Payment, payment_id)
    if not payment or payment.status != "CAPTURED":
        return jsonify({"error": "Only captured payments can be refunded"}), 400
    data = request.get_json() or {}
    payment.status = "REFUNDED"
    payment.refund_id = f"rfnd_{uuid.uuid4().hex[:12]}"
    payment.refund_reason = data.get("reason") or "Admin approved refund"

    booking = db.session.get(Booking, payment.booking_id)
    if booking:
        booking.status = "REFUNDED"
        earning = ProfessionalEarning.query.filter_by(booking_id=booking.id).first()
        if earning:
            earning.payout_status = "REVERSED"

    record_audit_log(admin_user.id, "PAYMENT_REFUNDED", "payment", payment.id, {"refund_id": payment.refund_id})
    db.session.commit()
    return jsonify(serial_payment(payment))
