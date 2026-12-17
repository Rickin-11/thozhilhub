import os
from pathlib import Path

from flask import Flask, jsonify

from config import CONFIG_MAP
from database import seed_database
from extensions import cors, db, jwt, migrate, socketio
import models  # noqa: F401 - register all 24 SQLAlchemy models
from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.bookings import bookings_bp
from routes.catalog import catalog_bp
from routes.customers import customers_bp
from routes.payments import payments_bp
from routes.professionals import professionals_bp
import sockets.events  # noqa: F401 - register Socket.IO handlers


def create_app(config_name=None):
    env_name = config_name or os.getenv("FLASK_ENV", "development")
    cfg = CONFIG_MAP.get(env_name, CONFIG_MAP["development"])

    app = Flask(__name__)
    app.config.from_object(cfg)

    Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    socketio.init_app(app, cors_allowed_origins=app.config["CORS_ORIGINS"])

    app.register_blueprint(auth_bp)
    app.register_blueprint(catalog_bp)
    app.register_blueprint(customers_bp)
    app.register_blueprint(professionals_bp)
    app.register_blueprint(bookings_bp)
    app.register_blueprint(payments_bp)
    app.register_blueprint(admin_bp)

    @app.get("/")
    def home():
        return jsonify({
            "service": "THOZHILHUB API",
            "tagline": "Local Services. One Platform.",
            "city": "Coimbatore",
            "status": "running",
        })

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "THOZHILHUB"})

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"error": "Resource not found"}), 404

    @app.errorhandler(413)
    def handle_413(_err):
        return jsonify({"error": "Uploaded file exceeds 8 MB limit"}), 413

    @app.errorhandler(500)
    def handle_500(_err):
        return jsonify({"error": "Internal server error"}), 500

    with app.app_context():
        db.create_all()
        if env_name != "testing":
            seed_database()

    return app


app = create_app()

if __name__ == "__main__":
    socketio.run(
        app,
        host="0.0.0.0",
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "0") == "1",
        allow_unsafe_werkzeug=True,
    )
