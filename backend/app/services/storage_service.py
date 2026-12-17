"""Repositório de roteiros. Todas as operações privadas filtram o proprietário."""
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Roteiro


async def salvar_roteiro(db: AsyncSession, user_id: str, roteiro: dict) -> None:
    db.add(Roteiro(id=roteiro["id"], usuario_id=user_id, origem=roteiro["origem"], destino=roteiro["destino"], dados=roteiro))
    await db.commit()


async def listar_roteiros(db: AsyncSession, user_id: str, offset: int = 0, limit: int = 100) -> list[dict]:
    result = await db.scalars(select(Roteiro).where(Roteiro.usuario_id == user_id).order_by(Roteiro.criado_em.desc(), Roteiro.id).offset(offset).limit(limit))
    return [r.dados for r in result]


async def buscar_roteiro(db: AsyncSession, user_id: str, roteiro_id: str, bloquear=False) -> Roteiro | None:
    query = select(Roteiro).where(Roteiro.usuario_id == user_id, Roteiro.id == roteiro_id)
    if bloquear:
        query = query.with_for_update()
    return await db.scalar(query)


async def remover_roteiro(db: AsyncSession, user_id: str, roteiro_id: str) -> bool:
    item = await buscar_roteiro(db, user_id, roteiro_id, bloquear=True)
    if item is None:
        return False
    await db.delete(item)
    await db.commit()
    return True


async def atualizar_visitas(db: AsyncSession, user_id: str, roteiro_id: str, visitas: list[str]) -> dict | None:
    item = await buscar_roteiro(db, user_id, roteiro_id, bloquear=True)
    if item is None:
        return None
    validos = {str(a["id"]) for a in item.dados.get("atrativos", [])}
    item.dados = {**item.dados, "visitas": list(dict.fromkeys(v for v in visitas if v in validos))}
    await db.commit()
    return item.dados


async def total_roteiros(db: AsyncSession) -> int:
    return (await db.scalar(select(func.count()).select_from(Roteiro))) or 0
