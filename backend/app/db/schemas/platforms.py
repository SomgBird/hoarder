"""Explicit platform compatibility, separate from a game's primary platform."""
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Strict

from .base import _Read, _Strict
from .catalog import Positive, Text
from .reference import GamePlatformRead


class PlatformSupportWrite(_Strict):
    id: UUID
    platform_id: Annotated[Positive, Strict()]
    role: Text
    support: Literal["native", "backward", "adapter", "limited", "incompatible", "unknown"]
    restrictions: Text | None = None
    source_id: UUID | None = None


class PlatformSupportRead(PlatformSupportWrite, _Read):
    source_id: UUID
    platform: GamePlatformRead
    source_method: str
    source_locator: str | None
