# Backend FastAPI

Consulte o [README da raiz](../README.md) e [guia de deploy](../docs/DEPLOY_GUARACLOUD.md). Configure backend/.env, aponte para PostgreSQL e execute, a partir de backend, `alembic upgrade head` seguido de `uvicorn app.main:app --reload --port 8001`. As dependências de testes estão em requirements-dev.txt.
