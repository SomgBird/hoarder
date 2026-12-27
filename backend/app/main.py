import asyncio
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.backup.recovery import prepare_storage
from app.backup.service import Backups
from app.backup.upgrade import initialize
from app.storage import CollectionAccess, CollectionMiddleware, ensure_media, own_collection
from app.database import engine
from app.config import CORS_ORIGINS, MEDIA_DIR, MEDIA_URL_PREFIX
from app.errors import register_exception_handlers
from app.routers import articles, backups, custom_pages, franchise_pages, items, media, reference, tracker


@asynccontextmanager
async def lifespan(app: FastAPI):
    root = Path(engine.url.database).parent
    with own_collection(root):
        prepare_storage(root)
        ensure_media(root)
        app.state.access = CollectionAccess()
        app.state.backups = Backups(root, engine, app.state.access)
        try:
            initialize(app.state.backups)
            cleanup = asyncio.create_task(app.state.backups.clean_expired())
            try:
                yield
            finally:
                cleanup.cancel()
                with suppress(asyncio.CancelledError):
                    await cleanup
        finally:
            engine.dispose()


app = FastAPI(lifespan=lifespan)
app.add_middleware(CollectionMiddleware)
# The browser blocks cross-origin fetches (Vite dev server -> API) unless the API allows
# the origin. Swagger works without this because it is served from the API itself.
# Add your own origin here if you open the frontend from another host/port (e.g. home server).
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Hoarder-Generation"],
)
register_exception_handlers(app)
app.include_router(articles.router)
app.include_router(backups.router)
app.include_router(custom_pages.router)
app.include_router(franchise_pages.router)
app.include_router(items.router)
app.include_router(reference.router)
app.include_router(tracker.router)
app.include_router(media.router)
app.mount(MEDIA_URL_PREFIX, StaticFiles(directory=MEDIA_DIR, check_dir=False), name="media")
