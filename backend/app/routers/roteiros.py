from uuid import uuid4
from typing import Annotated

import asyncio
import hashlib

import httpx
from fastapi import Depends, APIRouter, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from fastapi.responses import Response

from ..core.concurrency import active_requests, request_lock
from ..core.config import get_settings
from ..core.database import SessionDep
from ..schemas.operacoes import CompartilharRequest, CompartilharResponse, GeometriaRequest, GpxRequest, VisitasRequest, FiltroPagina
from ..schemas.guia import GuiaStreamRequest
from ..schemas.mapa import MapaRotaResponse
from ..schemas.viagem_avancada import CustosRequest, CustosResponse, MapaRotaRequest
from ..schemas.roteiros import RoteiroRequest, RoteiroResponse
from ..services.custos_service import calcular_custos
from ..services.altimetria_service import obter_altimetria
from ..services.gemini_service import gerar_guia_stream
from ..services.gpx_service import gerar_gpx
from ..services.clima_service import buscar_coordenadas, obter_clima
from ..services.rota_service import obter_percurso, obter_rota_com_geometria
from ..services.share import criar_link_compartilhamento
from ..services.storage_service import listar_roteiros, remover_roteiro, salvar_roteiro, buscar_roteiro, atualizar_visitas

from ..core.dependencies import CurrentUser, obter_usuario, obter_http_client
from ..core.catalogo import catalogo, DESTINOS

router = APIRouter(dependencies=[Depends(obter_usuario)], prefix="/api/v1/roteiros", tags=["Roteiros"], responses={401: {"description": "Token ausente ou inválido"}, 404: {"description": "Recurso não encontrado ou pertence a outro usuário"}})


@router.post("/compartilhar", response_model=CompartilharResponse, summary="Cria link de compartilhamento")
async def compartilhar(payload: CompartilharRequest):
    return {"canal": payload.canal, "link": criar_link_compartilhamento(payload.roteiro.model_dump(), payload.canal)}


@router.post("/exportar/gpx", summary="Exporta a geometria como GPX 1.1", responses={200: {"content": {"application/gpx+xml": {}}}})
async def exportar_gpx(payload: GpxRequest) -> Response:
    conteudo = gerar_gpx(payload.origem, payload.destino, payload.geometria)
    return Response(content=conteudo, media_type="application/gpx+xml", headers={"Content-Disposition": "attachment; filename=roteiro.gpx"})


@router.post("/custos", response_model=CustosResponse, summary="Calcula custos e rateio")
async def custos(payload: CustosRequest) -> CustosResponse:
    return CustosResponse(**calcular_custos(payload))


@router.post("/mapa-rota", response_model=MapaRotaResponse, summary="Retorna geometria, relevo e paradas")
async def mapa_rota(payload: MapaRotaRequest, request: Request, client: httpx.AsyncClient = Depends(obter_http_client)) -> MapaRotaResponse:
    client: httpx.AsyncClient = request.app.state.http_client
    rota = await obter_rota_com_geometria(client, payload)
    rota["altimetria"] = await obter_altimetria(client, rota["geometria"])
    return MapaRotaResponse(**rota)


@router.post("/stream-guia", summary="Gera o guia turístico por SSE")
async def stream_guia(
    payload: GuiaStreamRequest,
    request: Request,
) -> StreamingResponse:

    async def eventos():
        async for evento in gerar_guia_stream(
            payload.destino,
            payload.dias_estadia,
            payload.estilo_viagem,
            get_settings().gemini_api_key,
            payload.clima_info, payload.atrativos, payload.gastronomia,
        ):
            if await request.is_disconnected():
                break
            yield evento

    return StreamingResponse(
        eventos(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/planejar", response_model=RoteiroResponse, summary="Planeja um roteiro")
async def planejar_roteiro(
    payload: RoteiroRequest,
    request: Request,
    usuario: CurrentUser,
    db: SessionDep,
    client: httpx.AsyncClient = Depends(obter_http_client),
) -> RoteiroResponse:
    """Consulta geocodificação, clima e rota em estágios concorrentes."""
    request_key = hashlib.sha256(
        f"{usuario.id}:{payload.model_dump_json()}".encode()
    ).hexdigest()
    async with request_lock:
        if request_key in active_requests:
            raise HTTPException(status_code=409, detail="Planejamento já está em andamento")
        active_requests.add(request_key)
    client: httpx.AsyncClient = request.app.state.http_client
    try:
        if await request.is_disconnected():
            raise HTTPException(499, "Cliente desconectado")
        origem, destino = await asyncio.gather(
            buscar_coordenadas(client, payload.origem_cidade, payload.origem_uf),
            buscar_coordenadas(client, payload.destino_cidade, payload.destino_uf),
        )
        if await request.is_disconnected():
            raise HTTPException(499, "Cliente desconectado")
        clima, percurso = await asyncio.gather(
            obter_clima(client, destino["latitude"], destino["longitude"]),
            obter_percurso(client, origem, destino),
        )
        roteiro = RoteiroResponse(
            id=uuid4().hex,
            origem=f"{payload.origem_cidade} - {payload.origem_uf}",
            destino=f"{payload.destino_cidade} - {payload.destino_uf}",
            origem_coordenadas=[origem["latitude"], origem["longitude"]],
            destino_coordenadas=[destino["latitude"], destino["longitude"]],
            clima=clima,
            percurso=percurso,
            guia_status="provider-ready",
            dias_estadia=payload.dias_estadia, estilo_viagem=payload.estilo_viagem,
            atrativos=[{"id": str(i), "nome": n} for i,n in enumerate(catalogo(payload.destino_cidade,payload.destino_uf).get("atrativos",[]))],
            gastronomia=catalogo(payload.destino_cidade,payload.destino_uf).get("gastronomia",[]),
        )
        if await request.is_disconnected():
            raise HTTPException(499, "Cliente desconectado")
        await salvar_roteiro(db, usuario.id, roteiro.model_dump(mode="json"))
        return roteiro
    finally:
        async with request_lock:
            active_requests.discard(request_key)


@router.get("", response_model=list[RoteiroResponse], summary="Lista os roteiros do usuário")
async def listar_roteiros_usuario(usuario: CurrentUser, db: SessionDep, filtro: Annotated[FiltroPagina, Query()]):
    return await listar_roteiros(db, usuario.id, filtro.offset, filtro.limit)


@router.get("/destinos")
async def destinos():
    return DESTINOS


@router.get("/{roteiro_id}", response_model=RoteiroResponse, summary="Consulta um roteiro próprio")
async def consultar_roteiro(roteiro_id: str, usuario: CurrentUser, db: SessionDep):
    item = await buscar_roteiro(db, usuario.id, roteiro_id)
    if item is None:
        raise HTTPException(404, "Roteiro não encontrado")
    return item.dados


@router.delete("/{roteiro_id}", status_code=status.HTTP_204_NO_CONTENT)
async def deletar_roteiro(roteiro_id: str, usuario: CurrentUser, db: SessionDep) -> None:
    if not await remover_roteiro(db, usuario.id, roteiro_id):
        raise HTTPException(404, "Roteiro não encontrado")


@router.patch("/{roteiro_id}/visitas", response_model=RoteiroResponse)
async def visitas(roteiro_id: str, payload: VisitasRequest, usuario: CurrentUser, db: SessionDep):
    result = await atualizar_visitas(db, usuario.id, roteiro_id, payload.visitas)
    if result is None:
        raise HTTPException(404, "Roteiro não encontrado")
    return result


@router.post("/altimetria")
async def altimetria_extra(payload: GeometriaRequest, request: Request):
    return await obter_altimetria(request.app.state.http_client, payload.geometria)
