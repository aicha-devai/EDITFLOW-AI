"""Provider-neutral contracts for optional external integrations.

Adapters must keep provider-specific payloads and credentials behind this boundary.
Core editing and rendering must never depend on an integration being configured.
"""
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, Protocol


class IntegrationStatus(StrEnum):
    CONFIGURED = "configured"
    DISCONNECTED = "disconnected"
    UNSUPPORTED = "unsupported"
    UNAVAILABLE = "unavailable"


class IntegrationCapability(StrEnum):
    RESEARCH = "research"
    DESIGN_CREATE = "design_create"
    ANALYTICS_READ = "analytics_read"
    PUBLISH_PREPARE = "publish_prepare"
    PUBLISH_SCHEDULE = "publish_schedule"


@dataclass(frozen=True, slots=True)
class IntegrationHealth:
    provider: str
    status: IntegrationStatus
    message: str = ""
    checked_at: str | None = None


@dataclass(frozen=True, slots=True)
class IntegrationResult:
    provider: str
    capability: IntegrationCapability
    status: str
    data: dict[str, Any] = field(default_factory=dict)
    external_id: str | None = None
    message: str = ""


class IntegrationError(Exception):
    """Normalized provider error safe to expose after sensitive data is redacted."""

    def __init__(
        self,
        code: str,
        message: str,
        *,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.retryable = retryable


class ProviderAdapter(Protocol):
    """Minimal contract implemented by a concrete provider adapter."""

    provider_key: str

    async def health_check(self) -> IntegrationHealth:
        ...

    def get_capabilities(self) -> set[IntegrationCapability]:
        ...
