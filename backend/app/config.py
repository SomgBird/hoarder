# backend/app/config.py
"""Central config: paths, CORS, upload limits.

Every other module imports from here — nothing else computes paths.
"""
import os
from pathlib import Path

from sqlalchemy.engine import URL

# ---------- Paths ----------
# config.py lives at backend/app/config.py
#   .parent      -> backend/app/
#   .parent.parent -> backend/
BASE_DIR = Path(__file__).resolve().parent.parent
_root = os.environ.get("HOARDER_DATA_DIR")
if _root is not None and not Path(_root).expanduser().is_absolute():
    raise ValueError("HOARDER_DATA_DIR must be an absolute path")
DATA_DIR = Path(_root).expanduser().resolve() if _root else BASE_DIR / "data"

MEDIA_DIR = DATA_DIR / "media"
COVERS_DIR = MEDIA_DIR / "covers"
ICONS_DIR = MEDIA_DIR / "icons"
COPY_PHOTOS_DIR = MEDIA_DIR / "copies"
DB_PATH = DATA_DIR / "collection.db"

# Use a structured URL so a '?' in a directory name cannot become a query.
DATABASE_URL = URL.create("sqlite", database=str(DB_PATH))

# ---------- CORS ----------
# Dev: Vite (:5173) and CRA/Next (:3000).
# In production, put your real domain(s) here.
CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# ---------- Cover uploads ----------
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024   # 5 MB
MAX_COVER_PIXELS = 20_000_000

# URL prefix under which MEDIA_DIR is served by StaticFiles in main.py
MEDIA_URL_PREFIX = "/media"
COVERS_URL_PREFIX = f"{MEDIA_URL_PREFIX}/covers"
ICONS_URL_PREFIX = f"{MEDIA_URL_PREFIX}/icons"
COPY_PHOTOS_URL_PREFIX = f"{MEDIA_URL_PREFIX}/copies"
