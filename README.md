# Guia do Turista Inteligente — versão 2.1

Sistema acadêmico de planejamento de viagens (IFPI — Tecnologia em Análise e Desenvolvimento de Sistemas). Baseado na versão 2 original da equipe, atualizado para a entrega de Tópicos Especiais em Programação: schemas, models, autenticação, autorização, PostgreSQL, testes, documentação e preparação do deploy.

**Leia primeiro:** [Plano de implementação](docs/PLANO_IMPLEMENTACAO.md) · [Deploy Guara Cloud](docs/DEPLOY_GUARACLOUD.md) · [Demonstração acadêmica](docs/APRESENTACAO.md) · [Evidências de testes](docs/VALIDACAO.md).

## Rodar localmente (mais fácil: Docker Compose)

Requisitos: Git e Docker Desktop/Engine com Compose. Para desenvolvimento sem contêiner, Python 3.12, Node 24, PostgreSQL 16.

Na raiz:

```bash
cp backend/.env.example backend/.env
python -c "import secrets; print(secrets.token_hex(32))"
```

No Windows PowerShell: `Copy-Item backend/.env.example backend/.env`. Copie o resultado da geração para `JWT_SECRET` em `backend/.env`. Configure opcionalmente `GOOGLE_CLIENT_ID` e `GEMINI_API_KEY` (não use chaves de terceiros).

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f web
```

Abra **http://localhost:8001** (React + FastAPI) e **http://localhost:8001/docs** (Swagger UI).

- PostgreSQL 16: serviço `postgres`, volume `pgdata`, healthcheck; dados sobrevivem a `docker compose down`.
- API: serviço `web`, porta interna 8000, externa 8001, migrações via Alembic antes da inicialização.
- Não use `docker compose down -v` se deseja preservar os dados: ele remove o volume.
- Porta 5432 local em uso? Altere a porta à esquerda do mapeamento no Compose; a porta interna 5432 permanece.

## Desenvolvimento sem Docker para a API/frontend

Tenha um servidor PostgreSQL executando, banco `guia`, usuário com permissão de criar tabelas e DSN configurada em `backend/.env`. Pode subir apenas o banco Docker: `docker compose up -d postgres`.

Terminal 1:

```bash
python -m venv .venv
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements-dev.txt
cd backend
alembic upgrade head
uvicorn app.main:app --reload --port 8001
```

Terminal 2:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Frontend: http://localhost:5173. Backend: http://localhost:8001/docs. O modo desenvolvimento usa CORS limitado às origens configuradas.

## Arquitetura e funcionalidades

- Python/FastAPI, Pydantic, SQLAlchemy assíncrono, Psycopg, PostgreSQL e Alembic.
- React/Vite com Leaflet, GPS, catálogo de destinos, Open-Meteo, OSRM, cálculo de custos/EV, altimetria, GPX, WhatsApp, Gemini SSE, tema, telemetria e histórico de viagens.
- Conta local com e-mail e senha, Google opcional, visitante temporário. JWT Bearer assinado (HS256), expiração, hash Argon2id, sessão revogável no banco, renovação de conta autenticada.
- Roteiros persistidos com relacionamento 1:N com usuários; histórico, detalhes, marcação de visitas e exclusão restritos ao proprietário. Tabelas `usuarios`, `sessoes`, `roteiros` (JSONB para dados variáveis de provedores).
- No deploy, FastAPI serve também o frontend compilado. Um domínio público HTTPS, banco em rede privada.

## API e documentação

Swagger UI: `/docs`; ReDoc: `/redoc`; OpenAPI JSON: `/openapi.json`.

| Método | Endpoint | Acesso |
|---|---|---|
| POST | /api/v1/auth/register | Público; cria conta e token |
| POST | /api/v1/auth/login | Público; JSON |
| POST | /api/v1/auth/token | Público; formulário OAuth2 (Swagger) |
| POST | /api/v1/auth/demo | Público; visitante de 2 h |
| POST | /api/v1/auth/google | Público; exige Client ID configurado |
| GET | /api/v1/auth/config | Configuração pública do Google |
| GET | /api/v1/auth/me | Bearer |
| POST | /api/v1/auth/refresh_token | Bearer de conta ainda válido; rotaciona token |
| POST | /api/v1/auth/logout | Bearer; revoga sessão |
| POST | /api/v1/roteiros/planejar | Bearer; grava antes da resposta |
| GET | /api/v1/roteiros?offset=0&limit=100 | Bearer; lista própria paginada |
| GET | /api/v1/roteiros/{id} | Bearer; apenas próprio |
| PATCH | /api/v1/roteiros/{id}/visitas | Bearer; apenas próprio |
| DELETE | /api/v1/roteiros/{id} | Bearer; apenas próprio |
| GET | /api/v1/roteiros/destinos | Bearer |
| POST | /api/v1/roteiros/custos, /mapa-rota, /altimetria, /stream-guia, /exportar/gpx, /compartilhar | Bearer |
| GET | /healthz, /readyz, /metrics, /api/v1/telemetria/resumo | Operação; métricas agregadas, sem dados de contas |

No Swagger: execute `POST /register` com nome, e-mail e senha de teste. Clique **Authorize**, informe e-mail em username e a senha; deixe client ID/secret vazios. Ou use o token da resposta via header `Authorization: Bearer <token>` no cliente HTTP. O ID do usuário não é credencial.

O código 401 indica credencial inválida/ausente, 403 indica operação proibida (por exemplo, renovar visitante), 404 é usado também ao consultar um roteiro alheio para não revelar sua existência, 409 conflito, 422 entrada inválida.

## Testes

Na raiz com o ambiente virtual ativo:
```bash
python -m pytest -v --cov=backend.app
```
Os testes usam SQLite temporário por padrão. Para validar com o PostgreSQL **descartável** do Testcontainers, mantenha Docker ativo:
```bash
TEST_POSTGRES=1 python -m pytest -v --cov=backend.app
```
PowerShell: `$env:TEST_POSTGRES="1"; python -m pytest -v --cov=backend.app`.

Também pode definir `TEST_DATABASE_URL` para um banco PostgreSQL de testes exclusivo. **Os testes criam e apagam tabelas: nunca use o banco de produção ou o seu histórico real.** Não é necessário ter Gemini nem Google para rodar os testes. O CI verifica o PostgreSQL, migrações e frontend.

```bash
cd frontend
npm ci
npm test
npm run lint
npm run build
```

## Limites e cuidados

- Integrações externas foram preservadas; testes simulam respostas de clima, rota, altimetria e autenticação Google. A publicação deve ser validada ao vivo, com internet e chaves reais.
- O JSON legado não é lido nem importado automaticamente. O banco novo começa vazio; a base de viagens anterior continua no ZIP original. Para dados reais, planejar migração com confirmação de titularidade — o identificador antigo não era uma credencial segura.
- Tokens de conta duram 30 min por padrão e podem ser renovados enquanto válidos; visitante expira após 2 h e não renova. Tokens ficam no `sessionStorage` do navegador; evite scripts não confiáveis. O histórico da conta permanece no banco mesmo após sair/reiniciar.
- Manter uma réplica/worker inicialmente: circuit breakers e deduplicação de requisições continuam em memória.
- Serviço acadêmico: para uso público contínuo, adicionar rate limiting (principalmente cadastro/login/IA), políticas de privacidade/retenção e limpeza de sessões/visitantes expirados, observabilidade e backups. Não existe recuperação de senha nem verificação de e-mail da conta local. Não exponha credenciais.
- O catálogo é limitado, Google/Gemini opcionais, paradas são estimativas de autonomia e pedágios informados manualmente. Sem chave Gemini, há mensagem explícita de indisponibilidade. Não há garantia de latência nem confirmação de infraestrutura de viagem.

## Git

Este ZIP foi fornecido sem a pasta `.git`. O arquivo JSON legado foi omitido também do histórico reconstruído (a entrada original permanece intacta). A entrega inclui um histórico reconstruído com baseline e commits incrementais Conventional Commits (`docs`, `feat`, `fix`, `test`, `build`). Para manter o histórico real da equipe, use os patches de implementação fornecidos no ZIP externo conforme [instruções de integração](docs/DEPLOY_GUARACLOUD.md). Não force push sobre a main.

## Experiência de turismo 2.2
A interface foi reorganizada em descoberta personalizada, planejamento rodoviário,
detalhes do roteiro e passaporte de experiências. Consulte
[Redesign do frontend e pesquisa de referências](docs/REDESIGN_FRONTEND.md)
para conhecer as regras de progresso, decisões visuais e os resultados de testes.
