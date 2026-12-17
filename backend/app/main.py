from contextlib import asynccontextmanager
from time import perf_counter
from uuid import uuid4
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.responses import PlainTextResponse

import httpx
from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from .core.database import criar_engine, criar_session_factory, SessionDep
from fastapi.middleware.cors import CORSMiddleware

from .core.config import get_settings
from .routers.auth import router as auth_router
from .routers.roteiros import router as roteiros_router
from .routers.telemetria import router as telemetria_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    if len(get_settings().jwt_secret) < 32:
        raise RuntimeError("Configure JWT_SECRET com pelo menos 32 caracteres aleatórios.")
    app.state.engine = criar_engine()
    app.state.session_factory = criar_session_factory(app.state.engine)
    app.state.http_client = httpx.AsyncClient(timeout=httpx.Timeout(6.0))
    app.state.ready = True
    try:
        yield
    finally:
        await app.state.http_client.aclose()
        await app.state.engine.dispose()
        app.state.ready = False


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="API assíncrona para planejamento de viagens no Brasil.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Process-Time", "X-Request-ID"],
)
app.include_router(roteiros_router)
app.include_router(auth_router)
app.include_router(telemetria_router)


@app.middleware("http")
async def observabilidade(request, call_next):
    inicio = perf_counter()
    response = await call_next(request)
    response.headers["X-Process-Time"] = f"{(perf_counter() - inicio) * 1000:.2f}ms"
    response.headers["X-Request-ID"] = request.headers.get("X-Request-ID", uuid4().hex)
    return response


@app.get("/healthz", tags=["Operação"])
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/readyz", tags=["Operação"])
async def readyz(db: SessionDep) -> dict[str, str]:
    try:
        await db.execute(text("SELECT 1"))
    except SQLAlchemyError as error:
        raise HTTPException(503, "Banco indisponível") from error
    return {"status": "ready"}


@app.get("/metrics", include_in_schema=False, response_class=PlainTextResponse)
async def metrics_root(db: SessionDep):
    from .routers.telemetria import metrics

    return await metrics(db)


# Produção: o mesmo domínio serve o frontend compilado e a API.
_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=str(_dist), html=True), name="frontend")
