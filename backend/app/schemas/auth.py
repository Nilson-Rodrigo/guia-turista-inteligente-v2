from pydantic import BaseModel, ConfigDict, EmailStr, Field


class CadastroRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nome: str = Field(min_length=2, max_length=120, pattern=r"\S")
    email: EmailStr
    senha: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    senha: str = Field(min_length=1, max_length=128)


class GoogleTokenRequest(BaseModel):
    credential: str = Field(min_length=20, max_length=8192)


class UserProfile(BaseModel):
    id: str
    nome: str
    email: str | None = None
    foto: str = ""
    visitante: bool = False
    model_config = ConfigDict(from_attributes=True)


class LoginResponse(BaseModel):
    usuario: UserProfile
    access_token: str
    token_type: str = "bearer"
    expires_in: int
