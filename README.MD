# SupportOps | Gestão de incidentes e SLA

[![tests](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml/badge.svg)](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml)

**Quais chamados exigem ação agora, quem está atendendo e quanto tempo resta?** O SupportOps reúne essas respostas em um painel de service desk. A demonstração acompanha a operação desde o registro de um incidente até a resolução, com fila por prazo, histórico de atendimento e indicadores para a liderança.

Projeto de portfólio de **Support Operations, ITSM e engenharia de dados**, com 200 chamados históricos simulados e 15 chamados abertos gerados para a demo.

> **EN** · SupportOps is a local IT service desk demo with an SLA-prioritized queue, incident lifecycle, status history and operational analytics. Built with FastAPI, PostgreSQL and Docker, using synthetic data.

[Rodar a demo](#rode-a-demo) · [Roteiro de apresentação](docs/portfolio/v5.1.md) · [Jira Service Management e ServiceNow](docs/itsm-demo.md) · [GitHub Actions](https://github.com/kelvnnicolas/ticket-analysis/actions/workflows/test.yml)

![Painel do SupportOps com contadores de chamados vencidos, em risco e em dia acima da fila](docs/img/dashboard.png)

## O que a demo mostra

| Decisão no service desk | Evidência no SupportOps |
| --- | --- |
| **Qual incidente atender primeiro?** | A fila ordena chamados abertos pelo prazo de resolução. Os casos em risco aparecem a partir de 80% do prazo consumido. |
| **Quem está conduzindo o atendimento e o que já foi feito?** | O chamado reúne responsável, status, prazo e histórico de transições com data e notas. A API valida as mudanças de estado. |
| **Onde revisar a triagem ou a meta de SLA?** | O painel mostra conformidade por prioridade e tempo de resolução médio e P90. Na base simulada, **54 de 74** chamados de prioridade alta venceram o prazo de 24 h. |

## Rode a demo

Na raiz do repositório, com Docker e Docker Compose, copie o `.env.example` em uma instalação nova e suba a API e o banco.

```bash
cp .env.example .env
docker compose up -d --build --wait api
docker compose exec -T api python - --replace < database/seeds/generate_open_tickets.py
```

Abra o [painel operacional](http://localhost:8010/ui) ou explore a [API no Swagger](http://localhost:8010/docs). A configuração padrão publica as portas em `127.0.0.1`. A API permite escrita sem autenticação e é destinada à demonstração local.

Em um banco novo, o painel começa com **215 chamados**, dos quais **15 abertos**. Logo após gerar a fila, há 5 em dia, 5 em risco e 5 vencidos. Rode o gerador novamente antes de apresentar. `--replace` substitui os chamados marcados pelo gerador e preserva os registros manuais.

1. Na **Fila**, veja os contadores por situação de prazo e o backlog. Identifique um chamado vencido e outro em risco, e use o tempo restante para justificar a ordem de atendimento.
2. Em **Novo incidente**, registre `VPN indisponível para a equipe financeira` com categoria **Rede** (`Network` na API), prioridade **Alta** (`High`) e um agente. Avance de **Novo** a **Atribuído**, **Em andamento** e **Resolvido**. Confirme a nota no histórico e o SLA **Cumprido**.
3. Reabra o chamado como **Em andamento**. O incidente volta ao backlog, conserva o histórico e volta a contar a partir da abertura original. [Roteiro completo e critérios de aceite](docs/itsm-demo.md#demonstração-no-supportops)

## ITSM aplicado

O **Jira Service Management** contextualiza tipos de solicitação, filas de agentes, JQL e metas de SLA. O **ServiceNow ITSM** contextualiza triagem por impacto e urgência, atribuição e registros de **Task SLA**. O guia aplica o mesmo incidente de VPN aos dois produtos e mostra como comparar as regras com as da demo. A execução do SupportOps usa sua própria API e seu banco, com Jira Service Management e ServiceNow como referências de processo. [Guia de ITSM](docs/itsm-demo.md)

## Arquitetura e qualidade

```mermaid
flowchart LR
    Seed["Dataset simulado + gerador de backlog"] --> DB[("PostgreSQL 15")]
    DB <--> API["FastAPI · chamados, SLA e métricas ao vivo"]
    API <--> UI["Painel web · HTML, CSS e JavaScript"]
    DB --> Batch["Python / Pandas · análise em lote"]
    Batch --> Files["Relatórios CSV e JSON"]
```

O motor de SLA usa horas corridas, com metas de **24 h, 48 h e 72 h** conforme a prioridade. O indicador de primeira resposta mede o intervalo entre **Novo** e **Em andamento** como aproximação do início do atendimento. A conformidade usa os chamados resolvidos ou fechados com política vinculada. [Definições e limites das métricas](docs/metrics.md)

A suíte pytest cobre transições, reabertura, SLA, consultas e inicialização em banco vazio. O GitHub Actions executa a suíte e testa a API em uma stack criada pelo Compose.

```bash
python3.13 -m venv backend/venv
backend/venv/bin/pip install -r backend/requirements-dev.txt
docker compose up -d --wait db-test
backend/venv/bin/python -m pytest backend/tests -c backend/pytest.ini
```

[API e desenvolvimento](docs/api.md) · [Modelo de dados](docs/data-model.md) · [Decisões técnicas](docs/decisions.md) · [Checklist de evolução](CHECKLIST.md)

## UI & Design

Além do painel operacional, o repositório tem um painel analítico em R/Shiny, em [`shiny/`](shiny/). Ele só lê o banco e repete as regras de SLA e métricas da API.

![Painel analítico em Shiny com menu lateral translúcido, filtros, indicadores e gráficos](docs/img/shiny-desktop.png)

Com o banco da demo no ar, na raiz do repositório (R 4.5):

```bash
Rscript shiny/install.R
Rscript -e 'shiny::runApp("shiny", launch.browser = TRUE)'
```

A conexão usa `SUPPORTOPS_DB_HOST`, `_PORT`, `_USER`, `_PASSWORD` e `_NAME`; sem elas, lê os `POSTGRES_*` do `.env` e conecta em `127.0.0.1:5435`. Testes: `Rscript shiny/tests/test_logic.R` (sem banco) e `Rscript shiny/tests/test_parity.R` (compara os números com a API no ar).

| Componente | Comportamento |
| --- | --- |
| Menu lateral | Seis visões, badges de abertos e de SLA vencido, busca por número ou tela (`Ctrl+K` / `⌘K`), modo só ícones; no celular vira gaveta |
| Filtros | Prioridade, categoria, status, analista, período (7d, 30d, 90d, tudo) e só fora do SLA, com chips removíveis |
| Estados | Skeleton na carga, tela vazia com limpeza de filtros, erro de conexão com nova tentativa e avisos no canto |
| Chamados | Tabela com pílulas, detalhe em painel lateral com histórico e exportação CSV |
| Ajuda | Tooltips em MTTR, FRT e conformidade, popover com a conta da conformidade e accordion de metodologia |

Decisões de motion:

- Indicador do menu desliza em 280 ms (`cubic-bezier(.2,.8,.2,1)`); micro-interações em 150 ms; painéis em 250 ms; nada passa de 400 ms.
- Animam-se `opacity` e `transform`; a largura do menu é a exceção, e o fim dela redimensiona os gráficos.
- A troca de filtro faz um fade em CSS nos gráficos, sem animar os dados do plotly; os KPIs contam só na primeira carga.
- `prefers-reduced-motion` desliga transições, shimmer e contagem.
- `backdrop-filter` só no menu, com fundo sólido onde não há suporte. Uma cor de destaque; vermelho apenas para SLA vencido e erro.

Limites: os dados não registram a data da carga, então o rodapé mostra quando o banco foi lido. O período conta a partir do chamado mais recente. No celular, as tabelas rolam na horizontal.

[Celular](docs/img/shiny-mobile.png) · [menu no celular](docs/img/shiny-mobile-menu.png) · [detalhe do chamado](docs/img/shiny-detalhe.png)

## Origem do projeto

O SupportOps, antes **IT Support Ticket Analysis**, começou com [uma análise exploratória em R](script.R) dos [200 chamados simulados](data/tickets.csv). A análise de categorias e tempos de resolução evoluiu para uma fila operacional de incidentes. Para reproduzir a etapa inicial, abra `ticket-analysis.Rproj` no RStudio e execute `script.R` com `tidyverse` e `lubridate`. Os resultados históricos estão em [charts/](charts/).

**Kelvin** · [GitHub](https://github.com/kelvnnicolas) · Suporte técnico, Support Operations, dados e backend.
