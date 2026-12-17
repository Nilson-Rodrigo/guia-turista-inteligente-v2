import asyncio
import json
import httpx
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.core.circuit_breaker import providers_breakers, CircuitBreaker
from backend.app.services.altimetria_service import calcular_perfil
from backend.app.services.custos_service import calcular_custos
from backend.app.schemas.viagem_avancada import CustosRequest

DATA={'origem_cidade':'Recife','origem_uf':'pe','destino_cidade':'Salvador','destino_uf':'ba'}
def test_health(client):assert client.get('/healthz').json()=={'status':'ok'}
def test_requires_session(client):assert client.post('/api/v1/roteiros/planejar',json=DATA).status_code==401
@pytest.mark.parametrize('origin',['http://localhost:5173','http://127.0.0.1:5173','http://localhost:5174','http://127.0.0.1:5174'])
def test_cors_allows_local_frontend_hosts(client,origin):
    response=client.get('/healthz',headers={'Origin':origin})
    assert response.headers.get('access-control-allow-origin')==origin

def test_telemetry_summary_returns_circuit_states(client,headers):
    response=client.get('/api/v1/telemetria/resumo',headers=headers)
    assert response.status_code==200
    assert response.json()['circuitos']['gemini']=='closed'

def test_history_isolation_delete(client,headers):
    r=client.post('/api/v1/roteiros/planejar',json=DATA,headers=headers);assert r.status_code==200,r.text
    trip=r.json();assert trip['origem']=='Recife - PE'
    assert 'X-Process-Time' in r.headers
    assert client.get('/api/v1/roteiros',headers=headers).json()[0]['id']==trip['id']
    other={'Authorization':'Bearer '+client.post('/api/v1/auth/demo').json()['access_token']}
    assert client.get('/api/v1/roteiros',headers=other).json()==[]
    assert client.delete('/api/v1/roteiros/'+trip['id'],headers=other).status_code==404
    assert client.delete('/api/v1/roteiros/'+trip['id'],headers=headers).status_code==204

@pytest.mark.parametrize('uf',['P','ZZ','12'])
def test_invalid_uf(client,headers,uf):assert client.post('/api/v1/roteiros/planejar',headers=headers,json={**DATA,'origem_uf':uf}).status_code==422

def test_costs():
    a=calcular_custos(CustosRequest(distancia_km=120,consumo_medio=12,preco_combustivel=6,passageiros=2,penalizacao_percentual=10))
    assert a['custo_total']==66 and a['custo_por_passageiro']==33
    assert calcular_custos(CustosRequest(distancia_km=120,propulsao='eletrico'))['custo_total']==20

def test_elevation():assert calcular_perfil([100,200,150])['ganho_subida_m']==100

def test_map_gpx_stream(client,headers):
    r=client.post('/api/v1/roteiros/mapa-rota',headers=headers,json={'origem_latitude':-8,'origem_longitude':-35,'destino_latitude':-13,'destino_longitude':-38});assert r.status_code==200,r.text
    assert r.json()['altimetria']['disponivel']
    assert r.json()['altimetria']['elevacoes_m']==[100,200]
    gpx=client.post('/api/v1/roteiros/exportar/gpx',headers=headers,json={'geometria':r.json()['geometria']})
    from xml.etree.ElementTree import fromstring
    assert fromstring(gpx.content).attrib['version']=='1.1'
    stream=client.post('/api/v1/roteiros/stream-guia',headers=headers,json={'destino':'Recife'})
    e=json.loads(stream.text.split('data: ')[1]);assert e['done'] and e['fallback']

def test_visits(client,headers):
    trip=client.post('/api/v1/roteiros/planejar',headers=headers,json=DATA).json()
    r=client.patch('/api/v1/roteiros/'+trip['id']+'/visitas',headers=headers,json={'visitas':['0','invalid']})
    assert r.json()['visitas']==['0']

def test_breaker():
    b=CircuitBreaker(failure_limit=2);b.record_failure();b.record_failure();assert b.state=='open';b.record_success();assert b.state=='closed'

def test_duplicate(client,headers):
    from backend.app.core.concurrency import active_requests
    from backend.app.schemas.roteiros import RoteiroRequest
    import hashlib
    user_id=client.get('/api/v1/auth/me',headers=headers).json()['id']
    key=hashlib.sha256(f"{user_id}:{RoteiroRequest(**DATA).model_dump_json()}".encode()).hexdigest();active_requests.add(key)
    try:assert client.post('/api/v1/roteiros/planejar',headers=headers,json=DATA).status_code==409
    finally:active_requests.discard(key)

def test_persisted_visits_and_pagination(client, headers):
    first = client.post('/api/v1/roteiros/planejar', json=DATA, headers=headers).json()
    second = client.post('/api/v1/roteiros/planejar', json=DATA, headers=headers).json()
    assert first["id"] != second["id"]
    assert len(client.get('/api/v1/roteiros?limit=1', headers=headers).json()) == 1
    assert client.get('/api/v1/roteiros?limit=0', headers=headers).status_code == 422
    path = '/api/v1/roteiros/' + first["id"]
    assert client.get(path, headers=headers).json()["id"] == first["id"]
    assert client.patch(path+'/visitas', headers=headers, json={"visitas":["0"]}).status_code == 200
    assert client.get(path, headers=headers).json()["visitas"] == ["0"]


def test_compartilhamento_e_validacao_geometria(client, headers):
    r = client.post('/api/v1/roteiros/compartilhar', headers=headers, json={'roteiro':{'origem':'Recife','destino':'Salvador'}})
    assert r.status_code == 200 and r.json()['link'].startswith('https://wa.me/')
    assert client.post('/api/v1/roteiros/exportar/gpx', headers=headers, json={'geometria':[[180, 91]]}).status_code == 422
    assert client.post('/api/v1/roteiros/altimetria', headers=headers, json={'geometria':[[0, 0],[1, 1]]}).status_code == 200
    assert client.get('/metrics').headers['content-type'].startswith('text/plain')
