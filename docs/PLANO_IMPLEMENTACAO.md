# Plano de implementação — entrega de Tópicos Especiais em Programação

Base: ZIP da versão 2 recebido (snapshot 535af6c8678e8ff088761a2046aa5f4877355aed). A apresentação pede schemas, models, autenticação, autorização, PostgreSQL, testes, documentação API e deploy (preferencialmente Guara Cloud).

| Etapa | Diagnóstico inicial | Critério de aceite |
|---|---|---|
| 1 — Models e banco | Histórico JSON; ausência de ORM e migrações | Usuário, sessão e roteiro mapeados pelo SQLAlchemy; PostgreSQL e Alembic |
| 2 — Segurança | Header X-User-Id e sessões na memória | Cadastro/login sem Google, hash Argon2id, JWT Bearer expirável, revogação, recurso do próprio usuário |
| 3 — API | Schemas existentes e alguns corpos dict | Validar novos contratos e operações de visita, compartilhamento e GPX; OpenAPI |
| 4 — Frontend | Identificador usado como credencial | Login/cadastro e Bearer em REST/SSE; visitante e Google preservados |
| 5 — Testes | Fixtures de arquivo JSON | Testes isolados de persistência, autenticação, autorização, regressão e frontend |
| 6 — Infraestrutura | Sem Docker ou deploy | Dockerfile multi-stage, Compose local, migrações de startup, health/readiness, documentação Guara Cloud |

A aplicação React permanece no mesmo serviço web da API em produção: um domínio HTTPS, sem build de frontend separado nem CORS público obrigatório. PostgreSQL gerenciado em rede privada. Não publicar sem autorização da equipe nem inventar credenciais. O ZIP não possui histórico Git original; reconstruiremos o baseline e commits incrementais (Conventional Commits).
