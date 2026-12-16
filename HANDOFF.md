# HANDOFF — SupportOps (ex-"IT Support Ticket Analysis")

> Prompt de continuidade para o agente que vai assumir o projeto.
> Repositório `github.com/kelvnnicolas/ticket-analysis`. Atualizado em 15/dez/2026, com a V5.1 e o painel Shiny mergeados na `main`.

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

## 2. STATUS (estado real do repo em 15/dez/2026)

### Stack
- **Banco:** PostgreSQL 15 (Docker) — `supportops_db` na porta **5435**, `supportops_db_test` na **5436** (tmpfs)
- **Backend:** FastAPI + SQLAlchemy 2.0.x (teto `<2.1`, porque o projeto usa psycopg2) + Pydantic v2 — container `supportops_api` na porta **8010**
- **Painel analítico em R/Shiny:** `shiny/`, só leitura no banco, SLA e métricas reimplementados em R e conferidos com a API por `shiny/tests/test_parity.R`. Rodar: `Rscript shiny/install.R` e `Rscript -e 'shiny::runApp("shiny")'` na raiz.
- **Analytics:** Python/Pandas (`analytics/pipeline.py`, com `extraction/`, `transformation/`, `metrics/`)
- **Legado V0:** `script.R` + `charts/*.png` (manter intacto: é o histórico reproduzível)
- **Subir a demo:** `docker compose up -d --build --wait api` → painel `/ui`, docs `/docs`. O banco de testes é iniciado separadamente.

### Roadmap
| Versão | Entrega | Status |
|---|---|---|
| V0 | EDA em R (volume por categoria, tempo por prioridade, top issues) | ✅ |
| V1 | Modelo relacional PostgreSQL (tickets, categories, agents, customers, sla_policies, status history) + seed | ✅ |
| V2 | Pipeline Pandas: volume, tempo médio/mediano de resolução, FRT, SLA compliance, por categoria/prioridade/agente | ✅ |
| V3 | API REST: CRUD, paginação, filtros, bloco SLA, health check | ✅ |
| V4 | Máquina de estados do ciclo de vida + histórico + motor de SLA (`on_track` / `at_risk` ≥80% / `breached` / `met`) | ✅ |
| V5 | Painel web servido pela API: KPIs, gráficos SVG, backlog, tabela com filtros, registro manual de incidente | ✅ |
| V5.1 | README, `.env`, print do painel, instalação em banco vazio, gerador e CI | ✅ mergeada na `main` (PR 1). |
| V5.1 | Apresentação para recrutadores e clientes, roteiro de incidente de VPN e exercícios de Jira Service Management e ServiceNow ITSM | Validados localmente e documentados no [guia ITSM](docs/itsm-demo.md). O post ainda não foi publicado. |
| V5.2 | Painel analítico em Shiny: menu de vidro, filtros com chips, detalhe do chamado, exportação CSV | ✅ mergeada na `main` (PR 2). Seção "UI & Design" no README. |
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
57 testes pytest passaram no checkout local, incluindo dois novos casos do gerador. No Shiny, `shiny/tests/test_logic.R` e `shiny/tests/test_parity.R` passaram localmente. [Evidências da revisão](docs/project-audit.md#validação-da-v52)

### Dívidas técnicas conhecidas
1. **CI sem lint nem cobertura:** o workflow `tests` roda só o pytest e um teste de fumaça.
2. **Migrations ad hoc:** sem ferramenta de versionamento (Alembic é o caminho natural). Cada migração nova precisa ser montada no `docker-compose.yml` para valer em banco novo; em volume já existente, é aplicada à mão.
3. **Tickets abertos e histórico envelhecem:** os do gerador passam de `at_risk` para `breached`, e o histórico fica para trás. Rodar com `--replace --rebase-history` antes de uma demo.
4. **API sem autenticação:** o Compose padrão publica as portas em `127.0.0.1`. A demo destina-se à instalação local.
5. **Indicadores:** o pipeline em lote e o painel têm populações diferentes quando há chamados sem agente ou sem SLA. A [referência de métricas](docs/metrics.md) explicita a diferença.
6. Painel e docs misturam PT e EN → definir padrão (sugestão: código e API em EN, docs e painel em PT-BR).
7. **CI sem testes em R:** o workflow não instala R, então `shiny/tests/` não roda no GitHub Actions.
8. **Shiny sem data de carga:** o banco não registra quando os dados entraram; o rodapé mostra só a hora da leitura. Não verificado: Safari, celular real, leitor de tela e o fundo sem `backdrop-filter`.
9. **Laboratórios externos:** os roteiros de Jira Service Management e ServiceNow foram conferidos na documentação oficial. A execução nos produtos depende de acesso a ambientes de laboratório.

---

## 3. NEXT MOVE

### Passo 1: fechar a vitrine ← começar aqui
- [x] V5.1 e painel Shiny mergeados na `main` (PR 1 e PR 2), CI verde.
- [ ] Conferir a renderização do README e do diagrama Mermaid no GitHub.
- [x] Gerador com `--replace --rebase-history` rodado em 15/12; repetir antes de cada apresentação.
- [x] Revisar os textos de LinkedIn Projetos, GitHub About, GitHub Projects e post. [Material de portfólio](docs/portfolio/v5.1.md)
- [ ] Publicar os textos de portfólio escolhidos.
- [ ] Opcional: rodar `shiny/tests/` no CI.

**Aceite:** README com os prints do painel web e do Shiny e fila com SLAs em risco.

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
