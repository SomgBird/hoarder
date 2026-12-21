"""HTTP transport for one local collection's backup workspace."""
import anyio
from fastapi import APIRouter, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, StrictBool
from starlette.concurrency import run_in_threadpool

from app.backup.archive import InvalidBackup, Mode, check_limits
from app.backup.service import Backups, Download, Preview, Receipt, RestoreStatus
from app.errors import AppError, ConflictError

router = APIRouter(prefix="/backups", tags=["backups"])


class RestoreRequest(BaseModel):
    token: str


class Confirmation(RestoreRequest):
    acknowledge: StrictBool


@router.post("/export/{mode}")
def export(request: Request, mode: Mode) -> Download:
    service: Backups = request.app.state.backups
    with service.operation():
        return service.create(mode)


class ArchiveResponse(FileResponse):
    def __init__(self, service: Backups, download: Download):
        self.service = service
        self.download = download
        super().__init__(service.export / download.filename, filename=download.filename,
                         media_type="application/zip", headers={"Cache-Control": "no-store"})

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            try:
                await run_in_threadpool(self.service.clear_download)
            finally:
                self.service.lock.release()


@router.get("/download/{token}", response_class=FileResponse, responses={
    200: {"content": {"application/zip": {"schema": {"type": "string", "format": "binary"}}}},
})
def download(request: Request, token: str):
    service: Backups = request.app.state.backups
    if not service.lock.acquire(blocking=False):
        raise ConflictError("Finish the current backup operation first.")
    try:
        service.expire()
        if not service.download or service.download.token != token:
            raise ConflictError("This download expired. Create a new backup.")
        return ArchiveResponse(service, service.download)
    except BaseException:
        service.lock.release()
        raise


@router.post("/preview", openapi_extra={"requestBody": {"required": True, "content": {
    "application/zip": {"schema": {"type": "string", "format": "binary"}},
}}})
async def preview(request: Request) -> Preview:
    if request.headers.get("content-type") != "application/zip":
        raise InvalidBackup()
    service: Backups = request.app.state.backups
    with service.operation():
        size = 0
        try:
            with anyio.fail_after(900):
                async with await anyio.open_file(service.upload, "wb") as output:
                    async for chunk in request.stream():
                        size += len(chunk)
                        check_limits(size, 0)
                        await output.write(chunk)
            return await run_in_threadpool(service.inspect)
        except TimeoutError as error:
            raise AppError("Upload timed out. Choose the file and retry.", code="backup_timeout") from error
        finally:
            service.upload.unlink(missing_ok=True)


@router.delete("/preview/{token}", status_code=204)
def cancel(request: Request, token: str):
    service: Backups = request.app.state.backups
    with service.operation():
        service.cancel(token)


@router.post("/restore")
def restore(request: Request, confirmation: Confirmation) -> Receipt:
    service: Backups = request.app.state.backups
    with service.operation():
        return service.apply(confirmation.token, acknowledge=confirmation.acknowledge)


@router.get("/last")
def last_restore(request: Request) -> Receipt | None:
    service: Backups = request.app.state.backups
    # The receipt is published with a single rename. Readers need no staging lock.
    return service.last()


@router.post("/status")
def restore_status(request: Request, query: RestoreRequest) -> RestoreStatus:
    service: Backups = request.app.state.backups
    return service.status(query.token)
