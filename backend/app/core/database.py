"""Engine assíncrono e uma sessão SQLAlchemy por requisição."""
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from .config import get_settings


def database_url() -> str:
    settings = get_settings()
    url = settings.database_url or settings.postgres_url
    if not url:
        raise RuntimeError("Configure DATABASE_URL ou POSTGRES_URL.")
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url.removeprefix("postgres://")
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


def criar_engine():
    return create_async_engine(database_url(), pool_pre_ping=True)


def criar_session_factory(engine):
    return async_sessionmaker(engine, expire_on_commit=False)


async def get_db(request: Request) -> AsyncIterator[AsyncSession]:
    async with request.app.state.session_factory() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_db)]
