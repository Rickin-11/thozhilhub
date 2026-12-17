from extensions import db
from models import ProfessionalProfile, ProfessionalService, Service, User
from services.geo_service import haversine_km


def match_professionals(
    service_id=None,
    service_query=None,
    category_id=None,
    city="Coimbatore",
    area=None,
    lat=None,
    lng=None,
    max_distance_km=None,
    min_rating=0.0,
    max_price=None,
    online_only=False,
    sort_by="relevance",
):
    """
    Professional Matching Engine.
    Prioritizes verified status, service match, availability, service radius, distance, rating, and completion reliability.
    """
    query = (
        User.query
        .join(ProfessionalProfile, ProfessionalProfile.user_id == User.id)
        .filter(
            User.role == "professional",
            User.active.is_(True),
            ProfessionalProfile.verification_status == "VERIFIED",
        )
    )

    if city:
        query = query.filter(ProfessionalProfile.city.ilike(f"%{city}%"))
    if online_only:
        query = query.filter(ProfessionalProfile.is_online.is_(True))
    if min_rating:
        query = query.filter(ProfessionalProfile.avg_rating >= float(min_rating))
    if max_price is not None:
        query = query.filter(ProfessionalProfile.hourly_rate <= float(max_price))

    candidates = query.all()
    matched = []

    for user in candidates:
        pro = user.professional_profile
        pro_svcs = (
            ProfessionalService.query
            .join(Service, Service.id == ProfessionalService.service_id)
            .filter(ProfessionalService.professional_id == user.id, ProfessionalService.active.is_(True))
            .all()
        )
        svc_ids = {ps.service_id for ps in pro_svcs}
        svc_objs = [db.session.get(Service, sid) for sid in svc_ids]

        if service_id and int(service_id) not in svc_ids:
            continue
        if category_id and not any(s and s.category_id == int(category_id) for s in svc_objs):
            continue
        if service_query:
            q_low = service_query.lower()
            skills_text = " ".join(pro.skills or []).lower()
            svc_text = " ".join(s.name.lower() for s in svc_objs if s)
            if q_low not in skills_text and q_low not in svc_text and q_low not in (pro.bio or "").lower():
                continue
        if area:
            areas_lower = [a.lower() for a in (pro.service_areas or [])]
            if area.lower() not in areas_lower and not any(area.lower() in a for a in areas_lower):
                # Still allow if within distance radius when lat/lng provided
                if lat is None or lng is None:
                    continue

        p_lat = pro.current_lat or pro.base_lat
        p_lng = pro.current_lng or pro.base_lng
        distance = haversine_km(lat, lng, p_lat, p_lng) if (lat is not None and lng is not None) else None

        if distance is not None:
            radius = float(pro.service_radius_km or 15)
            effective_max = float(max_distance_km) if max_distance_km is not None else radius
            if distance > effective_max:
                continue

        # Composite score for relevance sorting
        rating_score = float(pro.avg_rating or 0) * 18.0
        online_bonus = 20.0 if pro.is_online else 0.0
        experience_bonus = min(float(pro.completed_jobs or 0) * 0.15, 15.0)
        cancel_penalty = float(pro.cancelled_jobs or 0) * 2.5
        distance_penalty = (distance * 1.4) if distance is not None else 0.0
        score = rating_score + online_bonus + experience_bonus - cancel_penalty - distance_penalty

        matched.append((user, distance, score))

    if sort_by == "distance":
        matched.sort(key=lambda item: (item[1] is None, item[1] or 9999))
    elif sort_by == "rating":
        matched.sort(key=lambda item: float(item[0].professional_profile.avg_rating or 0), reverse=True)
    elif sort_by == "price_low":
        matched.sort(key=lambda item: float(item[0].professional_profile.hourly_rate or 0))
    else:
        matched.sort(key=lambda item: item[2], reverse=True)

    return [(u, dist) for u, dist, _ in matched]
