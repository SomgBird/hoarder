"""Titles, languages, credits, barcodes, and owned copy schemas."""
from datetime import date
from typing import Annotated, List, Literal, Optional
from uuid import UUID

from pydantic import ConfigDict, Field as PField, model_validator

from .base import NonBlank, _Read, _Strict
from .catalog import DigitalCopyEvidence, DigitalEntitlement, Text
from .inventory import InventoryRead, InventoryWrite
from .service_events import ServiceEventRead, ServiceEventWrite
from .test_events import TestEventRead, TestEventWrite
from .reference import (
    AuthorRead,
    AuthorRoleRead,
    BarcodeTypeRead,
    CompanyRead,
    CompanyRoleRead,
    ConditionTypeRead,
    LanguageRead,
)


class TitleRead(_Read):
    id: int
    title_text: str
    short_text: str | None = None
    language: Optional[LanguageRead] = None


class TitleCreate(_Strict):
    title_text: NonBlank
    short_text: str | None = None
    language_code: str


class ItemLanguageRead(_Read):
    language: LanguageRead
    ui: bool | None = None
    text: bool | None = None
    voice: bool | None = None


class ItemLanguageCreate(_Strict):
    language_code: str
    ui: bool | None = None
    text: bool | None = None
    voice: bool | None = None


class AuthorCreditRead(_Read):
    author: AuthorRead
    role: AuthorRoleRead
    involvement_date: date | None = None
    comments: str | None = None


class AuthorCreditCreate(_Strict):
    # Publish the same exclusive choice enforced by the validator below so
    # generated clients can reject missing or conflicting references too.
    model_config = ConfigDict(json_schema_extra={
        "oneOf": [
            {"required": ["author_id"], "properties": {
                "author_id": {"type": "integer"}, "author_name": {"type": "null"},
            }},
            {"required": ["author_name"], "properties": {
                "author_name": {"type": "string"}, "author_id": {"type": "null"},
            }},
        ],
    })

    # An id selects an existing person; a name explicitly creates a new one.
    author_id: int | None = PField(default=None, ge=1)
    author_name: NonBlank | None = None
    role_name: NonBlank
    involvement_date: date | None = None
    comments: str | None = None

    @model_validator(mode="after")
    def _exactly_one_author_ref(self):
        if (self.author_id is None) == (self.author_name is None):
            raise ValueError("provide exactly one of author_id or author_name")
        return self


class CompanyCreditRead(_Read):
    company: CompanyRead
    role: CompanyRoleRead
    involvement_date: date | None = None
    comments: str | None = None


class CompanyCreditCreate(_Strict):
    model_config = ConfigDict(json_schema_extra={
        "oneOf": [
            {"required": ["company_id"], "properties": {
                "company_id": {"type": "integer"}, "company_name": {"type": "null"},
            }},
            {"required": ["company_name"], "properties": {
                "company_name": {"type": "string"}, "company_id": {"type": "null"},
            }},
        ],
    })

    company_id: int | None = PField(default=None, ge=1)
    company_name: NonBlank | None = None
    role_name: NonBlank
    involvement_date: date | None = None
    comments: str | None = None

    @model_validator(mode="after")
    def _exactly_one_company_ref(self):
        if (self.company_id is None) == (self.company_name is None):
            raise ValueError("provide exactly one of company_id or company_name")
        return self


class BarcodeRead(_Read):
    id: int
    code: str
    barcode_type: Optional[BarcodeTypeRead] = None


class BarcodeCreate(_Strict):
    code: str
    barcode_type_id: int | None = None


class ConditionRead(_Read):
    condition_type: Optional[ConditionTypeRead] = None
    notes: str | None = None


class CopyPhotoRead(_Read):
    id: int
    file_path: str
    name: str | None = None
    description: str | None = None
    inventory_id: UUID | None = None


CopyCompleteness = Literal["complete", "incomplete"]
UnitSerial = Annotated[str, PField(max_length=256, pattern=r"^[^\r\n\x00]*[^\s\x00][^\r\n\x00]*$")]


class FirmwareObservation(_Strict):
    id: UUID
    value: Text
    source_id: UUID


class FirmwareResolution(_Strict):
    chosen: Text
    reviewed: list[FirmwareObservation] = PField(min_length=2)


class FirmwareEvidence(FirmwareObservation):
    status: Literal["accepted", "disputed", "superseded"]


class OwnedCopyRead(_Read):
    edition_id: int | None = None
    firmware_evidence: list[FirmwareEvidence] = PField(default_factory=list)
    firmware_conflicts: list[FirmwareObservation] = PField(default_factory=list)
    id: int
    unit_serial: UnitSerial | None = None
    installed_firmware: Text | None = None
    digital_entitlement: DigitalEntitlement | None = None
    digital_evidence: DigitalCopyEvidence | None = None
    notes: str | None = None
    condition: Optional[ConditionRead] = None
    completeness: CopyCompleteness | None = None
    photos: List[CopyPhotoRead]
    inventory: list[InventoryRead] = PField(default_factory=list)
    service_events: list[ServiceEventRead] = PField(default_factory=list)
    test_events: list[TestEventRead] = PField(default_factory=list)


class OwnedCopyWrite(_Strict):
    firmware_resolution: FirmwareResolution | None = None
    unit_serial: UnitSerial | None = None
    installed_firmware: Text | None = None
    digital_entitlement: DigitalEntitlement | None = None
    digital_evidence: DigitalCopyEvidence | None = None
    condition_type_id: int | None = PField(default=None, ge=1)
    condition_notes: str | None = None
    completeness: CopyCompleteness | None = None
    notes: str | None = None
    inventory: list[InventoryWrite] = PField(default_factory=list)
    service_events: list[ServiceEventWrite] = PField(default_factory=list, max_length=100)
    test_events: list[TestEventWrite] = PField(default_factory=list, max_length=100)


class OwnedCopyCreate(OwnedCopyWrite):
    request_id: UUID


PhotoDescription = Annotated[str, PField(max_length=240)]


class CopyPhotoChange(_Strict):
    id: int
    file_path: str
    description: PhotoDescription | None = None
    remove: bool = False


class CopyWithPhotosWrite(OwnedCopyCreate):
    copy_id: int | None = PField(default=None, ge=1)
    changes: list[CopyPhotoChange] = PField(default_factory=list)
    # One description per file, in multipart upload order.
    descriptions: list[PhotoDescription | None] = PField(default_factory=list)
    # Null entries are ordinary copy photos. Omit this list for legacy clients.
    photo_inventory_ids: list[UUID | None] | None = None
