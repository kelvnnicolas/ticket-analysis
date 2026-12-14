# TAREFA — SupportOps V5.1 "Vitrine" · Parte 1: README + `.env`

> Leia antes: `HANDOFF.md` (missão, agentes, guardrails) e `CHECKLIST.md` (estado técnico).
> Repo local: `~/Desktop/projects/ticket-analisys` · remote `kelvnnicolas/ticket-analysis` · base: `main @ e50277b`

## Contexto validado (13/dez/2026)
- O repositório local está igual ao GitHub: mesmo commit `e50277b`, nenhum commit pendente de envio.
- Única diferença: `CHECKLIST.md` está **não rastreado** (criado em 12/out).
- `.kilo/worktrees/fearless-thrill` é um worktree antigo (`3b8cedd`, anterior ao backend). Não tem trabalho novo e já é ignorado pelo `.gitignore`. Ignore.
- V0 a V5 estão entregues. V6 a V8 não começaram.

## Objetivo
Quem abrir o repositório entende o projeto em 30 segundos, e o setup não expõe senha.

## Escopo
Branch: `feat/v5.1-vitrine`

### 1. Versionar o checklist
- Commitar `CHECKLIST.md` (`docs: add project checklist`).
- Corrigir duas imprecisões nele:
  - os testes ficam em `backend/tests/`, não em `backend/app/tests/`;
  - "README atualizado" só será verdade depois desta tarefa.

### 2. Segredos → `.env`
- Criar `.env.example` com `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_TEST_DB`, `DATABASE_URL`, `API_PORT=8010`.
- No `docker-compose.yml`, trocar os valores fixos por `${VAR}` (serviços `db`, `db-test` e `api`).
- `.env` já está no `.gitignore`. Confirme que ele **não** vai para o commit.
- Atualizar os comandos do `CHECKLIST.md` e do README, que hoje mostram `password` no `DATABASE_URL`.
- Aceite: `cp .env.example .env && docker compose up -d --build` sobe limpo; os 51 testes continuam passando.

### 3. README reescrito (topo)
Nova ordem:
1. **SupportOps — ITSM & Analytics Platform** + uma frase de valor: plataforma de operações de suporte com SLA, ciclo de vida de chamados e painel operacional, construída sobre um dataset simulado.
2. Badges (stack). O badge de CI entra na próxima tarefa.
3. Print do painel `/ui` em `docs/img/dashboard.png`. Se o agente não conseguir tirar o print, deixe o placeholder e uma nota TODO para o Kelvin.
4. Arquitetura em Mermaid: `CSV (V0) → PostgreSQL → Pandas pipeline / FastAPI → Painel /ui`.
5. Quickstart em 3 comandos.
6. Funcionalidades (SLA engine, lifecycle, analytics, painel), em bullets curtos.
7. Roadmap V0 a V8 (tabela).
8. "Origem do projeto": a análise original em R. Mova para cá o conteúdo antigo de Objectives, Insights e Recommendations, resumido.
9. Contato. Ajustar o texto atual para: aberto a oportunidades em **Suporte Técnico / Support Operations, Dados e Backend**. Não apresentar o suporte como ponte.

Idioma: README em PT-BR com um resumo curto em EN no topo.

### 4. Limpeza
- `git rm --cached charts/.DS_Store`.

## Fora do escopo (próximas tarefas)
CI no GitHub Actions, gerador de tickets abertos, Alembic, autenticação e n8n.

## Guardrails
- Não alterar `script.R`, `data/tickets.csv` nem os PNGs de `charts/`.
- Não inventar métricas de impacto. O dataset é simulado e o README deve dizer isso.
- Commits convencionais, um por item. Abra um PR para `main` com checklist de aceite e o print.

## Ao terminar, responda com
O que mudou · resultado do pytest · o que ficou pendente · próximo passo sugerido.
