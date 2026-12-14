# Auditoria do SupportOps

## Validação da V5.1

Revisão de 14 de dezembro de 2026 no checkout `feat/v5.1-vitrine`.

| Área | Evidência |
| --- | --- |
| Instalação | Stack isolada em Docker com volume novo. PostgreSQL aplicou schema, seed e migração. API e banco responderam aos health checks. |
| Qualidade | 55 testes pytest passaram no banco dedicado. A [execução do GitHub Actions no commit publicado `5f1ac16`](https://github.com/kelvnnicolas/ticket-analysis/actions/runs/49285356249) também passou. |
| Dados | O painel exibiu 200 chamados históricos e 15 abertos, com 5 em dia, 5 em risco e 5 vencidos. O pipeline em lote gerou quatro CSVs e o relatório JSON. |
| Atendimento | O fluxo de VPN foi exercitado no navegador. Registro, atribuição, atendimento, resolução, reabertura e fechamento apareceram no detalhe e no histórico. A API retornou `409` ao tentar atribuir diretamente um chamado fechado. |
| ITSM | O [guia de demonstração](itsm-demo.md) relaciona o fluxo local a práticas documentadas no Jira Service Management Cloud e no ServiceNow ITSM. Os exercícios nos fornecedores dependem de instâncias de laboratório. |

A confirmação de status no painel agora exibe o ID do chamado e atualiza o detalhe e a linha do tempo. O painel interpreta os carimbos da API como UTC antes de convertê-los para a hora local, e o Compose publica as portas em loopback.

### Limites observados

- As regras do SLA demonstram tempo corrido desde a abertura. A prioridade é escolhida pelo operador. A primeira resposta representa o início do atendimento. [Definições de métricas](metrics.md)
- A API opera sem autenticação. O histórico registra status, horário, nota e agente atribuído quando disponível. A identidade de quem executou a ação exigiria autenticação e vinculação ao evento.
- A série `/analytics/trend` retorna datas com ao menos uma abertura. Resoluções em dias sem abertura ficam fora do gráfico de tendência. As contagens agregadas e a fila vêm de consultas próprias.
- A suíte executada usa o cliente de testes atual do FastAPI, que emitiu um aviso de depreciação sobre `httpx` no `TestClient`.

## Registro histórico da V0

### Estado inicial e arquitetura

O repositório `ticket-analysis` nasceu como uma demonstração de análise exploratória em R/RStudio de uma base de suporte de TI.

**Estrutura de Diretórios atual:**
- `data/` (Contém o dataset `tickets.csv`)
- `charts/` (Contém gráficos em formato .png gerados pelo R)
- `script.R` (Script principal que executa a análise exploratória)
- `README.MD` (Documentação do projeto de Data Analysis)
- `ticket-analysis.Rproj` (Arquivo de configuração do RStudio)

**Fluxo de Dados Atual:**
Dataset local CSV (`data/tickets.csv`) -> R (tidyverse, lubridate) -> Visualizações em PNG (`charts/`)

**Dependências atuais:**
- Linguagem R
- Pacotes R: `tidyverse` (`dplyr`, `ggplot2`), `lubridate`

### Dados existentes na V0
O projeto usa um arquivo de dados tabulares estruturados simulando um log de incidentes fechados.
- **Tamanho do Dataset:** 200 registros.
- **Valores Ausentes:** 0.
- **Colunas e Tipos:**
  - `ticket_id` (Inteiro, único para cada ticket)
  - `date_opened` (String de Data no formato `YYYY-MM-DD`)
  - `category` ("Network", "Hardware", "Software", "Access")
  - `priority` ("Low", "Medium", "High")
  - `issue_type` ("Printer Error", "Password Reset", "VPN Issue", "Slow Performance")
  - `operating_system` ("Linux", "Windows", "macOS")
  - `resolution_time_hours` (Numérico contínuo, de 1.10 a 71.50)

### Métricas da V0
O script original em R (`script.R`) calcula e gera visualizações para:
- **Volume de Tickets por Categoria** (`tickets_by_category`)
- **Tempo Médio de Resolução por Prioridade** (`resolution_time`)
- **Ranking de Problemas Principais** (`top_issues`)

*(Nota: O README menciona "Resolution time distribution", mas o `script.R` não implementa nativamente, embora existam gráficos extras como `resolutiontime.png` no diretório `charts/` indicando testes locais prévios).*

### Oportunidades identificadas na V0

**O que Reutilizar:**
- Todo o dataset atual (`tickets.csv`) será utilizado como seed para as tabelas base.
- O script R deve ser preservado para garantir a reprodutibilidade original, validando os requisitos de não destruição do histórico.
- Os insights do README serão mantidos.

**Problemas / Limitações do Dataset Atual (Visão Operacional):**
- Ausência de SLA deadlines explícitos (tem apenas o tempo de resolução final).
- Não há informações de agentes assinalados (`assignee`), solicitantes (`requester`), canais e histórico de status. O log reflete tickets já concluídos de forma simplificada, necessitando evolução no Modelo de Dados relacional para simular um ambiente ITSM real transacional.

**Oportunidades e Plano Recomendado (Próximas Escadas):**
- **Escada 1 (Data Model):** Planejar esquema relacional PostgreSQL (`tickets`, `categories`, `agents`, `customers`, `sla_policies`). Realizar seed expandindo inteligentemente as lacunas atuais com base nos 200 tickets já existentes.
- **Escada 2 (Python/Pandas):** Migrar a responsabilidade do cálculo dessas 3 métricas base e adicionar novas exigidas usando Python em cima do Postgres.
- **Escada 3 (FastAPI):** Desenvolver API REST com base nas tabelas criadas.
- **Escadas Seguintes:** Implementar SLAs e Status, que trarão dinâmica transacional para o que hoje é um dataset estático, sem perder o registro histórico da V0.
