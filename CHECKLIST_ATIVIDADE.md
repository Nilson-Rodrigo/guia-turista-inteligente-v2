# Checklist — entrega final de Tópicos Especiais

- [x] Schemas e validação Pydantic.
- [x] Models SQLAlchemy e relação usuário/roteiros/sessões.
- [x] Autenticação: cadastro, login, Argon2id, JWT, visitante, Google opcional.
- [x] Autorização: Bearer, expiração, revogação, 403 para renovação de visitante, filtro pelo proprietário.
- [x] PostgreSQL (Psycopg assíncrono, Alembic, transações, JSONB, chaves).
- [x] Testes de integração e regressão, Testcontainers opcional, CI.
- [x] OpenAPI, Swagger UI e ReDoc.
- [x] Preparação de deploy com Dockerfile, Compose e entrypoint.
- [ ] Equipe: integrar patches ao GitHub, conectar Guara Cloud, configurar banco e segredos.
- [ ] Equipe: publicar e validar URL HTTPS, redeploy, Google/Gemini reais se necessários.
- [ ] Equipe: apresentar código, validação, segurança e persistência em funcionamento.

Veja docs/APRESENTACAO.md e docs/DEPLOY_GUARACLOUD.md. Funcionalidades originais de turismo continuam; projeções de autonomia não são catálogo real de postos.
