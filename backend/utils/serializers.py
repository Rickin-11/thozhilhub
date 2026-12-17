from models import BookingImage, ProfessionalService, Service


def serial_user(user):
    pro = user.professional_profile
    cust = user.customer_profile
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "active": user.active,
        "is_email_verified": user.is_email_verified,
        "is_phone_verified": user.is_phone_verified,
        "preferred_language": user.preferred_language,
        "avatar_url": user.avatar_url,
        "referral_code": user.referral_code,
        "professional_status": pro.verification_status if pro else None,
        "customer_profile": {
            "default_city": cust.default_city,
            "default_address_id": cust.default_address_id,
            "loyalty_points": cust.loyalty_points,
        } if cust else None,
    }


def serial_professional(user, distance_km=None, include_sensitive=False):
    pro = user.professional_profile
    if not pro:
        return None
    pro_services = (
        ProfessionalService.query
        .filter_by(professional_id=user.id, active=True)
        .all()
    )
    svc_ids = [ps.service_id for ps in pro_services]
    services = Service.query.filter(Service.id.in_(svc_ids)).all() if svc_ids else []
    payload = {
        "id": user.id,
        "name": user.name,
        "email": user.email if include_sensitive else None,
        "phone": user.phone if include_sensitive else None,
        "avatar_url": user.avatar_url,
        "verification_status": pro.verification_status,
        "bio": pro.bio,
        "years_experience": pro.years_experience,
        "skills": pro.skills or [],
        "service_areas": pro.service_areas or [],
        "city": pro.city,
        "service_radius_km": float(pro.service_radius_km or 12),
        "is_online": pro.is_online,
        "working_hours": pro.working_hours or {},
        "leave_dates": pro.leave_dates or [],
        "hourly_rate": float(pro.hourly_rate or 0),
        "avg_rating": float(pro.avg_rating or 0),
        "total_reviews": pro.total_reviews,
        "completed_jobs": pro.completed_jobs,
        "cancelled_jobs": pro.cancelled_jobs,
        "portfolio_urls": pro.portfolio_urls or [],
        "services": [{"id": s.id, "name": s.name, "name_ta": s.name_ta, "slug": s.slug} for s in services],
        "distance_km": round(distance_km, 2) if distance_km is not None else None,
    }
    if include_sensitive:
        payload.update({
            "id_document_url": pro.id_document_url,
            "certificate_url": pro.certificate_url,
            "bank_account_name": pro.bank_account_name,
            "bank_account_last4": pro.bank_account_last4,
            "bank_ifsc": pro.bank_ifsc,
            "upi_id": pro.upi_id,
            "rejection_reason": pro.rejection_reason,
            "base_lat": float(pro.base_lat) if pro.base_lat is not None else None,
            "base_lng": float(pro.base_lng) if pro.base_lng is not None else None,
        })
    return payload


def serial_category(cat):
    return {
        "id": cat.id,
        "name": cat.name,
        "name_ta": cat.name_ta,
        "slug": cat.slug,
        "icon": cat.icon,
        "description": cat.description,
        "active": cat.active,
        "sort_order": cat.sort_order,
    }


def serial_service(svc):
    return {
        "id": svc.id,
        "category_id": svc.category_id,
        "category": svc.category.name if svc.category else None,
        "category_ta": svc.category.name_ta if svc.category else None,
        "name": svc.name,
        "name_ta": svc.name_ta,
        "slug": svc.slug,
        "description": svc.description,
        "base_price": float(svc.base_price or 0),
        "estimated_duration_mins": svc.estimated_duration_mins,
        "active": svc.active,
    }


def serial_address(addr):
    return {
        "id": addr.id,
        "label": addr.label,
        "line1": addr.line1,
        "line2": addr.line2,
        "landmark": addr.landmark,
        "area": addr.area,
        "city": addr.city,
        "state": addr.state,
        "pincode": addr.pincode,
        "lat": float(addr.lat) if addr.lat is not None else None,
        "lng": float(addr.lng) if addr.lng is not None else None,
        "is_default": addr.is_default,
    }


def serial_booking(booking, viewer=None):
    # Hide exact customer street address from professionals who have not claimed the job yet
    hide_exact_address = (
        viewer is not None
        and viewer.role == "professional"
        and booking.professional_id != viewer.id
    )
    images = [
        {
            "id": img.id,
            "image_type": img.image_type,
            "file_url": img.file_url,
            "created_at": img.created_at.isoformat(),
        }
        for img in BookingImage.query.filter_by(booking_id=booking.id).all()
    ]
    return {
        "id": booking.id,
        "public_id": booking.public_id,
        "customer_id": booking.customer_id,
        "professional_id": booking.professional_id,
        "service_id": booking.service_id,
        "service": booking.service_name,
        "booking_type": booking.booking_type,
        "description": booking.description,
        "urgency": booking.urgency,
        "address": f"{booking.area or 'Coimbatore'}, {booking.city}" if hide_exact_address else booking.address_text,
        "area": booking.area,
        "city": booking.city,
        "lat": None if hide_exact_address else (float(booking.lat) if booking.lat is not None else None),
        "lng": None if hide_exact_address else (float(booking.lng) if booking.lng is not None else None),
        "scheduled_at": booking.scheduled_at.isoformat() if booking.scheduled_at else None,
        "status": booking.status,
        "estimated_amount": float(booking.estimated_amount or 0),
        "final_amount": float(booking.final_amount) if booking.final_amount is not None else None,
        "discount_amount": float(booking.discount_amount or 0),
        "coupon_code": booking.coupon_code,
        "special_instructions": booking.special_instructions,
        "eta_minutes": booking.eta_minutes,
        "cancellation_reason": booking.cancellation_reason,
        "images": images,
        "completed_at": booking.completed_at.isoformat() if booking.completed_at else None,
        "created_at": booking.created_at.isoformat(),
    }


def serial_quotation(q, pro_user=None):
    return {
        "id": q.id,
        "booking_id": q.booking_id,
        "professional_id": q.professional_id,
        "professional_name": pro_user.name if pro_user else None,
        "professional_rating": (
            float(pro_user.professional_profile.avg_rating)
            if pro_user and pro_user.professional_profile else None
        ),
        "estimated_price": float(q.estimated_price),
        "additional_charges": float(q.additional_charges or 0),
        "total_price": float(q.estimated_price) + float(q.additional_charges or 0),
        "description": q.description,
        "expected_duration": q.expected_duration,
        "availability_note": q.availability_note,
        "status": q.status,
        "created_at": q.created_at.isoformat(),
    }


def serial_payment(p):
    return {
        "id": p.id,
        "booking_id": p.booking_id,
        "customer_id": p.customer_id,
        "amount": float(p.amount),
        "currency": p.currency,
        "provider": p.provider,
        "razorpay_order_id": p.razorpay_order_id,
        "razorpay_payment_id": p.razorpay_payment_id,
        "status": p.status,
        "invoice_number": p.invoice_number,
        "refund_id": p.refund_id,
        "refund_reason": p.refund_reason,
        "paid_at": p.paid_at.isoformat() if p.paid_at else None,
        "created_at": p.created_at.isoformat(),
    }


def serial_notification(n):
    return {
        "id": n.id,
        "title": n.title,
        "message": n.message,
        "category": n.category,
        "link": n.link,
        "booking_id": n.booking_id,
        "is_read": n.is_read,
        "channel": n.channel,
        "created_at": n.created_at.isoformat(),
    }
