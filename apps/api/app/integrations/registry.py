"""In-memory registry for optional provider adapters.

This registry deliberately does not load credentials or perform network calls at
import time. Concrete adapters are registered by application startup after their
configuration and authorization state have been validated.
"""
from app.integrations.base import (
    IntegrationCapability,
    IntegrationError,
    IntegrationHealth,
    IntegrationStatus,
    ProviderAdapter,
)


class IntegrationRegistry:
    def __init__(self) -> None:
        self._adapters: dict[str, ProviderAdapter] = {}

    def register(self, adapter: ProviderAdapter) -> None:
        key = adapter.provider_key.strip().lower()
        if not key:
            raise ValueError("provider_key must not be empty")
        if key in self._adapters:
            raise ValueError(f"provider already registered: {key}")
        self._adapters[key] = adapter

    def get(self, provider: str) -> ProviderAdapter:
        key = provider.strip().lower()
        adapter = self._adapters.get(key)
        if adapter is None:
            raise IntegrationError(
                "provider_not_configured",
                f"Integration provider is not configured: {key}",
            )
        return adapter

    def capabilities(self, provider: str) -> set[IntegrationCapability]:
        return self.get(provider).get_capabilities()

    async def health(self, provider: str) -> IntegrationHealth:
        adapter = self.get(provider)
        result = await adapter.health_check()
        if result.provider.strip().lower() != adapter.provider_key.strip().lower():
            raise IntegrationError(
                "invalid_health_response",
                "Provider health response does not match the registered adapter.",
            )
        return result

    def providers(self) -> list[str]:
        return sorted(self._adapters)
