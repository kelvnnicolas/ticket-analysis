# HANDOFF — SupportOps (ex-"IT Support Ticket Analysis")

> Prompt de continuidade para o agente que vai assumir o projeto.
> Repo: `github.com/kelvnnicolas/ticket-analysis` · Último commit: 02/out/2026 — `feat(backend): ITSM API with lifecycle, SLA engine and dashboard`

---

## 0. Missão

Você está assumindo o **SupportOps**, um projeto de portfólio que nasceu como análise exploratória em R de 200 tickets de suporte de TI simulados e evoluiu, versão a versão, para uma **plataforma ITSM + Analytics** (PostgreSQL + Python + FastAPI + painel web).

**Para que o projeto existe:**
1. Mostrar a recrutadores de **suporte técnico / Support Ops** que o autor (Kelvin) entende de operação ITSM de verdade: SLA, ciclo de vida do chamado, backlog, FRT, triagem.
2. Servir de prova de habilidade em **dados e backend** (SQL, ETL, API, testes, automação), a direção de carreira de longo prazo.
3. Ser apresentável em **LinkedIn e currículo**: cada versão entregue tem que dar um post, um print do painel ou um bullet de CV honesto.

**Como o projeto se posiciona:** é um projeto de *Support Operations com dados*. **Não** é "saí do suporte para virar dev". Suporte e dados aparecem como competências que se complementam.

---

## 1. AGENTES

Papéis especializados. Um orquestrador decide quem age e na ordem. Se houver só um agente, ele assume os papéis em sequência e diz qual papel está usando a cada etapa.

| Agente | Responsabilidade | Toca em | Não toca em |
|---|---|---|---|
| **Orquestrador / Tech Lead** | Lê este handoff, quebra a próxima versão em tarefas, define critérios de aceite, revisa entregas, atualiza STATUS e NEXT MOVE ao final | `HANDOFF.md`, `README.MD`, roadmap | Código sem revisão |
| **Backend (FastAPI)** | Rotas, schemas, services (`lifecycle`, `sla`), novos endpoints e webhooks | `backend/app/**` | Schema do banco sem passar pelo agente de dados |
| **Dados / Analytics** | Schema, migrations, seeds, pipeline Pandas, definição de métricas | `database/**`, `analytics/**`, `docs/metrics.md`, `docs/data-model.md` | UI |
| **Automação (n8n)** | Workflows de notificação e alertas proativos de SLA (V6) | `automation/**` (novo), endpoints de webhook com o Backend | Regras de SLA (consome, não redefine) |
| **IA (V7)** | Classificação de ticket e sugestão de resolução via LLM, com fallback determinístico | `backend/app/services/ai_*.py` (novo) | Dados reais/sensíveis — só dataset simulado |
| **QA / DevOps** | Pytest, CI (GitHub Actions), Docker, `.env`, migrations versionadas, observabilidade (V8) | `backend/tests/**`, `.github/**`, `docker-compose.yml` | Lógica de negócio |
| **Docs / Portfólio** | README, `docs/`, prints do painel, texto de post de LinkedIn e bullets de CV por versão | `README.MD`, `docs/**`, `docs/portfolio/` (novo) | Inventar métricas ou experiência |

**Fluxo padrão por versão:** Orquestrador planeja → Dados (se mexe no schema) → Backend → Automação/IA → QA/DevOps valida → Docs/Portfólio registra → Orquestrador atualiza STATUS.

---

## 2. STATUS (estado real do repo em 13/dez/2026)

### Stack
- **Banco:** PostgreSQL 15 (Docker) — `supportops_db` na porta **5435**, `supportops_db_test` na **5436** (tmpfs)
- **Backend:** FastAPI + SQLAlchemy 2.0.x (teto `<2.1`, porque o projeto usa psycopg2) + Pydantic v2 — container `supportops_api` na porta **8010**
- **Analytics:** Python/Pandas (`analytics/pipeline.py`, com `extraction/`, `transformation/`, `metrics/`)
- **Legado V0:** `script.R` + `charts/*.png` (manter intacto: é o histórico reproduzível)
- **Subir tudo:** `docker compose up -d --build` → painel `/ui`, docs `/docs`

### Roadmap
| Versão | Entrega | Status |
|---|---|---|
| V0 | EDA em R (volume por categoria, tempo por prioridade, top issues) | ✅ |
| V1 | Modelo relacional PostgreSQL (tickets, categories, agents, customers, sla_policies, status history) + seed | ✅ |
| V2 | Pipeline Pandas: volume, tempo médio/mediano de resolução, FRT, SLA compliance, por categoria/prioridade/agente | ✅ |
| V3 | API REST: CRUD, paginação, filtros, bloco SLA, health check | ✅ |
| V4 | Máquina de estados do ciclo de vida + histórico + motor de SLA (`on_track` / `at_risk` ≥80% / `breached` / `met`) | ✅ |
| V5 | Painel web servido pela API: KPIs, gráficos SVG, backlog, tabela com filtros, registro manual de incidente | ✅ |
| V5.1 | "Vitrine" parte 1: README, `.env`, print do painel, banco novo funcionando | ✅ na branch `feat/v5.1-vitrine` (sem push/PR) |
| V5.1 | "Vitrine" parte 2: CI + badge, gerador de tickets abertos | ⬜ **próxima** |
| V6 | Automação n8n: notificações e alertas proativos | ⬜ |
| V7 | IA: classificação de ticket e sugestão de resolução | ⬜ |
| V8 | Produção: CI/CD, migrations versionadas, observabilidade | ⬜ |

### Ciclo de vida implementado (`services/lifecycle.py`)
`New → Assigned → In Progress → Resolved → Closed`, com reabertura (`Resolved/Closed → In Progress`) e retorno `Assigned → New`.

### Endpoints principais
- `/tickets` (GET lista, POST, GET/PATCH/DELETE `/{id}`, `/{id}/history`, `/{id}/transitions`, `/{id}/sla`)
- `/analytics/overview`, `/by-category`, `/by-priority`, `/by-agent`, `/sla-compliance`, `/backlog`, `/trend`, `/pipeline-report`
- entidades: `/customers` etc.

### Testes
52 testes pytest, incluindo `test_fresh_database.py` (banco novo criado pelos scripts do compose).

### Dívidas técnicas conhecidas
1. **Sem CI:** não existe `.github/workflows`.
2. **Migrations ad hoc:** sem ferramenta de versionamento (Alembic é o caminho natural). Cada migração nova precisa ser montada no `docker-compose.yml` para valer em banco novo; em volume já existente, é aplicada à mão.
3. **Dataset quase todo fechado:** backlog ≈ 0, o que limita a demo de SLA "ao vivo". Falta o gerador de tickets abertos.
4. **API sem autenticação** e com as portas do compose abertas em todas as interfaces: não expor fora da máquina.
5. **Pipeline sem `requirements`:** `analytics/venv` existe só localmente.
6. Painel e docs misturam PT e EN → definir padrão (sugestão: código e API em EN, docs e painel em PT-BR).
7. **Portfólio:** falta `docs/portfolio/v5.1.md` (post e bullets), a escrever quando a V5.1 fechar.

---

## 3. NEXT MOVE

### Passo 1: fechar a V5.1 "Vitrine" ← começar aqui
- [ ] **CI no GitHub Actions** (`.github/workflows/test.yml`): pytest com Postgres a cada push/PR. Os testes leem `DATABASE_URL` (usuário e senha) e conectam em `localhost:5436`, no banco `POSTGRES_TEST_DB`.
- [ ] **Badge de CI** no README.
- [ ] **Gerador de tickets abertos** `database/seeds/generate_open_tickets.py`: N tickets com datas relativas a "agora", para o painel mostrar `at_risk` e `breached`. Depois, refazer o print.
- [ ] `docs/portfolio/v5.1.md`.

**Aceite:** CI verde e painel com backlog > 0 e SLAs em risco.

### Passo 2: V6 Automação (n8n)
- [ ] Adicionar `n8n` ao `docker-compose.yml` (perfil `automation`, para não pesar o setup básico).
- [ ] Detectar mudança de estado de SLA (`on_track → at_risk`, `→ breached`) ou reabertura. Começar com o n8n consultando `/analytics/backlog` por agendamento, mais simples que webhook, e documentar a decisão.
- [ ] Workflows em JSON em `automation/n8n/`: alerta de SLA em risco, escalonamento de breach e resumo diário.
- [ ] Testes de contrato do endpoint.
- [ ] `docs/automation.md` com diagrama dos fluxos.

**Aceite:** demo reproduzível em que um ticket gerado entra em `at_risk` e dispara a notificação; prints no `docs/portfolio/`.

### Passo 3: V7 IA assistida
- Classificar categoria/prioridade a partir do texto do ticket (`description`, com seed sintético).
- Sugerir resolução a partir de tickets resolvidos parecidos.
- **Obrigatório:** fallback por regras sem chave de API; acurácia medida num conjunto rotulado; nunca bloquear o fluxo do ticket.

### Passo 4: V8 Produção
Alembic, logs estruturados, `/metrics` ou equivalente, deploy demo com dados sintéticos.

---

## 4. Regras do projeto (guardrails)

- **Não quebrar o histórico:** `script.R`, `data/tickets.csv` e `charts/` ficam intactos (V0 reproduzível).
- **Uma versão = uma branch + PR** com descrição, checklist de aceite e prints.
- **Commits convencionais:** `feat(scope):`, `fix:`, `docs:`, `test:`, `chore:`.
- **Testes antes de declarar pronto.** Nenhuma versão é ✅ com CI vermelho.
- **Dados sempre simulados.** Nada de ticket, nome ou e-mail real de empresa onde o Kelvin trabalhou.
- **Honestidade no portfólio:** os textos de LinkedIn e CV descrevem o que o projeto faz, com dataset simulado. Nada de métricas inventadas de "impacto em empresa".
- **Simplicidade primeiro:** é portfólio de uma pessoa. Prefira a solução que roda com `docker compose up` a arquiteturas que exigem cloud paga.

---

## 5. Entregável de portfólio por versão (agente Docs/Portfólio)

Ao fechar cada versão, gerar em `docs/portfolio/vX.md`:
1. **Print/GIF** da funcionalidade
2. **Post de LinkedIn** (PT-BR, 120–180 palavras): problema de suporte → o que foi construído → o que aprendeu → link do repo
3. **1–2 bullets de CV**, por exemplo: *"Desenvolvi plataforma ITSM de portfólio (FastAPI + PostgreSQL) com motor de SLA, ciclo de vida de chamados e painel operacional, com 50+ testes automatizados."*
4. **Termos para recrutador/ATS:** ITSM, SLA, FRT, backlog, triagem, Python, SQL, FastAPI, Docker, n8n

---

## 6. Ao terminar cada sessão, o agente deve

1. Atualizar a tabela de **STATUS** (versão e dívidas).
2. Reescrever o **NEXT MOVE** com o próximo passo concreto.
3. Registrar decisões técnicas em `docs/decisions.md` (data, decisão, motivo, alternativa descartada).
4. Responder com: o que mudou · o que testou · o que ficou pendente · próximo passo.
