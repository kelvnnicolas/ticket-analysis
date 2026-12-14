# SupportOps — Checklist de Conclusão e Base do Projeto

## Resumo do Estado Atual

**Commit:** `e50277b` | **Branch:** `main` | **Remote:** `kelvnnicolas/ticket-analysis`
**API rodando:** `docker compose up -d --build` → `http://localhost:8010/ui` (painel) + `http://localhost:8010/docs` (Swagger)

---

## ✅ Entregues (V0 → V5)

| Fase | Escopo | Status |
|------|--------|--------|
| **V0** | Análise exploratória em R (dataset 200 tickets, gráficos PNG) | ✅ Original |
| **V1** | Modelo relacional Postgres (tickets, customers, agents, categories, sla_policies, history) + seed | ✅ `database/init/01_schema.sql`, `02_seed.sql` |
| **V2** | Pipeline Python/Pandas (ETL → métricas ITSM: volume, SLA compliance, FRT, por agente/categoria) | ✅ `analytics/pipeline.py` + outputs em `analytics/outputs/` |
| **V3** | REST API FastAPI (CRUD tickets, entidades, analytics ao vivo, health check, CORS, config pydantic-settings) | ✅ `backend/app/` |
| **V4** | Lifecycle (máquina de estados + validação 409), SLA engine (on_track/at_risk/breached/met + filtro SQL), histórico, migration | ✅ `backend/app/services/`, `database/migrations/01_v4_lifecycle.sql` |
| **V5** | Dashboard web servido pela API em `/ui` (KPIs, 4 gráficos SVG, backlog, tabela filtrada, formulário manual, modal de transição) | ✅ `backend/app/static/` |

---

## 🏗 Infraestrutura e Qualidade

| Item | Detalhe |
|------|---------|
| **Containerização** | `backend/Dockerfile` + `api` no `docker-compose.yml` com `restart: unless-stopped` |
| **Testes** | 51 testes (pytest): lifecycle, SLA, CRUD, analytics, UI; banco de testes isolado `db-test` na porta 5436 |
| **SQLAlchemy** | Fixado em `<2.1` (evita troca automática para driver psycopg v3) |
| **Docs** | `docs/api.md` (referência completa), `README.MD` com roadmap e comandos (reescrita do topo pendente: V5.1) |
| **Lint** | `pyflakes` limpo no `backend/app/` e `backend/tests/` |

---

## ❌ Fora do Escopo Atual (V6–V8)

| Fase | Escopo Proposto | Comentário |
|------|-----------------|------------|
| **V6** | Automação (n8n) — notificações, alertas proativos, escalação | Requer instância n8n + webhooks da API |
| **V7** | IA assistida — classificação de incidente, sugestão de resolução via LLM | Precisa provedor LLM (OpenAI/Anthropic/local) + pipeline de embedding |
| **V8** | Produção — CI/CD (GitHub Actions), migrações versionadas (Alembic), observabilidade (logs estruturados, métricas Prometheus, tracing), autenticação/autorização (JWT/OIDC), hardening de secrets, load test | Base técnica pronta; faltam pipelines e policies |

---

## 🔧 Itens Técnicos Pendentes (Dívida Conhecida)

1. **Segredos no compose** — `POSTGRES_PASSWORD: password` em texto plano; mover para `.env` + `docker secrets` em V8.
2. **Migração Alembic** — hoje usa SQL bruto em `database/migrations/`; V8 deve migrar para Alembic para versionamento e rollback.
3. **Autenticação** — API aberta; painel expõe escrita sem auth. Necessário JWT/OIDC antes de expor fora de localhost.
3. **Rate limiting / WAF** — não há proteção contra abuso.
4. **Testes de contrato** — OpenAPI gerado, mas sem validação de schema em CI (ex: `schemathesis`).
5. **Cobertura de testes** — 51 testes cobrem regras de negócio, mas não há medição de coverage (`pytest-cov`).
6. **Logs estruturados** — usa `logging.basicConfig`; V8 deve adotar JSON log + correlation ID.
7. **CI/CD** — nenhum workflow GitHub Actions; build, test e deploy manuais.
8. **Performance** — índices criados na migration, mas sem `EXPLAIN ANALYZE` de consultas críticas (analytics em tabelas grandes).
9. **Painel** — sem testes E2E (Playwright/Cypress); gráficos SVG não têm acessibilidade (aria-labels mínimos).
10. **Timezone** — `utcnow()` retorna naive UTC; avaliar `TIMESTAMPTZ` no Postgres para consistência global.

---

## 📋 Próximos Passos Recomendados (Ordem Sugerida)

1. **Alembic + CI** — inicializar alembic a partir do schema atual, adicionar workflow `test.yml` (build, pytest, lint).
2. **Auth mínima** — JWT simples (HS256) ou integração OIDC (Keycloak/Auth0) + middleware FastAPI.
3. **Secrets** — remover senha do compose, usar `.env` local + `docker compose --env-file` + `docker secret` em prod.
4. **Observabilidade** — `structlog` + OpenTelemetry + exportador Prometheus; dashboard Grafana.
5. **V6/V7** — avaliar ROI: n8n roda separado e chama webhook da API; IA pode ser microserviço à parte consumindo `/tickets/`.

---

## 📁 Estrutura Final do Repositório

```
ticket-analisys/
├── analytics/           # V2 — pipeline Python + outputs
├── backend/
│   ├── app/
│   │   ├── static/      # V5 — index.html, styles.css, app.js
│   │   ├── routes/      # tickets, entities, analytics
│   │   └── services/    # lifecycle, sla
│   ├── tests/           # 51 testes pytest
│   ├── Dockerfile
│   ├── requirements.txt
│   └── pytest.ini
├── charts/              # V0 — PNGs do R
├── data/                # V0 — tickets.csv
├── database/
│   ├── init/            # V1 — schema + seed
│   └── migrations/      # V4 — 01_v4_lifecycle.sql
├── docs/
│   └── api.md
├── docker-compose.yml   # db + db-test + api
├── README.MD
└── .gitignore
```

---

## 🎯 Como Rodar (Pronto)

```bash
# Produção local (container durável)
docker compose up -d --build
# UI: http://localhost:8010/ui
# Docs: http://localhost:8010/docs

# Desenvolvimento (hot reload)
DATABASE_URL="postgresql://supportops:password@localhost:5435/supportops" \
  backend/venv/bin/uvicorn backend.app.main:app --reload --port 8010

# Testes
docker compose up -d db-test
backend/venv/bin/python -m pytest backend/tests -c backend/pytest.ini
```