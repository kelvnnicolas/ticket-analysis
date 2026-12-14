# SupportOps — ITSM & Analytics Platform

Plataforma de operações de suporte com SLA, ciclo de vida de chamados e painel operacional, construída sobre um **dataset simulado**.

> **EN:** SupportOps is a portfolio ITSM and analytics platform (ticket lifecycle, SLA engine, REST API and operations dashboard) built with PostgreSQL, Python and FastAPI. All data is simulated.

[![tests](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml/badge.svg)](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![Pandas](https://img.shields.io/badge/Pandas-150458?logo=pandas&logoColor=white)
![Docker](https://img.shields.io/badge/Docker_Compose-2496ED?logo=docker&logoColor=white)
![R](https://img.shields.io/badge/R-origem_do_projeto-276DC3?logo=r&logoColor=white)

![Painel operacional do SupportOps: indicadores, gráficos de SLA e backlog](docs/img/dashboard.png)

*Painel `/ui` com o dataset simulado (mais um incidente de teste registrado pelo formulário).*

## Arquitetura

```mermaid
flowchart LR
    CSV["CSV simulado (V0)"] -->|seed| DB[("PostgreSQL")]
    DB --> PD["Pipeline Pandas"]
    DB --> API["API FastAPI"]
    PD -->|relatório em arquivo| API
    API --> UI["Painel /ui"]
```

## Quickstart

Precisa de Git e Docker.

```bash
git clone https://github.com/kelvnnicolas/ticket-analysis.git && cd ticket-analysis
```

```bash
cp .env.example .env
```

```bash
docker compose up -d --build
```

- Painel operacional: <http://localhost:8010/ui>
- Documentação interativa da API: <http://localhost:8010/docs>

A senha em `.env.example` é um valor de exemplo para uso local. A API ainda **não tem autenticação**: não a exponha fora da sua máquina.

Já tinha o banco de uma versão anterior? A senha gravada no volume não muda sozinha. Ajuste sem perder dados (use o mesmo valor que está no seu `.env`):

```bash
docker compose exec db psql -U supportops -d supportops -c "ALTER USER supportops PASSWORD 'troque-esta-senha'"
```

O dataset é todo fechado. Para ver SLA em risco e violado no painel, crie tickets abertos (rode de novo quando quiser; `--replace` troca os gerados antes):

```bash
docker compose exec -T api python - --replace < database/seeds/generate_open_tickets.py
```

## Funcionalidades

- **Motor de SLA:** prazo por prioridade (High 24 h, Medium 48 h, Low 72 h) e estados `on_track`, `at_risk` (a partir de 80% do prazo), `breached` e `met`.
- **Ciclo de vida:** `New → Assigned → In Progress → Resolved → Closed`, com reabertura, histórico e bloqueio de transições inválidas.
- **API REST:** CRUD de chamados, paginação, filtros, busca e health check.
- **Analytics:** volume, tempo de resolução, primeira resposta, conformidade de SLA, backlog e tendência.
- **Painel:** indicadores, gráficos, backlog por urgência, tabela filtrável e registro de incidentes.

## Testes e desenvolvimento

```bash
python3 -m venv backend/venv && backend/venv/bin/pip install -r backend/requirements-dev.txt
```

```bash
docker compose up -d db-test && backend/venv/bin/python -m pytest backend/tests -c backend/pytest.ini
```

API com recarga automática (a `DATABASE_URL` vem do `.env`; pare antes o container da API, que usa a mesma porta):

```bash
docker compose stop api && backend/venv/bin/uvicorn backend.app.main:app --reload --port 8010
```

Referências: [API](docs/api.md) · [modelo de dados](docs/data-model.md) · [métricas](docs/metrics.md) · [decisões](docs/decisions.md)

## Roadmap

| Versão | Entrega | Status |
|---|---|---|
| V0 | Análise exploratória em R | ✅ |
| V1 | Modelo relacional PostgreSQL e seed | ✅ |
| V2 | Pipeline de métricas em Python/Pandas | ✅ |
| V3 | API REST com FastAPI | ✅ |
| V4 | Ciclo de vida de chamados e motor de SLA | ✅ |
| V5 | Painel operacional web | ✅ |
| V6 | Automação com n8n: notificações e alertas | ⬜ |
| V7 | IA assistida: classificação e sugestão de resolução | ⬜ |
| V8 | Produção: CI/CD, migrations versionadas, observabilidade | ⬜ |

## Origem do projeto

O SupportOps começou como uma análise em R de 200 chamados de TI simulados ([data/tickets.csv](data/tickets.csv)), que continua reproduzível: abra `ticket-analysis.Rproj` no RStudio e execute `script.R` (usa `tidyverse` e `lubridate`; os gráficos vão para [charts/](charts/)).

**Objetivo:** entender a distribuição dos chamados por categoria, o tempo de resolução por prioridade e os problemas recorrentes.

**O que o dataset simulado mostra:**

- Hardware é a categoria com mais chamados (65 de 200), seguida de Software (53).
- Chamados de prioridade alta têm o maior tempo médio de resolução (37,7 h, contra 31,9 h na prioridade média e 33,6 h na baixa).
- Há quatro tipos de problema; os mais frequentes são erro de impressora (57) e lentidão (54).

**Recomendações a partir da análise:** automatizar pedidos repetitivos (como redefinição de senha), melhorar a base de conhecimento e revisar a triagem de prioridade alta.

## Contato

[Kelvin no GitHub](https://github.com/kelvnnicolas). Aberto a oportunidades em **Suporte Técnico / Support Operations, Dados e Backend**.
