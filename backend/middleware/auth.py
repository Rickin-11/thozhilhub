import time
from collections import defaultdict, deque
from functools import wraps

from flask import current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from extensions import db
from models import AuditLog, User

# Simple sliding-window in-memory rate limiter keyed by (ip, bucket)
_RATE_BUCKETS = defaultdict(deque)


def get_current_user():
    identity = get_jwt_identity()
    if not identity:
        return None
    return db.session.get(User, int(identity))


def role_required(*allowed_roles):
    """Verify JWT, active status, and role membership server-side."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = get_current_user()
            if not user:
                return jsonify({"error": "User not found"}), 404
            if not user.active:
                return jsonify({"error": "Account suspended"}), 403
            if allowed_roles and user.role not in allowed_roles:
                return jsonify({"error": "Forbidden: insufficient role permissions"}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def rate_limit(max_requests=None, window_seconds=None, bucket="global"):
    """Protect sensitive routes (auth, OTP, uploads) against brute-force bursts."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            limit = max_requests or current_app.config.get("RATE_LIMIT_MAX_REQUESTS", 120)
            window = window_seconds or current_app.config.get("RATE_LIMIT_WINDOW_SECONDS", 60)
            client_ip = request.remote_addr or "unknown"
            key = (client_ip, bucket)
            now = time.time()
            q = _RATE_BUCKETS[key]
            while q and q[0] <= now - window:
                q.popleft()
            if len(q) >= limit:
                return jsonify({"error": "Too many requests. Please slow down and try again shortly."}), 429
            q.append(now)
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def record_audit_log(actor_id, action, entity_type, entity_id=None, details=None):
    entry = AuditLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=details or {},
        ip_address=request.remote_addr if request else None,
    )
    db.session.add(entry)
