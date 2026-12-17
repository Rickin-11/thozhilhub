import io
import os
import sys

import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from database import seed_database
from extensions import db
from models import Commission, ProfessionalEarning, Service, User


@pytest.fixture
def client():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        seed_database()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def _auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def _login(client, identifier, password):
    resp = client.post("/api/auth/login", json={"identifier": identifier, "password": password})
    assert resp.status_code == 200
    return resp.get_json()


def test_auth_registration_phone_login_and_otp(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Kavya",
            "email": "kavya@cbe.in",
            "phone": "+919876500001",
            "password": "Password@123",
            "role": "customer",
        },
    )
    assert reg.status_code == 201
    # Phone login works
    phone_login = _login(client, "+919876500001", "Password@123")
    assert phone_login["user"]["email"] == "kavya@cbe.in"

    # OTP flow
    otp_req = client.post("/api/auth/send-otp", json={"target": "+919876500001", "purpose": "VERIFY_PHONE"})
    assert otp_req.status_code == 201
    otp = otp_req.get_json()["dev_otp_preview"]
    bad = client.post("/api/auth/verify-otp", json={"target": "+919876500001", "otp": "000000"})
    assert bad.status_code == 400
    good = client.post("/api/auth/verify-otp", json={"target": "+919876500001", "otp": otp})
    assert good.status_code == 200
    assert good.get_json()["verified"] is True


def test_unverified_professional_blocked_and_admin_verification_enables(client):
    cust = _login(client, "customer@tholizhub.local", "Customer@123")
    admin_pw = os.getenv("ADMIN_PASSWORD", "Admin@12345")
    admin = _login(client, os.getenv("ADMIN_EMAIL", "admin@tholizhub.local"), admin_pw)

    # Customer cannot hit admin dashboard
    forbidden = client.get("/api/admin/dashboard", headers=_auth_header(cust["access_token"]))
    assert forbidden.status_code == 403

    # Register new PENDING professional
    pro_reg = client.post(
        "/api/auth/register",
        json={"name": "Arun Pro", "email": "arun.pro@cbe.in", "password": "Password@123", "role": "professional"},
    )
    assert pro_reg.status_code == 201
    pro_data = pro_reg.get_json()
    assert pro_data["user"]["professional_status"] == "PENDING"

    # Customer creates booking
    b_res = client.post(
        "/api/bookings",
        headers=_auth_header(cust["access_token"]),
        json={"service": "Plumbing", "address": "12 Race Course Road", "area": "Race Course"},
    )
    assert b_res.status_code == 201
    booking_id = b_res.get_json()["id"]

    # Unverified professional cannot see open requests or claim them
    pro_list = client.get("/api/bookings", headers=_auth_header(pro_data["access_token"]))
    assert pro_list.status_code == 200
    assert pro_list.get_json() == []

    claim_fail = client.put(
        f"/api/bookings/{booking_id}/status",
        headers=_auth_header(pro_data["access_token"]),
        json={"status": "ACCEPTED"},
    )
    assert claim_fail.status_code == 403

    # Admin verifies Arun Pro
    verify_res = client.put(
        f"/api/admin/professionals/{pro_data['user']['id']}/verify",
        headers=_auth_header(admin["access_token"]),
        json={"status": "VERIFIED"},
    )
    assert verify_res.status_code == 200
    assert verify_res.get_json()["verification_status"] == "VERIFIED"

    # Now Arun Pro can accept the booking; second pro gets 409 conflict
    claim_ok = client.put(
        f"/api/bookings/{booking_id}/status",
        headers=_auth_header(pro_data["access_token"]),
        json={"status": "ACCEPTED"},
    )
    assert claim_ok.status_code == 200

    pro2 = _login(client, "karthik.pro@tholizhub.local", "Pro@12345")
    duplicate_claim = client.put(
        f"/api/bookings/{booking_id}/status",
        headers=_auth_header(pro2["access_token"]),
        json={"status": "ACCEPTED"},
    )
    assert duplicate_claim.status_code == 403


def test_matching_engine_and_reviews(client):
    cust = _login(client, "customer@tholizhub.local", "Customer@123")
    pro = _login(client, "karthik.pro@tholizhub.local", "Pro@12345")

    nearby = client.get("/api/professionals/nearby?area=RS%20Puram&radius=15")
    assert nearby.status_code == 200
    assert len(nearby.get_json()) >= 1

    # Direct booking to Karthik, complete, and submit review
    b_res = client.post(
        "/api/bookings",
        headers=_auth_header(cust["access_token"]),
        json={
            "service": "Plumbing",
            "address": "10 DB Road",
            "area": "RS Puram",
            "professional_id": pro["user"]["id"],
        },
    )
    assert b_res.status_code == 201
    bid = b_res.get_json()["id"]
    comp = client.put(
        f"/api/bookings/{bid}/status",
        headers=_auth_header(pro["access_token"]),
        json={"status": "COMPLETED", "final_amount": 450.0},
    )
    assert comp.status_code == 200

    rev = client.post(
        "/api/reviews",
        headers=_auth_header(cust["access_token"]),
        json={"booking_id": bid, "rating": 5, "comment": "Very punctual in RS Puram"},
    )
    assert rev.status_code == 201


def test_quotation_payment_commission_and_message_isolation(client):
    cust = _login(client, "customer@tholizhub.local", "Customer@123")
    pro = _login(client, "karthik.pro@tholizhub.local", "Pro@12345")
    outsider = _login(client, "senthil.pro@tholizhub.local", "Pro@12345")

    # Create quotation booking with CBE100 coupon
    b_res = client.post(
        "/api/bookings",
        headers=_auth_header(cust["access_token"]),
        json={
            "service": "Plumbing",
            "booking_type": "QUOTATION",
            "address": "88 Crosscut Road",
            "area": "Gandhipuram",
            "coupon_code": "CBE100",
        },
    )
    assert b_res.status_code == 201
    booking = b_res.get_json()
    assert booking["discount_amount"] == 100.0

    # Pro submits quotation
    q_res = client.post(
        f"/api/bookings/{booking['id']}/quotations",
        headers=_auth_header(pro["access_token"]),
        json={"estimated_price": 1000.0, "description": "Full pipe replacement"},
    )
    assert q_res.status_code == 201
    quote_id = q_res.get_json()["id"]

    # Customer accepts quotation
    acc_res = client.post(f"/api/quotations/{quote_id}/accept", headers=_auth_header(cust["access_token"]))
    assert acc_res.status_code == 200
    assert acc_res.get_json()["booking"]["professional_id"] == pro["user"]["id"]

    # Unauthorized third party cannot read booking messages
    intruder = client.get(f"/api/bookings/{booking['id']}/messages", headers=_auth_header(outsider["access_token"]))
    assert intruder.status_code == 403

    # Pro completes job at ₹1000
    for st in ("ON_THE_WAY", "ARRIVED", "IN_PROGRESS"):
        r = client.put(f"/api/bookings/{booking['id']}/status", headers=_auth_header(pro["access_token"]), json={"status": st})
        assert r.status_code == 200
    comp = client.put(
        f"/api/bookings/{booking['id']}/status",
        headers=_auth_header(pro["access_token"]),
        json={"status": "COMPLETED", "final_amount": 1000.0},
    )
    assert comp.status_code == 200

    # Payment order + invalid signature rejection + valid capture + 10% commission check
    ord_res = client.post("/api/payments/create-order", headers=_auth_header(cust["access_token"]), json={"booking_id": booking["id"]})
    assert ord_res.status_code == 201
    ord_data = ord_res.get_json()

    bad_pay = client.post(
        "/api/payments/verify",
        headers=_auth_header(cust["access_token"]),
        json={
            "razorpay_order_id": ord_data["order_id"],
            "razorpay_payment_id": "pay_bad",
            "razorpay_signature": "forged_signature",
        },
    )
    assert bad_pay.status_code == 400

    # Re-create order and verify with valid signature
    ord_res2 = client.post("/api/payments/create-order", headers=_auth_header(cust["access_token"]), json={"booking_id": booking["id"]})
    ord_data2 = ord_res2.get_json()
    good_pay = client.post(
        "/api/payments/verify",
        headers=_auth_header(cust["access_token"]),
        json={
            "razorpay_order_id": ord_data2["order_id"],
            "razorpay_payment_id": ord_data2["test_checkout_hint"]["razorpay_payment_id"],
            "razorpay_signature": ord_data2["test_checkout_hint"]["razorpay_signature"],
        },
    )
    assert good_pay.status_code == 200
    pay_json = good_pay.get_json()
    assert pay_json["booking"]["status"] == "PAID"
    assert pay_json["commission"]["platform_fee"] == 100.0
    assert pay_json["commission"]["net_professional_amount"] == 900.0

    # Upload restriction test
    bad_upload = client.post(
        "/api/uploads",
        headers=_auth_header(cust["access_token"]),
        data={"file": (io.BytesIO(b"MZ"), "malware.exe")},
        content_type="multipart/form-data",
    )
    assert bad_upload.status_code == 400
