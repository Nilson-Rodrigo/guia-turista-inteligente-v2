# Deploy na Guara Cloud — guia de execução

**Situação:** código, contêiner e configuração preparados. Publicação real ainda depende do acesso da equipe ao GitHub e à Guara Cloud, autorização e eventuais custos do plano. Não há URL real nem credenciais neste ZIP.

## 1. Entenda a infraestrutura

```mermaid
flowchart LR
    U[Navegador] -->|HTTPS| W["Serviço web: FastAPI + React"]
    W -->|Conexão privada Psycopg| P[(PostgreSQL gerenciado)]
    W --> G[Google / Gemini opcionais]
    W --> E[Open-Meteo / OSRM]
    R[GitHub] -->|Build do Dockerfile| W
```

O Dockerfile na raiz constrói o frontend com Node 24 e copia o dist para a imagem Python 3.12. O entrypoint executa `alembic upgrade head` e inicia Uvicorn em `0.0.0.0:8000` (ou PORT configurada). O banco é um serviço gerenciado separado; **não se publica o compose.yaml na Guara Cloud**. Ele serve para rodar/testar localmente.

## 2. Integrar as mudanças com GitHub

O ZIP original é um snapshot sem commits. A pasta de projeto entregue preserva um histórico novo local (`git log --oneline`). Para o repositório existente da equipe, NÃO substitua a main nem use push --force. Faça:

1. Abra o repositório que vocês realmente usam (clone oficial da equipe).
2. Garanta working tree limpo; atualize a main e abra uma branch:

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/entrega-topicos-especiais
```

3. No ZIP entregue, fora da pasta projeto, há `commits/001-entrega.mbox`, com todos os commits incrementais. Substitua o caminho pelo caminho absoluto real para o arquivo extraído:

```bash
git am --3way "/caminho/para/commits/001-entrega.mbox"
git log --oneline -15
git status
git push -u origin feat/entrega-topicos-especiais
```

Se houver conflito (o GitHub pode ter mudado desde o ZIP), revise, resolva os arquivos e execute `git add <arquivos>` + `git am --continue`; se não for possível, use `git am --abort` e peça revisão. Abra PR para a main, revise e obtenha aprovação da equipe. Alternativamente publique a branch para demonstração antes de mesclar. Esse processo mantém o histórico original do GitHub.

A base JSON de viagens foi omitida inclusive do histórico reconstruído desta entrega. Se o GitHub original ainda rastrear `backend/static/data/viagens.json`, mantenha uma cópia de segurança privada, e esteja ciente de que a API nova não usa esse arquivo. Para parar de rastrear sem apagar sua cópia local: `git rm --cached backend/static/data/viagens.json`, depois faça um commit `fix(data): remove base JSON legada do versionamento`. Isso não remove o histórico antigo do GitHub; não reescreva o histórico da equipe sem combinar.

**Se vocês criarem um repositório vazio** exclusivamente para a demonstração, podem usar o projeto entregue com `.git`, adicionar a URL correta com `git remote add origin <URL>` e fazer `git push -u origin main`. Não faça isso em repositório existente sem integração.

## 3. Crie o banco PostgreSQL

1. Entre em https://guaracloud.com/ com a conta da equipe.
2. Crie um projeto (exemplo: `guia-turista`).
3. Dentro dele, abra o catálogo de serviços e selecione PostgreSQL gerenciado (versão 16, se disponível; outras versões suportadas devem ser validadas).
4. Selecione recursos de acordo com o plano e confirme a configuração. Espere o banco ficar saudável.
5. Na aba de conexão, obtenha a URL **privada**. Não habilite acesso público sem necessidade.

A documentação do catálogo informa que a plataforma disponibiliza variáveis de descoberta (como `POSTGRES_URL`) para serviços no mesmo projeto. O código aceita essa variável automaticamente, convertendo URLs `postgres://` ou `postgresql://` para o driver Psycopg. Se a variável não aparecer, configure manualmente `DATABASE_URL` com a DSN privada fornecida. Não copie URLs com aspas extras e não use localhost: o banco está em outro serviço. Preserve opções de conexão da DSN.

## 4. Publique o web service

No mesmo projeto:
1. Clique em **Novo Serviço** e nomeie, por exemplo, `web`.
2. Fonte: **GitHub (Dockerfile)**. Conecte o GitHub App e conceda acesso apenas ao repositório escolhido.
3. Selecione o repositório real e a branch aprovada (a branch de entrega ou main após merge).
4. Tipo **Serviço Web**, Dockerfile `Dockerfile` na raiz, contexto raiz. Não sobrescreva o comando de inicialização: o entrypoint já faz a migração.
5. Porta interna **8000**, endpoint público ativo. Uma réplica inicialmente. Configure healthcheck em `/readyz` se a plataforma oferecer configuração de caminho.
6. Configure variáveis antes de disparar o deploy:

| Variável | Configuração |
|---|---|
| JWT_SECRET | Obrigatória. Gere uma chave aleatória forte (comando abaixo); mantenha a mesma entre deploys. |
| DATABASE_URL | DSN privada, se POSTGRES_URL não for injetada automaticamente (DATABASE_URL tem precedência). |
| PORT | 8000 (ou deixe ausente se a configuração de porta for 8000). |
| ACCESS_TOKEN_EXPIRE_MINUTES | 30 (opcional). |
| CORS_ORIGINS | Vazia para frontend/API no mesmo domínio; outras origens autorizadas apenas se necessário. |
| GEMINI_API_KEY | Opcional para o guia de IA; chave fica só no servidor. |
| GEMINI_MODEL | Opcional; modelo habilitado em sua conta, padrão gemini-flash-latest. |
| GOOGLE_CLIENT_ID | Opcional; OAuth Web Client ID, não é client secret. |

Gere o segredo localmente:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```
Cole como valor da variável no painel, não no repositório. Não coloque .env em commits. Confirme condições e custos da plataforma antes de criar recursos.

7. Clique em Criar Serviço. Acompanhe o build e os logs do deploy. O URL real será exibido no painel; a Guara Cloud fornece HTTPS para o endpoint público.

## 5. Configurar integrações opcionais

**Google:** no Google Cloud, configure um OAuth Client do tipo aplicativo Web. Adicione a origem JavaScript autorizada exatamente como o domínio HTTPS que a Guara Cloud informou (sem /docs, nem rota), e localhost:5173 para desenvolvimento. Coloque o Client ID em GOOGLE_CLIENT_ID no painel. A SPA obtém esse valor público de /api/v1/auth/config, portanto não exige reconstrução com VITE_GOOGLE_CLIENT_ID. O cadastro e login por senha funcionam mesmo sem Google.

**Gemini:** configure GEMINI_API_KEY e um modelo habilitado para a sua conta. Sem chave, a aplicação informa indisponibilidade. Testar com uma conta e chave da equipe.

## 6. Checklist de publicação — antes de apresentar

- [ ] Revisão do PR/branch e CI aprovado.
- [ ] PostgreSQL saudável, URL privada configurada.
- [ ] Build Docker concluído e logs de alembic upgrade head sem erro.
- [ ] `https://<URL-REAL>/healthz` retorna {"status":"ok"}.
- [ ] `https://<URL-REAL>/readyz` retorna {"status":"ready"}.
- [ ] Abrir a raiz, fazer cadastro real de demonstração, gerar roteiro e consultar histórico.
- [ ] Abrir /docs; testar login Swagger, 401 sem Bearer, consulta e autorização.
- [ ] Criar segunda conta e conferir que não lê, altera nem exclui o roteiro da primeira.
- [ ] Sair, entrar novamente na primeira conta e verificar persistência.
- [ ] Se possível, redeploy sem destruir o banco para provar permanência dos dados.
- [ ] Testar mapas/clima/rota e IA com internet; Google apenas se configurado.
- [ ] Guardar a URL pública correta e uma alternativa local Docker Compose para a apresentação.

## 7. Diagnóstico rápido

| Sintoma | Ação |
|---|---|
| App não inicia / migração falha | Confira a URL privada, usuário, senha e permissão de criar tabelas; examine logs. |
| Erro JWT_SECRET | Configure chave aleatória de pelo menos 32 caracteres. |
| 502 ou serviço não saudável | Confirme porta do serviço 8000, PORT 8000 e bind 0.0.0.0; veja logs do build/entrypoint. |
| CORS | Para acesso pelo próprio domínio o frontend usa URL relativa; se frontend separado, configure origem exata em CORS_ORIGINS. |
| 401 | Entre novamente e use Bearer válido; verifique relógio e segredo consistente entre instâncias. |
| Google não aparece | GOOGLE_CLIENT_ID não configurado; verifique a origem autorizada. |
| Gemini indisponível | Chave, modelo, cota ou rede; use o restante da aplicação. |
| Histórico desapareceu | Verifique se está na mesma conta, se o serviço aponta ao mesmo banco e se o banco não foi recriado. |

## Referências oficiais consultadas

- Quickstart: https://www.guaracloud.com/docs/getting-started/quickstart/
- Criação de serviços: https://www.guaracloud.com/docs/services/creating-service/
- Build Dockerfile: https://www.guaracloud.com/docs/services/build-configuration/
- GitHub: https://www.guaracloud.com/docs/services/deploying-github/
- Descoberta e catálogo: https://guaracloud.com/docs/services/service-catalog/
- PostgreSQL gerenciado: https://guaracloud.com/docs/catalog/managed-postgres/

O procedimento foi baseado nas instruções públicas da plataforma; os nomes de botões/plano podem mudar. A criação não foi executada na conta da equipe.
