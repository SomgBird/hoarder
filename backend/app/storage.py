"""Single-process ownership and request quiescence for the local collection."""
from contextlib import contextmanager
import os
from pathlib import Path
from threading import Condition
from uuid import uuid4

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from app.errors import AppError, ConflictError


class StorageBusy(AppError):
    status_code = 503
    code = "storage_busy"

    def __init__(self):
        super().__init__("Collection maintenance is in progress. Try again shortly.")


def ensure_media(root: Path) -> None:
    for directory in ("covers", "icons", "copies"):
        path = root / "media" / directory
        if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
            raise RuntimeError("Managed media directories cannot be links.")
        path.mkdir(parents=True, exist_ok=True)


@contextmanager
def own_collection(root: Path):
    root.mkdir(parents=True, exist_ok=True)
    with (root / ".hoarder.lock").open("a+b") as lock:
        try:
            if os.name == "nt":
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            raise RuntimeError("Cannot lock the collection. Stop other servers or seed commands.") from error
        yield


class CollectionAccess:
    def __init__(self):
        self.generation = uuid4().hex
        self.condition = Condition()
        self.active = 0
        self.busy = False
        self.failed = False

    @contextmanager
    def maintenance(self):
        # Called in a worker thread. Never block the event loop needed by draining requests.
        with self.condition:
            if self.busy or self.failed:
                raise StorageBusy()
            self.busy = True
            self.condition.notify_all()
        try:
            with self.condition:
                if not self.condition.wait_for(lambda: self.active == 0, timeout=30):
                    raise StorageBusy()
            yield
        finally:
            with self.condition:
                self.busy = False

    def enter(self, generation: str | None):
        with self.condition:
            if self.busy or self.failed:
                raise StorageBusy()
            if generation and generation != self.generation:
                raise ConflictError("Collection changed. Copy any unsaved text, then reload Hoarder.",
                                    code="collection_changed")
            self.active += 1

    def leave(self):
        with self.condition:
            self.active -= 1
            self.condition.notify_all()


class CollectionMiddleware:
    """Hold admission through session cleanup and the entire static file response."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"].startswith("/backups/"):
            return await self.app(scope, receive, send)
        access = scope["app"].state.access
        try:
            access.enter(Headers(scope=scope).get("X-Hoarder-Generation"))
        except AppError as error:
            response = JSONResponse(error.to_dict(), status_code=error.status_code)
            return await response(scope, receive, send)

        async def send_current(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Hoarder-Generation"] = access.generation
                headers["Cache-Control"] = "no-store"
                if scope["path"].startswith("/media/"):
                    headers["Content-Security-Policy"] = "sandbox; default-src 'none'"
                    headers["X-Content-Type-Options"] = "nosniff"
            await send(message)

        try:
            await self.app(scope, receive, send_current)
        finally:
            access.leave()
