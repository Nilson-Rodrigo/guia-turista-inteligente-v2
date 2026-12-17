from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Longitude = Annotated[float, Field(ge=-180, le=180)]
Latitude = Annotated[float, Field(ge=-90, le=90)]
Ponto = tuple[Longitude, Latitude]


class GeometriaRequest(BaseModel):
    geometria: list[Ponto] = Field(min_length=1, max_length=100_000)


class GpxRequest(GeometriaRequest):
    origem: str = Field(default="Origem", max_length=100)
    destino: str = Field(default="Destino", max_length=100)


class VisitasRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    visitas: list[Annotated[str, Field(max_length=100)]] = Field(max_length=1000)


class RoteiroCompartilhado(BaseModel):
    origem: str = Field(default="Origem", max_length=100)
    destino: str = Field(default="Destino", max_length=100)


class CompartilharRequest(BaseModel):
    canal: Literal["whatsapp"] = "whatsapp"
    roteiro: RoteiroCompartilhado = Field(default_factory=RoteiroCompartilhado)


class CompartilharResponse(BaseModel):
    canal: str
    link: str


class FiltroPagina(BaseModel):
    model_config = ConfigDict(extra="forbid")
    offset: int = Field(default=0, ge=0)
    limit: int = Field(default=100, ge=1, le=100)
