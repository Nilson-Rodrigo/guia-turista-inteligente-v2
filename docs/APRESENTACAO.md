# Roteiro de demonstração — Guia do Turista

## Objetivo acadêmico

Demonstrar uma API real de turismo e a aplicação dos conteúdos do professor (não apenas mostrar a interface).

## Ordem sugerida (10–12 minutos)

| Tempo | Demonstração |
|---|---|
| 1 min | Problema, solução e arquitetura React → FastAPI → PostgreSQL. |
| 1 min | Schemas Pydantic em backend/app/schemas; validação de UF, e-mail e tipos. Forçar 422 no Swagger. |
| 2 min | Models de usuários/sessões/roteiros em backend/app/models; relacionamento 1:N, chaves, JSONB; Alembic. |
| 2 min | Cadastro/login na interface; senha Argon2id, JWT assinado e validade; Swagger Authorize, 401 sem credencial. |
| 2 min | Planejar roteiro, histórico, marcar visita; segunda conta recebe 404 se tentar acessar ID alheio. Logout/relogin prova persistência. |
| 1 min | Testes pytest, Vitest e GitHub Actions; explicar assert e isolamento. |
| 1 min | Dockerfile, Compose, migrações automáticas, /readyz e publicação; se já publicada, mostrar a URL real. |

## Arquivos para abrir na banca

- `backend/app/schemas/auth.py`, `roteiros.py`, `operacoes.py`: contrato externo.
- `backend/app/models/__init__.py`: estrutura persistida.
- `backend/app/core/database.py`: engine assíncrono, sessão e Depends.
- `backend/migrations/versions/0001_usuarios_roteiros.py`: versão do esquema.
- `backend/app/core/security.py`, `dependencies.py`, `routers/auth.py`: Argon2id, JWT, expiração e revogação.
- `backend/app/services/storage_service.py`: filtros por usuario_id, commit e consultas.
- `backend/tests/test_auth.py`, `test_roteiros.py`: testes.
- `Dockerfile`, `compose.yaml`, `entrypoint.sh`: container e infraestrutura.

## Respostas essenciais

1. **Model × Schema?** Model é a estrutura ORM mapeada ao banco. Schema define e valida o contrato HTTP; não expõe o hash da senha.
2. **Autenticação × autorização?** Validação de identidade pelo JWT é autenticação. Restrição de operações aos recursos pertencentes ao usuário autenticado é autorização.
3. **Por que 404 quando o roteiro pertence a outro usuário?** A consulta filtra o ID e o proprietário de uma só vez, evitando anunciar a existência de um recurso privado.
4. **Por que JWT não é uma senha?** É uma credencial assinada e com prazo; o payload é legível. O backend confere assinatura, expiração e a sessão no banco. Logout revoga a sessão e renovação rotaciona o token. Não é seguro usar ID de usuário como credencial.
5. **Por que hash?** Argon2id não guarda texto puro, usa salt e custo computacional. Para login, verifica a senha contra o hash.
6. **Por que PostgreSQL?** Persistência durável, integridade referencial, transações, relacionamento 1:N e JSONB para respostas externas variáveis. Não é apenas arquivo local.
7. **Qual papel do Alembic?** Versiona e aplica mudanças na estrutura do banco; o entrypoint executa upgrade head antes de iniciar.
8. **O que faz async/await?** Permite atender outras requisições enquanto uma aguarda I/O; não acelera magicamente o banco ou uma chamada externa.
9. **Cobertura garante ausência de falhas?** Não. Mostra linhas exercitadas; cenários e asserções relevantes são decisivos. Os testes incluem dados de proprietários diferentes.
10. **Por que Docker?** Empacota dependências e a aplicação; o Compose administra o ambiente local e o volume do banco. Na Guara Cloud, banco é serviço separado e a imagem do app é construída pelo Dockerfile.

## Demonstração do banco (apenas no ambiente local)

```bash
docker compose exec postgres psql -U guia -d guia
```
```sql
\dt
SELECT id, nome, visitante FROM usuarios;
SELECT id, usuario_id, origem, destino, criado_em FROM roteiros;
SELECT version_num FROM alembic_version;
```
Não mostre tokens, hashes, senhas ou dados pessoais reais na apresentação.
