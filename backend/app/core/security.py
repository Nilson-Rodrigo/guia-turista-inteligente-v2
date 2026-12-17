"""JWT assinado e hash Argon2id; o ID do usuário nunca é credencial."""
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import HTTPException
from pwdlib import PasswordHash

from .config import get_settings

password_hash = PasswordHash.recommended()


def get_password_hash(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def token_error() -> HTTPException:
    return HTTPException(401, "Token ausente, inválido ou expirado", headers={"WWW-Authenticate": "Bearer"})


def emitir_token(user_id: str, session_id: str, expires: datetime) -> str:
    return jwt.encode(
        {"sub": user_id, "jti": session_id, "iat": datetime.now(timezone.utc), "exp": expires, "iss": "guia-turista"},
        get_settings().jwt_secret,
        algorithm="HS256",
    )


def decodificar_token(token: str) -> dict:
    try:
        return jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"], issuer="guia-turista", options={"require": ["exp", "sub", "jti", "iat", "iss"]})
    except jwt.InvalidTokenError as error:
        raise token_error() from error


def validade_token(visitante: bool) -> timedelta:
    return timedelta(hours=2) if visitante else timedelta(minutes=get_settings().access_token_expire_minutes)
