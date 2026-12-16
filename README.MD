# SupportOps | Gestão de incidentes e análise de SLA

O **SupportOps** é um projeto de portfólio de operações de suporte. Na **fila operacional**, o analista vê qual chamado está prestes a vencer, quem está atendendo e o histórico do caso. No **painel analítico em R/Shiny**, a liderança investiga onde os prazos estouram e exporta o recorte para revisão com a equipe.

Demonstração local com **200 chamados históricos simulados** e **15 chamados abertos gerados**. A aplicação usa FastAPI, PostgreSQL, R/Shiny e Docker Compose.

[![Testes do backend](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml/badge.svg)](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml)

[Rode a demo](#rode-a-demo) · [Painel R/Shiny](#painel-analítico-em-rshiny) · [Roteiro de apresentação](docs/portfolio/v5.1.md#roteiro-de-três-minutos) · [Guia ITSM](docs/itsm-demo.md)

![Fila do SupportOps com próximo vencimento, contadores por estado e barras de consumo do SLA](docs/img/dashboard.png)

## O que a demo mostra

| Decisão | O que conferir |
| --- | --- |
| **Qual chamado atender primeiro?** | Filtre a fila por vencidos, em risco ou em dia. A régua marca 80% do prazo consumido e o próximo vencimento abre o chamado diretamente. |
| **O que já foi feito no incidente?** | No detalhe, confira o responsável, o prazo e o histórico de status com notas. A API valida cada transição, inclusive na reabertura. |
| **Qual prioridade merece revisão?** | No cenário simulado, **54 dos 74** chamados de alta prioridade já resolvidos ultrapassaram a meta de 24 h. O painel analítico permite investigar o recorte por período, prioridade e categoria. |

## Rode a demo

Na raiz do repositório, com Docker e Docker Compose, copie o `.env.example` em uma instalação nova e suba a API e o banco.

```bash
cp .env.example .env
docker compose up -d --build --wait api
docker compose exec -T api python - --replace < database/seeds/generate_open_tickets.py
```

Abra a [fila operacional](http://localhost:8010/ui) ou o [Swagger da API](http://localhost:8010/docs). A configuração padrão publica as portas em `127.0.0.1`. A API permite escrita sem autenticação e se destina à demonstração local.

Em um banco novo, são **215 chamados**. Logo após gerar a fila, há 5 em dia, 5 em risco e 5 vencidos. Execute o gerador antes de apresentar para renovar os prazos da fila. `--replace` substitui apenas os chamados criados pelo próprio gerador.

1. Na **Fila**, compare um chamado vencido com outro em risco e abra o próximo vencimento.
2. Em **Novo incidente**, registre uma falha de VPN com prioridade **Alta**, categoria **Rede** e um agente. Avance até **Resolvido** e confira a nota no histórico.
3. Reabra o incidente como **Em andamento** e confirme seu retorno à fila com o prazo original. [Cenário completo](docs/itsm-demo.md#demonstração-no-supportops)

## Painel analítico em R/Shiny

O Shiny consulta o mesmo PostgreSQL em modo somente leitura. Use-o para comparar conformidade, tempos de atendimento e volume, filtrar por período e prioridade, abrir o histórico de um chamado e exportar os dados filtrados em CSV.

![Detalhe de chamado no painel analítico em Shiny, com prazo, prioridade e histórico](docs/img/shiny-detalhe.png)

Com o banco da demo no ar, execute na raiz do repositório com R 4.5.

```bash
Rscript shiny/install.R
Rscript -e 'shiny::runApp("shiny", host = "127.0.0.1", port = 3838)'
```

Abra o [painel analítico](http://127.0.0.1:3838). A conexão usa `SUPPORTOPS_DB_HOST`, `SUPPORTOPS_DB_PORT`, `SUPPORTOPS_DB_USER`, `SUPPORTOPS_DB_PASSWORD` e `SUPPORTOPS_DB_NAME`. Por padrão, o aplicativo lê os `POSTGRES_*` do `.env` e conecta em `127.0.0.1:5435`.

[Visão geral do Shiny](docs/img/shiny-desktop.png) · [Versão mobile](docs/img/shiny-mobile.png) · [Decisões de UI e UX](docs/design-painel.md)

## ITSM aplicado

O [guia ITSM](docs/itsm-demo.md) documenta o mesmo incidente de VPN em dois roteiros de laboratório independentes da execução local do SupportOps. No **Jira Service Management Cloud**, o foco é triagem em filas, JQL e condições de SLA. No **ServiceNow ITSM**, o foco é prioridade por impacto e urgência, atribuição e acompanhamento do **Task SLA**.

## Arquitetura e verificação

```mermaid
flowchart LR
    Seed["Dataset simulado e gerador de chamados"] --> DB[("PostgreSQL 15")]
    DB <--> API["FastAPI · chamados, SLA e métricas"]
    API <--> UI["Fila operacional · HTML, CSS e JavaScript"]
    DB --> Shiny["R/Shiny · análise, histórico e CSV"]
    DB --> Batch["Python/Pandas · relatórios em lote"]
```

O SLA conta horas corridas, com metas de **24 h, 48 h e 72 h** conforme a prioridade. O FRT da demo usa a primeira entrada em **Em andamento** como aproximação do início do atendimento. A conformidade considera chamados resolvidos ou fechados com política vinculada. [Definições das métricas](docs/metrics.md)

O GitHub Actions executa o pytest e um teste da API em banco novo. Os testes locais em R cobrem filtros, regras de SLA, exportação e paridade de indicadores com a API.

```bash
python3.13 -m venv backend/venv
backend/venv/bin/pip install -r backend/requirements-dev.txt
docker compose up -d --wait db-test
backend/venv/bin/python -m pytest backend/tests -c backend/pytest.ini

Rscript shiny/tests/test_logic.R
# Com API e banco da demo ativos
Rscript shiny/tests/test_parity.R
```

[API e desenvolvimento](docs/api.md) · [Modelo de dados](docs/data-model.md) · [Auditoria técnica](docs/project-audit.md) · [Checklist](CHECKLIST.md)

## Origem do projeto

O SupportOps começou como **IT Support Ticket Analysis**, uma [análise exploratória em R](script.R) de [200 chamados simulados](data/tickets.csv). A análise evoluiu para uma fila operacional e um painel analítico. A etapa original continua disponível em `ticket-analysis.Rproj` e usa `tidyverse` e `lubridate`. [Gráficos da análise original](charts/)

**Kelvin** · Suporte técnico, Support Operations, dados e backend. [GitHub](https://github.com/kelvnnicolas)
