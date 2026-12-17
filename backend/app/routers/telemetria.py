from typing import TypedDict

from fastapi import APIRouter
from fastapi.responses import PlainTextResponse

from ..core.circuit_breaker import providers_breakers
from ..core.concurrency import active_requests
from ..services.storage_service import total_roteiros
from ..core.database import SessionDep

router = APIRouter(prefix="/api/v1/telemetria", tags=["Telemetria"])


class ResumoTelemetria(TypedDict):
    roteiros_gerados: int
    conexoes_ativas: int
    status: str
    circuitos: dict[str, str]


@router.get("/resumo")
async def resumo_telemetria(db: SessionDep) -> ResumoTelemetria:
    total = await total_roteiros(db)
    return {
        "roteiros_gerados": total,
        "conexoes_ativas": len(active_requests),
        "status": "operacional",
        "circuitos": {name: breaker.state for name, breaker in providers_breakers.items()},
    }


@router.get("/metrics", response_class=PlainTextResponse, include_in_schema=False)
async def metrics(db: SessionDep) -> str:
    total = await total_roteiros(db)
    lines = [
        "# HELP guia_roteiros_gerados Total de roteiros persistidos.",
        "# TYPE guia_roteiros_gerados gauge",
        f"guia_roteiros_gerados {total}",
    ]
    for name, breaker in providers_breakers.items():
        lines.extend([
            f"# TYPE guia_circuit_breaker_{name} gauge",
            f"guia_circuit_breaker_{name} {1 if breaker.state == 'open' else 0}",
        ])
    return "\n".join(lines) + "\n"
