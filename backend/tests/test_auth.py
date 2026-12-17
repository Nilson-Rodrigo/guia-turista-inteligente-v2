from datetime import datetime, timedelta, timezone

import jwt
from sqlalchemy import select

from backend.app.core.config import get_settings
from backend.app.core.security import verify_password
from backend.app.main import app
from backend.app.models import Usuario

AUTH = "/api/v1/auth"
DATA = {"nome": "Wesley Teste", "email": "wesley@example.com", "senha": "senha-segura-123"}
ROTEIRO = {"origem_cidade": "Recife", "origem_uf": "PE", "destino_cidade": "Salvador", "destino_uf": "BA"}


def bearer(response):
    assert response.status_code in (200, 201), response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}


def test_cadastro_login_e_hash(client):
    r = client.post(AUTH + "/register", json=DATA)
    assert r.status_code == 201, r.text
    assert "senha" not in r.json()["usuario"] and "senha_hash" not in r.json()["usuario"]
    async def check():
        async with app.state.session_factory() as db:
            user = await db.scalar(select(Usuario).where(Usuario.email == DATA["email"]))
            assert user.senha_hash.startswith("$argon2id$")
            assert user.senha_hash != DATA["senha"]
            assert verify_password(DATA["senha"], user.senha_hash)
    client.portal.call(check)
    assert client.get(AUTH + "/me", headers=bearer(r)).json()["email"] == DATA["email"]
    assert client.post(AUTH + "/register", json=DATA).status_code == 409
    assert client.post(AUTH + "/login", json={"email": DATA["email"], "senha": "errada"}).status_code == 401
    assert client.post(AUTH + "/login", json={"email": DATA["email"], "senha": DATA["senha"]}).status_code == 200
    assert client.post(AUTH + "/token", data={"username": DATA["email"], "password": DATA["senha"]}).status_code == 200


def test_invalid_profile(client):
    assert client.post(AUTH + "/register", json={**DATA, "email": "invalid"}).status_code == 422
    assert client.post(AUTH + "/register", json={**DATA, "senha": "short"}).status_code == 422


def test_rejeita_id_publico_token_adulterado_e_revoga(client):
    r = client.post(AUTH + "/demo")
    headers = bearer(r)
    assert client.get(AUTH + "/me", headers={"X-User-Id": r.json()["usuario"]["id"]}).status_code == 401
    token = r.json()["access_token"]
    assert client.get(AUTH + "/me", headers={"Authorization": "Bearer " + token.rsplit(".", 1)[0] + ".fake"}).status_code == 401
    assert client.post(AUTH + "/logout", headers=headers).status_code == 204
    assert client.get(AUTH + "/me", headers=headers).status_code == 401


def test_expiracao(client):
    r = client.post(AUTH + "/demo").json()
    claims = jwt.decode(r["access_token"], get_settings().jwt_secret, algorithms=["HS256"])
    claims["exp"] = datetime.now(timezone.utc) - timedelta(seconds=1)
    expired = jwt.encode(claims, get_settings().jwt_secret, algorithm="HS256")
    assert client.get(AUTH + "/me", headers={"Authorization": "Bearer " + expired}).status_code == 401


def test_proprietario_get_patch_delete(client):
    a = bearer(client.post(AUTH + "/register", json=DATA))
    b = bearer(client.post(AUTH + "/demo"))
    r = client.post("/api/v1/roteiros/planejar", json=ROTEIRO, headers=a)
    assert r.status_code == 200, r.text
    path = "/api/v1/roteiros/" + r.json()["id"]
    assert client.get(path, headers=b).status_code == 404
    assert client.patch(path + "/visitas", headers=b, json={"visitas":["0"]}).status_code == 404
    assert client.delete(path, headers=b).status_code == 404
    assert client.get(path, headers=a).status_code == 200
    assert client.get("/api/v1/roteiros", headers=b).json() == []


def test_openapi(client):
    schema = client.get("/openapi.json").json()
    assert schema["components"]["securitySchemes"]["OAuth2PasswordBearer"]["flows"]["password"]["tokenUrl"] == "/api/v1/auth/token"
    assert schema["paths"]["/api/v1/roteiros"]["get"]["security"]
    assert client.get("/docs").status_code == 200
    assert client.get("/readyz").status_code == 200


def test_historico_continua_em_novo_login(client):
    first = bearer(client.post(AUTH + "/register", json=DATA))
    trip = client.post("/api/v1/roteiros/planejar", json=ROTEIRO, headers=first)
    assert trip.status_code == 200, trip.text
    assert client.post(AUTH + "/logout", headers=first).status_code == 204
    second = bearer(client.post(AUTH + "/login", json={"email": DATA["email"], "senha": DATA["senha"]}))
    assert client.get("/api/v1/roteiros", headers=second).json()[0]["id"] == trip.json()["id"]


def test_google_valida_e_reutiliza_conta(client, monkeypatch):
    from backend.app.routers import auth
    monkeypatch.setattr(get_settings(), "google_client_id", "cliente-teste")
    monkeypatch.setattr(auth.id_token, "verify_oauth2_token", lambda *args: {
        "sub": "google-sub-de-teste", "email": "google@example.com", "email_verified": True, "name": "Conta Google"
    })
    payload = {"credential": "google-token-ficticio-somente-testes"}
    a = client.post(AUTH + "/google", json=payload)
    b = client.post(AUTH + "/google", json=payload)
    assert a.status_code == b.status_code == 200
    assert a.json()["usuario"]["id"] == b.json()["usuario"]["id"]
    assert client.get(AUTH + "/me", headers=bearer(b)).json()["nome"] == "Conta Google"
    monkeypatch.setattr(auth.id_token, "verify_oauth2_token", lambda *args: {"sub": "x", "email": "x@example.com", "email_verified": False})
    assert client.post(AUTH + "/google", json=payload).status_code == 401


def test_renovacao_rotaciona_token_e_nega_visitante(client, headers):
    assert client.post(AUTH + "/refresh_token", headers=headers).status_code == 403
    registered = client.post(AUTH + "/register", json=DATA)
    previous = bearer(registered)
    refreshed = client.post(AUTH + "/refresh_token", headers=previous)
    assert refreshed.status_code == 200, refreshed.text
    assert registered.json()["access_token"] != refreshed.json()["access_token"]
    assert client.get(AUTH + "/me", headers=previous).status_code == 401
    assert client.get(AUTH + "/me", headers=bearer(refreshed)).status_code == 200
    assert client.post(AUTH + "/refresh_token", headers=previous).status_code == 401
