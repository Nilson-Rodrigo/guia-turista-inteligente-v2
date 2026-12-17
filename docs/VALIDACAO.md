# Resultado da validação técnica

Executado em 16/12/2026 no ambiente de preparação da entrega.

| Verificação | Resultado |
|---|---|
| Pytest com PostgreSQL real 16.2 temporário | 28 aprovados; cobertura backend 86% |
| Alembic (PostgreSQL real) | upgrade head, check sem diferença, downgrade base e upgrade head aprovados |
| SQL PostgreSQL offline | DDL de usuarios, sessoes, roteiros, JSONB e chaves externas gerado |
| Vitest frontend | 10 aprovados, 4 arquivos de teste |
| Lint frontend | Sucesso |
| Vite production build | Sucesso |
| Smoke HTTP com Uvicorn e PostgreSQL real | Raiz serve bundle React compilado; /docs e /readyz funcionam; cadastro e /me aprovados |
| Reinício real do processo Uvicorn | Sessão e conta continuam válidas no mesmo PostgreSQL; novo login funciona |
| GitHub Actions | Configurado, não executado no GitHub da equipe |
| Docker build/Compose | Configurados, não executados nesta máquina por ausência do Docker; passos no README |
| Guara Cloud | Deploy preparado, não realizado; precisa de conta, repo, banco e segredo |
| APIs externas e Google | Testes simulados; não foram usadas credenciais pessoais/nem chamadas reais de terceiros |

A cobertura mede linhas executadas; não garante ausência de defeitos. O teste de integração usa PostgreSQL real e respostas simuladas dos provedores externos (MockTransport). Uma advertência de compatibilidade futura de plugin Pytest/AnyIO não impediu a aprovação.

Principais cenários: cadastro com hash Argon2id; e-mail inválido/repetido; autenticação OAuth2/JSON; visitante; rejeição de X-User-Id, JWT inválido/expirado, logout/revogação, renovação e 403 visitante; validação de Google simulada; isolamento de histórico, leitura, atualização e exclusão por proprietário; persistência após novo login; paginação; UF inválida; cálculo; geometria, GPX e SSE fallback; contrato OpenAPI e checagem de prontidão.

Teste manual em produção necessário após publicar: verificar a URL HTTPS, cadastros com dados fictícios, registro e leitura do roteiro, acesso negado com segunda conta, reinício, Google/Gemini se configurados e serviços externos disponíveis.
