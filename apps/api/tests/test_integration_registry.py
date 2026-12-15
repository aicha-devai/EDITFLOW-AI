import pytest

from app.integrations.base import (
    IntegrationCapability,
    IntegrationError,
    IntegrationHealth,
    IntegrationStatus,
)
from app.integrations.registry import IntegrationRegistry


class FakeAdapter:
    provider_key = "demo"

    async def health_check(self):
        return IntegrationHealth(
            provider="demo",
            status=IntegrationStatus.CONFIGURED,
        )

    def get_capabilities(self):
        return {IntegrationCapability.RESEARCH}


@pytest.mark.asyncio
async def test_registry_registers_and_lists_provider():
    registry = IntegrationRegistry()
    registry.register(FakeAdapter())

    assert registry.providers() == ["demo"]
    assert registry.capabilities("DEMO") == {IntegrationCapability.RESEARCH}


@pytest.mark.asyncio
async def test_registry_checks_provider_health():
    registry = IntegrationRegistry()
    registry.register(FakeAdapter())

    result = await registry.health("demo")

    assert result.status is IntegrationStatus.CONFIGURED


def test_registry_rejects_duplicate_provider():
    registry = IntegrationRegistry()
    registry.register(FakeAdapter())

    with pytest.raises(ValueError, match="already registered"):
        registry.register(FakeAdapter())


def test_registry_reports_missing_provider_without_failing_core_imports():
    registry = IntegrationRegistry()

    with pytest.raises(IntegrationError) as exc:
        registry.get("canva")

    assert exc.value.code == "provider_not_configured"
