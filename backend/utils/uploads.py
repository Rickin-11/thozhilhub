import os
import uuid
from pathlib import Path

from flask import current_app
from werkzeug.utils import secure_filename


def save_uploaded_file(file_storage, subfolder="general"):
    """Validate file extension and save with a random UUID prefix under backend/uploads."""
    if not file_storage or not file_storage.filename:
        raise ValueError("No file selected")

    filename = secure_filename(file_storage.filename)
    if "." not in filename:
        raise ValueError("File must have a valid extension")

    ext = filename.rsplit(".", 1)[1].lower()
    allowed = current_app.config.get("ALLOWED_EXTENSIONS", {"png", "jpg", "jpeg", "webp", "pdf"})
    if ext not in allowed:
        raise ValueError(f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(allowed))}")

    upload_root = Path(current_app.config["UPLOAD_FOLDER"]) / subfolder
    upload_root.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}.{ext}"
    destination = upload_root / stored_name
    file_storage.save(str(destination))

    # Double-check size limit if stream had unknown content-length
    max_bytes = current_app.config.get("MAX_CONTENT_LENGTH", 8 * 1024 * 1024)
    if os.path.getsize(destination) > max_bytes:
        os.remove(destination)
        raise ValueError("File exceeds maximum allowed size of 8 MB")

    return f"/api/uploads/{subfolder}/{stored_name}"
