#!/bin/sh
set -eu
# Nunca suba a API com migrações pendentes ou falhas.
alembic upgrade head
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 1
