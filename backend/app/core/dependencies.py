from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select, func

from ..models import Sessao, Usuario
from .database import SessionDep
from .security import decodificar_token, token_error

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", refreshUrl="/api/v1/auth/refresh_token", auto_error=False)


async def obter_sessao(db: SessionDep, token: Annotated[str | None, Depends(oauth2_scheme)]) -> Sessao:
    if not token:
        raise token_error()
    claims = decodificar_token(token)
    session = await db.scalar(select(Sessao).where(Sessao.id == claims["jti"], Sessao.usuario_id == claims["sub"], Sessao.expira_em > func.now()))
    if session is None:
        raise token_error()
    return session


CurrentSession = Annotated[Sessao, Depends(obter_sessao)]


async def obter_usuario(db: SessionDep, sessao: CurrentSession) -> Usuario:
    usuario = await db.get(Usuario, sessao.usuario_id)
    if usuario is None:
        raise token_error()
    return usuario


CurrentUser = Annotated[Usuario, Depends(obter_usuario)]


def obter_http_client(request: Request):
    return request.app.state.http_client
