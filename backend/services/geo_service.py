import math
import requests
from flask import current_app

# Reference coordinates for Coimbatore localities (fallback when Google Maps API key is not configured)
COIMBATORE_AREAS = {
    "rs puram": (11.0085, 76.9502),
    "gandhipuram": (11.0168, 76.9558),
    "peelamedu": (11.0285, 77.0028),
    "race course": (11.0018, 76.9685),
    "saibaba colony": (11.0268, 76.9437),
    "singanallur": (11.0005, 77.0285),
    "ukkadam": (10.9925, 76.9614),
    "vadavalli": (11.0241, 76.9069),
    "saravanampatti": (11.0762, 76.9998),
    "thudiyalur": (11.0772, 76.9410),
    "podanur": (10.9612, 76.9890),
    "hopes college": (11.0289, 77.0193),
    "town hall": (10.9974, 76.9609),
    "coimbatore": (11.0168, 76.9558),
}


def haversine_km(lat1, lng1, lat2, lng2):
    if None in (lat1, lng1, lat2, lng2):
        return None
    r = 6371.0
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dp = math.radians(float(lat2) - float(lat1))
    dl = math.radians(float(lng2) - float(lng1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def estimate_eta_minutes(distance_km):
    if distance_km is None:
        return 25
    # Urban Coimbatore speed ~ 22 km/h + 5 mins dispatch buffer
    return max(8, int(round((float(distance_km) / 22.0) * 60 + 5)))


def geocode_address(address_text, area=None, city="Coimbatore"):
    """Resolve lat/lng via Google Maps Geocoding API if configured, else Coimbatore locality fallback."""
    api_key = current_app.config.get("GOOGLE_MAPS_API_KEY", "")
    query = ", ".join(p for p in [address_text, area, city, "Tamil Nadu, India"] if p)
    if api_key and query:
        try:
            resp = requests.get(
                "https://maps.googleapis.com/maps/api/geocode/json",
                params={"address": query, "key": api_key},
                timeout=4,
            )
            data = resp.json()
            if data.get("status") == "OK" and data.get("results"):
                loc = data["results"][0]["geometry"]["location"]
                return {
                    "lat": round(float(loc["lat"]), 7),
                    "lng": round(float(loc["lng"]), 7),
                    "formatted_address": data["results"][0].get("formatted_address", query),
                    "provider": "google_maps",
                }
        except Exception:
            pass

    lower = f"{address_text or ''} {area or ''}".lower()
    for name, coords in COIMBATORE_AREAS.items():
        if name in lower:
            return {
                "lat": coords[0],
                "lng": coords[1],
                "formatted_address": query or f"{name.title()}, Coimbatore, Tamil Nadu",
                "provider": "coimbatore_fallback",
            }
    return {
        "lat": 11.0168,
        "lng": 76.9558,
        "formatted_address": query or "Coimbatore, Tamil Nadu",
        "provider": "coimbatore_fallback",
    }
