"""Cada teste usa um banco isolado (SQLite rápido, PostgreSQL opt-in)."""
import asyncio
import os

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app.core.config import get_settings
from backend.app.core.database import criar_engine
from backend.app.core.circuit_breaker import providers_breakers
from backend.app.main import app
from backend.app.models import Base


@pytest.fixture(scope="session")
def postgres_url():
    # Somente banco descartável, nunca apontar para produção.
    if os.getenv("TEST_POSTGRES") == "1":
        from testcontainers.postgres import PostgresContainer
        with PostgresContainer("postgres:16", driver="psycopg") as postgres:
            yield postgres.get_connection_url()
    else:
        yield os.getenv("TEST_DATABASE_URL")


@pytest.fixture
def client(tmp_path, monkeypatch, postgres_url):
    for key in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"):
        monkeypatch.delenv(key, raising=False)
    settings = get_settings()
    monkeypatch.setattr(settings, "database_url", postgres_url or f"sqlite+aiosqlite:///{tmp_path / 'test.db'}")
    monkeypatch.setattr(settings, "jwt_secret", "segredo-exclusivo-de-testes-32-caracteres")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    for breaker in providers_breakers.values():
        breaker.record_success()

    async def reset(create=True):
        engine = criar_engine()
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)
            if create:
                await connection.run_sync(Base.metadata.create_all)
        await engine.dispose()

    asyncio.run(reset())

    def provider(req):
        if "geocoding" in str(req.url):
            city = req.url.params["name"]
            return httpx.Response(200, json={"results": [{"name": city, "admin1": "Pernambuco" if city == "Recife" else "Bahia", "latitude": -8, "longitude": -35}]})
        if "forecast" in str(req.url):
            return httpx.Response(200, json={"current": {"temperature_2m": 28, "relative_humidity_2m": 70, "wind_speed_10m": 12}})
        if "elevation" in str(req.url):
            return httpx.Response(200, json={"elevation": [100, 200]})
        return httpx.Response(200, json={"routes": [{"distance": 800000, "duration": 36000, "geometry": {"coordinates": [[-35, -8], [-38, -13]]}}]})

    try:
        with TestClient(app) as c:
            original = app.state.http_client
            app.state.http_client = httpx.AsyncClient(transport=httpx.MockTransport(provider))
            try:
                yield c
            finally:
                c.portal.call(app.state.http_client.aclose)
                app.state.http_client = original
    finally:
        asyncio.run(reset(create=False))


@pytest.fixture
def headers(client):
    result = client.post("/api/v1/auth/demo")
    assert result.status_code == 200, result.text
    return {"Authorization": f"Bearer {result.json()['access_token']}"}
