# Guia do Turista Inteligente

![Paisagem rodoviária ilustrativa do Guia do Turista](frontend/public/images/estrada-brasil.webp)

**Do planejamento da viagem ao registro das experiências.**

O Guia do Turista Inteligente é uma aplicação web para descobrir destinos brasileiros, planejar trajetos rodoviários, estimar gastos e acompanhar os lugares visitados. A versão 2.2 integra descoberta personalizada e passaporte de experiências à API com autenticação, autorização e persistência no PostgreSQL.

[**Acessar a aplicação**](https://web-cf5dcf-meu-projeto-918c.guaracloud.com/) · [**Documentação da API (Swagger)**](https://web-cf5dcf-meu-projeto-918c.guaracloud.com/docs) · [**Código-fonte**](https://github.com/Nilson-Rodrigo/guia-turista-inteligente-v2)

> A aplicação foi publicada para a apresentação acadêmica na Guara Cloud. A disponibilidade do ambiente depende do plano de hospedagem e dos serviços externos. Também é possível executá-la localmente com Docker Compose.

## Sobre o projeto

| Informação | Descrição |
| --- | --- |
| Instituição | Instituto Federal do Piauí (IFPI) — Campus Piripiri |
| Curso | Tecnologia em Análise e Desenvolvimento de Sistemas |
| Disciplina | Programação para Internet II |
| Professor | Jonathas Jivago |
| Equipe | Ana Rosa, Gisele Dias, Nilson Rodrigo e Wesley Tiago |
| Versão da entrega | Experiência 2.2 (API 2.1.0) |

## Funcionalidades

| Etapa da viagem | O que o Guia oferece |
| --- | --- |
| Descobrir | Catálogo com recomendações por perfil, busca de destinos e filtros de experiências. |
| Planejar | Origem, destino, duração, veículo e passageiros; mapa com rota, distâncias e alternativas quando disponíveis. |
| Estimar | Custos de combustível ou energia, pedágios informados pelo usuário, rateio, clima, relevo e previsão de paradas. |
| Explorar | Atrativos, gastronomia e guia com IA opcional (Gemini), além de exportação GPX e compartilhamento de links. |
| Registrar | Histórico de roteiros, marcação de visitas e passaporte de experiências com conquistas calculadas a partir das viagens salvas. |

O catálogo inicial reúne oito localidades, mas outras cidades podem ser informadas diretamente no planejador. O passaporte acompanha o progresso do usuário a partir das visitas registradas, sem rastrear fisicamente o viajante.

![Ilustrações de natureza, litoral, cultura e gastronomia](frontend/public/images/experiencias-brasil.webp)

*Imagens ilustrativas integrantes da identidade visual do projeto.*

### Jornada do usuário

```mermaid
flowchart LR
    A["Entrar ou criar conta"] --> B["Escolher perfil"]
    B --> C["Descobrir destino"]
    C --> D["Gerar roteiro"]
    D --> E["Consultar mapa e custos"]
    E --> F["Registrar visitas"]
    F --> G["Passaporte e histórico"]
```

## Tecnologias utilizadas

| Camada | Tecnologias |
| --- | --- |
| Frontend | React, Vite, Leaflet e Lucide |
| Backend | Python 3.12, FastAPI, Uvicorn e HTTPX |
| Validação | Pydantic |
| Persistência | PostgreSQL 16, SQLAlchemy assíncrono, Psycopg e Alembic |
| Segurança | JWT (HS256), Argon2id e OAuth2 Bearer |
| Integrações | OSRM, Open-Meteo, Google (opcional) e Gemini (opcional) |
| Qualidade | Pytest, Vitest, Oxlint e GitHub Actions |
| Infraestrutura | Docker, Docker Compose e Guara Cloud |

## Arquitetura

O frontend envia requisições HTTP para a API REST. O FastAPI valida os dados, verifica a identidade e as permissões do usuário, executa as regras de negócio e usa o SQLAlchemy para consultar ou persistir dados no banco. Os serviços externos fornecem informações complementares de viagem.

```mermaid
flowchart LR
    U["Viajante / navegador"] --> F["Frontend React + Vite"]
    F <-->|"HTTP / JSON"| A["API FastAPI"]
    A --> V["Schemas Pydantic"]
    A --> S["Autenticação e autorização"]
    A --> N["Serviços de negócio"]
    N <-->|"SQLAlchemy + Psycopg"| DB[("PostgreSQL")]
    N <-->|"HTTP"| EXT["OSRM / Open-Meteo / Gemini"]
    S <--> DB
```

Em produção, o Dockerfile compila o React e reúne os arquivos estáticos com o backend na mesma imagem. A API serve o frontend compilado, e o PostgreSQL é um serviço separado na rede privada do projeto.

### Modelo de dados

```mermaid
erDiagram
    USUARIOS ||--o{ SESSOES : possui
    USUARIOS ||--o{ ROTEIROS : cria

    USUARIOS {
        string id PK
        string nome
        string email UK
        string senha_hash
        boolean visitante
    }

    SESSOES {
        string id PK
        string usuario_id FK
        datetime expira_em
    }

    ROTEIROS {
        string id PK
        string usuario_id FK
        string origem
        string destino
        jsonb dados
        datetime criado_em
    }
```

O diagrama representa os campos principais. O banco mantém uma relação de um para muitos entre usuários e roteiros, e entre usuários e sessões. O campo `dados` (JSONB) guarda informações variáveis do roteiro, incluindo os atrativos e as visitas. As chaves estrangeiras asseguram o vínculo com o proprietário.

## Aplicação dos conceitos da disciplina

| Requisito | Implementação | Código |
| --- | --- | --- |
| Schemas | Contratos de entrada e saída, tipos, validações de UF e limites da estadia. | [schemas](backend/app/schemas/) |
| Models | Entidades Usuario, Sessao e Roteiro com relacionamentos e restrições. | [models](backend/app/models/) |
| Autenticação | Cadastro, login, hash Argon2id, JWT assinado, validade e revogação de sessão. | [auth](backend/app/routers/auth.py) · [security](backend/app/core/security.py) |
| Autorização | Verificação da sessão e do proprietário do roteiro. Restrições a visitantes. | [dependencies](backend/app/core/dependencies.py) · [storage_service](backend/app/services/storage_service.py) |
| Persistência | SQLAlchemy, transações no PostgreSQL e migrações Alembic. | [database](backend/app/core/database.py) · [migrations](backend/migrations/) |
| Testes | Casos automatizados de API, banco, segurança e interface. | [backend/tests](backend/tests/) · [frontend/src](frontend/src/) |
| Documentação | OpenAPI, Swagger UI e ReDoc gerados pelo FastAPI. | [main.py](backend/app/main.py) |
| Deploy | Imagem Docker, inicialização com migrações e hospedagem na Guara Cloud. | [Dockerfile](Dockerfile) · [entrypoint.sh](entrypoint.sh) |

**Exemplo de validação:** o schema `RoteiroRequest` aceita `dias_estadia` como inteiro entre 1 e 5. Uma requisição com 6 dias recebe HTTP 422 antes de executar o planejamento.

**Exemplo de autorização:** se o usuário A cria um roteiro, o usuário B não pode consultá-lo, atualizá-lo ou excluí-lo. A API filtra o ID do roteiro e o ID do proprietário e devolve HTTP 404 quando o recurso não está disponível para a identidade autenticada.

## Como executar localmente

### Opção A — Docker Compose (recomendada)

**Requisitos:** Git, Docker Engine ou Docker Desktop e Docker Compose.

Clone o repositório. Enquanto a entrega 2.2 estiver em revisão, selecione a branch `feat/experiencia-turismo`. Depois do merge, permaneça na `main` e pule o último comando.

```bash
git clone https://github.com/Nilson-Rodrigo/guia-turista-inteligente-v2.git
cd guia-turista-inteligente-v2
git switch feat/experiencia-turismo
```

Copie o arquivo de configuração e gere uma chave secreta para o JWT:

```bash
cp backend/.env.example backend/.env
python3 -c "import secrets; print(secrets.token_hex(32))"
```

No Windows PowerShell, utilize `Copy-Item backend/.env.example backend/.env`. Se o Python não estiver disponível, gere uma chave aleatória equivalente de pelo menos 32 caracteres por um gerenciador de senhas.

Abra `backend/.env` e coloque a chave gerada em `JWT_SECRET`. As integrações Google e Gemini são opcionais.

> Nunca envie o arquivo `.env`, segredos JWT, senhas reais ou chaves de API para o GitHub.

Inicie os serviços:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f web
```

| Serviço | Acesso local |
| --- | --- |
| Frontend + API | [localhost:8001](http://localhost:8001/) |
| Swagger UI | [localhost:8001/docs](http://localhost:8001/docs) |
| ReDoc | [localhost:8001/redoc](http://localhost:8001/redoc) |
| Prontidão | [localhost:8001/readyz](http://localhost:8001/readyz) |

O Compose inicia o PostgreSQL 16 com o volume `pgdata`. O entrypoint da aplicação executa `alembic upgrade head` antes de iniciar o servidor. Para parar, utilize `docker compose down`. **Não adicione `-v` se quiser preservar os dados**, pois essa opção remove os volumes.

Se a porta 5432 estiver ocupada, ajuste somente a porta publicada do PostgreSQL no Compose. Se o Docker retornar erro de permissão, confira a configuração da instalação e as permissões do usuário local.

### Opção B — Desenvolvimento com backend e frontend separados

**Requisitos:** Python 3.12, Node.js 24, npm e PostgreSQL 16.

Configure `backend/.env` como na opção A. Use a URL de um PostgreSQL disponível localmente e um usuário com permissão para criar tabelas. Para iniciar somente o banco do projeto, execute `docker compose up -d postgres`.

**Terminal 1 — Backend, a partir da raiz:**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
cd backend
alembic upgrade head
uvicorn app.main:app --reload --port 8001
```

No PowerShell, ative o ambiente virtual com `.venv\Scripts\Activate.ps1`.

**Terminal 2 — Frontend, a partir da raiz:**

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Frontend: [localhost:5173](http://localhost:5173/) · API: [localhost:8001/docs](http://localhost:8001/docs).

### Variáveis de ambiente

| Variável (backend) | Finalidade |
| --- | --- |
| `JWT_SECRET` | Chave forte e privada utilizada para assinar tokens JWT. Obrigatória. |
| `DATABASE_URL` | URL de conexão com o PostgreSQL. |
| `POSTGRES_URL` | Alternativa à DATABASE_URL, útil em serviços gerenciados. |
| `PORT` | Porta do servidor no contêiner, padrão 8000. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Validade padrão da sessão de conta cadastrada (30 min). |
| `CORS_ORIGINS` | Origens autorizadas para desenvolvimento com frontend separado. |
| `GOOGLE_CLIENT_ID` | Identificador público OAuth, opcional. |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Configuração opcional do guia com IA. A chave permanece no backend. |

No frontend, `VITE_API_URL` aponta para a API durante o desenvolvimento. Em produção, o frontend utiliza a API no mesmo domínio.

## Documentação e utilização da API

A documentação interativa mostra os schemas, parâmetros, respostas e códigos de status. Em produção, abra [Swagger UI](https://web-cf5dcf-meu-projeto-918c.guaracloud.com/docs), ou consulte os caminhos `/redoc` e `/openapi.json`.

### Endpoints principais

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Criar conta |
| POST | `/api/v1/auth/login` | Entrar com JSON |
| POST | `/api/v1/auth/token` | Login OAuth2 no Swagger |
| POST | `/api/v1/auth/demo` | Iniciar sessão de visitante |
| POST | `/api/v1/auth/google` | Entrar com Google, se configurado |
| GET | `/api/v1/auth/config` | Configuração pública do login Google |
| GET | `/api/v1/auth/me` | Consultar perfil autenticado |
| POST | `/api/v1/auth/refresh_token` | Renovar token válido de conta cadastrada |
| POST | `/api/v1/auth/logout` | Revogar sessão |
| GET | `/api/v1/roteiros/destinos` | Consultar catálogo |
| POST | `/api/v1/roteiros/planejar` | Gerar e salvar roteiro |
| GET | `/api/v1/roteiros` | Listar roteiros próprios com paginação |
| GET | `/api/v1/roteiros/{roteiro_id}` | Consultar roteiro próprio |
| PATCH | `/api/v1/roteiros/{roteiro_id}/visitas` | Atualizar visitas |
| DELETE | `/api/v1/roteiros/{roteiro_id}` | Excluir roteiro próprio |
| GET | `/healthz`, `/readyz`, `/metrics` | Saúde, prontidão e métricas operacionais |

A API também oferece rotas protegidas de custos, mapa-rota, altimetria, streaming do guia, exportação GPX e compartilhamento sob `/api/v1/roteiros`.

### Testar um roteiro pelo Swagger

1. Execute `POST /api/v1/auth/register` com uma conta fictícia de demonstração.
2. Clique em **Authorize** e informe o e-mail em *username* e a senha. Deixe os campos opcionais de client ID e secret vazios.
3. Em `POST /api/v1/roteiros/planejar`, clique em **Try it out**.
4. Envie este exemplo:

```json
{
  "origem_cidade": "Piripiri",
  "origem_uf": "PI",
  "destino_cidade": "Parnaíba",
  "destino_uf": "PI",
  "dias_estadia": 2,
  "estilo_viagem": "Cultural"
}
```

5. Consulte `GET /api/v1/roteiros` para confirmar que a viagem foi salva. Altere `dias_estadia` para 6 e repita a requisição para demonstrar a validação.

Para clientes HTTP, envie `Authorization: Bearer <token>` nas rotas protegidas.

| Código HTTP | Significado |
| --- | --- |
| 401 | Token ausente, inválido, expirado ou sessão revogada |
| 403 | Operação não permitida, como renovar sessão de visitante |
| 404 | Roteiro inexistente ou indisponível para o usuário autenticado |
| 409 | Conflito, como cadastro duplicado |
| 422 | Dados inválidos conforme o schema |

A conta cadastrada tem sessão de 30 minutos por padrão, renovável enquanto válida. O visitante tem sessão temporária de duas horas. O logout revoga a sessão no banco.

## Testes e qualidade

Resultados registrados no ambiente de preparação da entrega:

| Verificação | Resultado documentado |
| --- | --- |
| Backend (Pytest com PostgreSQL 16.2 real e temporário) | 28 testes aprovados |
| Cobertura do backend | 86% das linhas |
| Frontend (Vitest, experiência 2.2) | 15 testes aprovados |
| Migrações Alembic | Upgrade, check, downgrade e novo upgrade aprovados |
| Lint e build do frontend | Aprovados |

A evidência da API está em [VALIDACAO.md](docs/VALIDACAO.md); a validação mais recente do frontend está em [REDESIGN_FRONTEND.md](docs/REDESIGN_FRONTEND.md). Os resultados documentados correspondem ao ambiente de preparação, não a uma nova execução em produção. As integrações externas foram simuladas nos testes.

**Backend — na raiz com o ambiente virtual ativo:**

```bash
python -m pytest -v --cov=backend.app
```

Para validar também com PostgreSQL descartável, mantenha o Docker aberto:

```bash
TEST_POSTGRES=1 python -m pytest -v --cov=backend.app
```

No PowerShell: `$env:TEST_POSTGRES="1"; python -m pytest -v --cov=backend.app`.

> O modo padrão usa SQLite temporário. Também é possível fornecer `TEST_DATABASE_URL` com um banco exclusivo de testes. Os testes criam e apagam tabelas: **nunca aponte para o banco de produção**.

**Frontend:**

```bash
cd frontend
npm ci
npm test
npm run lint
npm run build
```

O [workflow de integração contínua](.github/workflows/ci.yml) está configurado para testar backend, migrações e frontend em pushes e Pull Requests. Consulte o histórico de execução na aba **Actions** do GitHub para verificar a situação atual.

## Deploy na Guara Cloud

```mermaid
flowchart LR
    G["GitHub"] --> D["Build Dockerfile"]
    D --> W["Serviço Web: FastAPI + React"]
    W <-->|"Rede privada"| P[("PostgreSQL 16")]
    U["Navegador"] <-->|HTTPS| W
```

O deploy utiliza a integração GitHub, o Dockerfile da raiz e um serviço PostgreSQL gerenciado. As credenciais do banco e a chave JWT são configuradas nas variáveis do serviço Web, fora do código-fonte. A porta configurada na plataforma deve coincidir com `PORT`.

Referências de acesso publicadas para a apresentação:

- [Aplicação web](https://web-cf5dcf-meu-projeto-918c.guaracloud.com/)
- [Swagger UI](https://web-cf5dcf-meu-projeto-918c.guaracloud.com/docs)
- [Verificação de prontidão](https://web-cf5dcf-meu-projeto-918c.guaracloud.com/readyz)

Consulte o [guia detalhado de deploy](docs/DEPLOY_GUARACLOUD.md). Depois do merge da entrega, configure a branch `main` no painel da Guara Cloud, confirme as variáveis e valide a publicação antes de excluir a branch anterior.

## Estrutura do repositório

```text
guia-turista-inteligente-v2/
├── backend/
│   ├── app/
│   │   ├── core/           # Configuração, banco e segurança
│   │   ├── models/         # Entidades SQLAlchemy
│   │   ├── routers/        # Endpoints FastAPI
│   │   ├── schemas/        # Validação e contratos Pydantic
│   │   └── services/       # Regras de negócio e integrações
│   ├── migrations/        # Migrações Alembic
│   └── tests/             # Testes automatizados da API
├── frontend/
│   ├── public/images/     # Imagens da aplicação
│   └── src/
│       ├── components/    # Componentes e telas
│       ├── hooks/         # Hooks React
│       └── services/      # Comunicação com a API
├── docs/                 # Planejamento, validação e deploy
├── .github/workflows/    # Integração contínua
├── compose.yaml
├── Dockerfile
└── entrypoint.sh
```

## Documentação complementar

- [Plano de implementação dos requisitos](docs/PLANO_IMPLEMENTACAO.md)
- [Roteiro da apresentação acadêmica](docs/APRESENTACAO.md)
- [Checklist da atividade](CHECKLIST_ATIVIDADE.md)
- [Validação técnica e evidências de testes](docs/VALIDACAO.md)
- [Redesign da experiência de turismo 2.2](docs/REDESIGN_FRONTEND.md)
- [Guia de deploy na Guara Cloud](docs/DEPLOY_GUARACLOUD.md)

## Limitações e evolução do sistema

- Rotas, custos, clima e paradas dependem de serviços externos ou estimativas. Confirme as condições reais antes de viajar.
- As visitas são autodeclaradas; não há comprovação por GPS. O catálogo inicial é limitado e as integrações opcionais exigem configuração.
- O banco novo não importa automaticamente os dados do arquivo JSON legado. Uma migração futura deve confirmar a titularidade dos registros.
- O projeto é acadêmico. Para uso público contínuo, ainda são necessárias medidas como limitação de requisições, recuperação de senha, verificação de e-mail, limpeza de sessões expiradas, políticas de retenção e backups.
- Inicialmente, mantenha uma única réplica/worker, pois a deduplicação e os circuit breakers utilizam estado em memória.

## Equipe

- Ana Rosa
- Gisele Dias
- Nilson Rodrigo
- Wesley Tiago

Projeto acadêmico desenvolvido no IFPI Campus Piripiri, para a disciplina de **Programação para Internet II**, sob orientação do professor **Jonathas Jivago**.
