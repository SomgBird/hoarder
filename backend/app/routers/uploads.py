"""Shared bounded reading for image upload endpoints."""
from fastapi import UploadFile

from app.config import MAX_UPLOAD_BYTES
from app.errors import PayloadTooLargeError


def read_image(file: UploadFile) -> bytes:
    content = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise PayloadTooLargeError("Image must be no larger than 5 MB.")
    return content
