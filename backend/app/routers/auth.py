from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from fastapi.security import OAuth2PasswordRequestForm
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from ..core.config import get_settings
from ..core.database import SessionDep
from ..core.dependencies import CurrentSession, CurrentUser
from ..core.security import emitir_token, get_password_hash, token_error, validade_token, verify_password
from ..models import Sessao, Usuario, novo_id
from ..schemas.auth import CadastroRequest, GoogleTokenRequest, LoginRequest, LoginResponse, UserProfile

router = APIRouter(prefix="/api/v1/auth", tags=["Autenticação"], responses={401: {"description": "Credenciais ou token inválidos"}, 403: {"description": "Operação não permitida para visitante"}, 409: {"description": "Conta já cadastrada"}})


async def iniciar_sessao(db, usuario: Usuario) -> LoginResponse:
    await db.flush()
    duration = validade_token(usuario.visitante)
    expires = datetime.now(timezone.utc) + duration
    sessao = Sessao(id=novo_id(), usuario_id=usuario.id, expira_em=expires)
    db.add(sessao)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(409, "Conta já cadastrada") from error
    return LoginResponse(usuario=UserProfile.model_validate(usuario), access_token=emitir_token(usuario.id, sessao.id, expires), expires_in=int(duration.total_seconds()))


@router.post("/register", status_code=201, response_model=LoginResponse, summary="Cadastra usuário com senha")
async def cadastrar(payload: CadastroRequest, db: SessionDep) -> LoginResponse:
    email = str(payload.email).lower()
    if await db.scalar(select(Usuario).where(Usuario.email == email)):
        raise HTTPException(409, "E-mail já cadastrado")
    usuario = Usuario(nome=payload.nome.strip(), email=email, senha_hash=await run_in_threadpool(get_password_hash, payload.senha), visitante=False)
    db.add(usuario)
    try:
        return await iniciar_sessao(db, usuario)
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(409, "E-mail já cadastrado") from error


async def autenticar(db, email, password):
    usuario = await db.scalar(select(Usuario).where(Usuario.email == email.lower()))
    if not usuario or not usuario.senha_hash or not await run_in_threadpool(verify_password, password, usuario.senha_hash):
        raise HTTPException(401, "E-mail ou senha inválidos", headers={"WWW-Authenticate": "Bearer"})
    return await iniciar_sessao(db, usuario)


@router.post("/login", response_model=LoginResponse, summary="Login JSON para o frontend")
async def login(payload: LoginRequest, db: SessionDep):
    return await autenticar(db, str(payload.email), payload.senha)


@router.post("/token", response_model=LoginResponse, summary="Login OAuth2 para Swagger UI")
async def token(db: SessionDep, form: OAuth2PasswordRequestForm = Depends()):
    if len(form.username) > 254 or len(form.password) > 128:
        raise token_error()
    return await autenticar(db, form.username, form.password)


@router.post("/demo", response_model=LoginResponse, summary="Sessão temporária de visitante")
async def login_demo(db: SessionDep):
    usuario = Usuario(nome="Viajante Convidado", visitante=True)
    db.add(usuario)
    return await iniciar_sessao(db, usuario)


@router.get("/config", summary="Configuração pública do login Google")
async def config():
    return {"google_client_id": get_settings().google_client_id}


@router.post("/google", response_model=LoginResponse)
async def login_google(payload: GoogleTokenRequest, db: SessionDep):
    settings = get_settings()
    if not settings.google_client_id:
        raise HTTPException(503, "Configure GOOGLE_CLIENT_ID")
    try:
        claims = await run_in_threadpool(id_token.verify_oauth2_token, payload.credential, GoogleRequest(), settings.google_client_id)
    except Exception as error:
        raise token_error() from error
    if not claims.get("sub") or not claims.get("email") or claims.get("email_verified") is not True:
        raise token_error()
    sub, email = str(claims["sub"]), str(claims["email"]).lower()
    usuario = await db.scalar(select(Usuario).where(Usuario.google_sub == sub))
    if usuario is None:
        if await db.scalar(select(Usuario).where(Usuario.email == email)):
            raise HTTPException(409, "E-mail já associado a outra conta")
        usuario = Usuario(nome=str(claims.get("name") or email)[:120], email=email, google_sub=sub, foto=str(claims.get("picture") or ""), visitante=False)
        db.add(usuario)
    try:
        return await iniciar_sessao(db, usuario)
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(409, "Conta já cadastrada") from error


@router.get("/me", response_model=UserProfile)
async def current_user(usuario: CurrentUser):
    return usuario


@router.post("/refresh_token", response_model=LoginResponse, summary="Renova um token ainda válido")
async def renovar(db: SessionDep, usuario: CurrentUser, sessao: CurrentSession):
    if usuario.visitante:
        raise HTTPException(403, "Visitante não pode renovar a sessão de duas horas")
    # A revogação e a sessão substituta entram na mesma transação.
    result = await db.execute(delete(Sessao).where(Sessao.id == sessao.id).returning(Sessao.id))
    if result.scalar_one_or_none() is None:
        raise token_error()
    return await iniciar_sessao(db, usuario)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(db: SessionDep, sessao: CurrentSession) -> None:
    await db.delete(sessao)
    await db.commit()
