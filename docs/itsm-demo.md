# Guia de demonstração ITSM

O SupportOps demonstra **gestão de incidentes** com dados simulados. Este guia usa o mesmo caso para explicar triagem, atribuição, restauração e SLA. A demonstração executada usa FastAPI e PostgreSQL locais. As seções de Jira Service Management Cloud e ServiceNow ITSM são roteiros de laboratório baseados na documentação oficial, para execução independente nas respectivas instâncias.

## Cenário de triagem

**VPN indisponível para a equipe financeira durante o fechamento.** O time perdeu o acesso remoto a um sistema necessário para cumprir um prazo no mesmo dia e está sem alternativa temporária. É um incidente porque houve interrupção de um serviço existente. Pedir acesso à VPN para uma pessoa recém-contratada seria uma solicitação de serviço. [Categorias de trabalho no Jira Service Management](https://support.atlassian.com/jira-service-management-cloud/docs/whats-the-difference-between-request-types-and-issue-types/)

- **Impacto.** O fechamento financeiro de uma equipe está bloqueado.
- **Urgência.** O prazo vence hoje e a equipe está sem alternativa.
- **Decisão.** Atribuir o caso ao suporte de rede e selecionar **Alta** (`High` na API) no SupportOps, com meta de 24 h corridas. A matriz de impacto e urgência é discutida na triagem. O formulário recebe a prioridade já decidida.
- **Critério de resolução.** O solicitante confirma que voltou a acessar o sistema pela VPN. Registre a evidência na nota de resolução. Se a falha voltar, reabra o chamado e preserve a linha do tempo.

## Demonstração no SupportOps

Use o [quickstart](../README.MD#rode-a-demo) para carregar a base e abra o [painel](http://localhost:8010/ui).

| Etapa | Ação e evidência esperada |
| --- | --- |
| 1. Priorizar | Na lista **Chamados abertos**, encontre um chamado **Vencido** e outro **Em risco**. Em uma instalação limpa, logo após gerar a fila, o backlog tem 15 chamados, com 5 em cada estado de SLA aberto. Mostre a diferença entre tempo restante negativo e positivo. |
| 2. Registrar | Em **Novo incidente**, use o título do cenário, categoria **Rede**, prioridade **Alta**, um agente e um solicitante fictícios. O detalhe mostra **Novo**, SLA **Em dia** e prazo de 24 h a partir da abertura. |
| 3. Atender | No detalhe, selecione **Alterar status** e avance para **Atribuído** e para **Em andamento**. A nota `Suporte de rede investigando autenticação da VPN` aparece junto da transição. A entrada em **Em andamento** marca o início do atendimento usado no cálculo do indicador. |
| 4. Resolver | Mova para **Resolvido** com a nota `Acesso restaurado. Solicitante confirmou login no sistema financeiro pela VPN.` Durante a demo, o detalhe mostra **Cumprido**, a data de resolução e o histórico atualizado. O chamado sai da fila aberta. |
| 5. Reabrir e encerrar | Simule a recorrência e volte a **Em andamento**. O chamado retorna ao backlog com o prazo original. Depois de confirmar a restauração, use **Resolvido** e **Fechado** para demonstrar as duas etapas. |

No detalhe, use o ID do chamado para conferir a mesma evidência no [Swagger](http://localhost:8010/docs).

| Consulta | O que verificar |
| --- | --- |
| `GET /analytics/backlog` | Fila aberta ordenada pelo vencimento e campos `open_count`, `at_risk`, `breached` e `remaining_hours`. |
| `GET /tickets/{id}/sla` | Política aplicada, prazo (`sla_due_at`), tempo restante e estado do SLA. |
| `GET /tickets/{id}/history` | Sequência de estados, horários e notas. |
| `GET /tickets/{id}/transitions` | Estados de destino que a API permite a partir do estado atual. |

Para mostrar a proteção do fluxo, em um chamado **Fechado**, envie `PATCH /tickets/{id}` com `{"status":"Assigned"}` pelo Swagger. A API retorna **409 Conflict**. O modal oferece somente a reabertura para **Em andamento**.

## Mapeamento de práticas

| Prática | SupportOps | Jira Service Management Cloud | ServiceNow ITSM |
| --- | --- | --- | --- |
| Registro e triagem | Chamado com categoria, solicitante, responsável e prioridade escolhida pelo operador. | Um tipo de solicitação apresenta o formulário de entrada. As filas filtram os itens de trabalho para triagem e atribuição. [Tipos de solicitação em filas](https://support.atlassian.com/jira-service-management-cloud/docs/raise-a-request-to-put-into-your-queues/) | Registro **Incident**, com regras configuráveis de prioridade por impacto e urgência. [Regras de prioridade](https://www.servicenow.com/docs/r/it-service-management/incident-management/def-prio-lookup-rules.html) |
| Ciclo de vida | **Atribuído** é um estado local, separado do campo de agente. O histórico registra cada transição. | O tipo de solicitação e o tipo de trabalho determinam o workflow. Use os estados e transições da configuração de laboratório. [Workflows de serviço](https://support.atlassian.com/jira-service-management-cloud/docs/how-do-workflows-issue-types-and-request-types-connect/) | **In Progress** cobre a investigação após atribuição. O modelo de referência também inclui **On Hold** e distingue **Resolved** de **Closed**. [Ciclo de vida de Incident](https://www.servicenow.com/docs/r/it-service-management/incident-management/c_IncidentManagementStateModel.html) |
| SLA de resolução | Uma política por prioridade e relógio contínuo desde a abertura. A reabertura retoma o cálculo com a data original. | As condições do SLA determinam início, pausa e término. As filas podem priorizar pelo indicador de SLA. [Condições de SLA](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-sla-conditions/) · [Filas](https://support.atlassian.com/jira-service-management-cloud/docs/what-are-queues/) | A **SLA Definition** configura metas, calendário e condições. Um registro **Task SLA** acompanha o relógio vinculado à tarefa, incluindo vencimento e tempo restante. [Definições de SLA](https://www.servicenow.com/docs/r/it-service-management/service-level-management/t_CreateAnSLADefinition.html) · [Tabela Task SLA](https://www.servicenow.com/docs/r/it-service-management/service-level-management/r_TaskSLATable.html) |
| Primeira resposta | `New → In Progress` é uma aproximação da primeira ação interna. | O SLA padrão de primeira resposta pode terminar com a resposta pública de um agente ao cliente. Demonstre a diferença entre nota interna e resposta ao solicitante. [Condição de primeira resposta](https://support.atlassian.com/jira/kb/time-to-first-response-sla-doesnt-stop-when-agent-adds-a-comment-to-the-ticket/) | Defina o evento e as condições da meta de resposta na política do laboratório. [Definições de SLA](https://www.servicenow.com/docs/r/it-service-management/service-level-management/t_CreateAnSLADefinition.html) |

## Exercício no Jira Service Management Cloud

1. Em um space de serviço de laboratório, registre a falha de VPN com um tipo de solicitação de incidente. Use contas distintas para solicitante e agente. Atribua o item e defina a prioridade segundo a regra do exercício.
2. Configure ou revise **Time to resolution**. Use 24 h com calendário contínuo para a prioridade escolhida, marque a criação como início e a resolução como término. Para reproduzir a regra local, mantenha a contagem durante esperas. Compare com uma segunda configuração que pause enquanto o time aguarda o cliente. [Configuração do SLA](https://support.atlassian.com/jira-service-management-cloud/docs/create-an-sla) · [Condições](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-sla-conditions/)
3. Monte uma fila de triagem por SLA. O exemplo localiza itens com relógio em andamento e menos de duas horas restantes, inclusive os já vencidos. Troque `SOP` pela chave do space e use o nome do SLA daquela configuração. O corte de duas horas ilustra uma regra de fila para o laboratório. No SupportOps, o alerta usa percentual do prazo por prioridade. [JQL para SLAs](https://support.atlassian.com/jira-service-management-cloud/docs/write-jql-queries-for-slas/)

```jql
project = SOP
AND "Time to resolution" = running()
AND "Time to resolution" < remaining("2h")
```

Para uma fila preventiva que exclua chamados já vencidos, acrescente `AND "Time to resolution" >= remaining("0h")`. [Funções JQL de SLA](https://support.atlassian.com/jira-service-management-cloud/docs/write-jql-queries-for-slas/)

**Evidências para a apresentação** · Mostre a fila ordenada pelo SLA, o item com responsável e o relógio de resolução concluído. Se configurar primeira resposta, mostre o efeito de uma nota interna e de uma resposta pública do agente. [Filas](https://support.atlassian.com/jira-service-management-cloud/docs/what-are-queues/) · [Resposta pública e SLA](https://support.atlassian.com/jira/kb/time-to-first-response-sla-doesnt-stop-when-agent-adds-a-comment-to-the-ticket/)

## Exercício no ServiceNow ITSM

1. Em uma instância de laboratório, crie um **Incident** com solicitante fictício, grupo de suporte de rede e um analista. Registre impacto e urgência e confira a prioridade resultante nas regras da instância. O `High` do SupportOps é uma escolha de triagem do projeto. Use o valor calculado no ServiceNow para selecionar a política do exercício. [Regras de prioridade](https://www.servicenow.com/docs/r/it-service-management/incident-management/def-prio-lookup-rules.html)
2. Revise uma **SLA Definition** de resolução para Incident com meta de 24 h e contagem contínua. Use a prioridade calculada e a abertura para definir a aplicação e o início da meta e encerre a contagem na resolução. Em uma variação, configure a pausa em **On Hold / Awaiting Caller**, retome com **In Progress** e compare como o prazo aparece na lista relacionada **Task SLAs**. [Definições de SLA](https://www.servicenow.com/docs/r/it-service-management/service-level-management/t_CreateAnSLADefinition.html) · [Ciclo de vida de Incident](https://www.servicenow.com/docs/r/it-service-management/incident-management/c_IncidentManagementStateModel.html)
3. Restaure o serviço, preencha as informações de resolução e confira o Task SLA concluído. Compare o estado do incidente, o estágio do Task SLA e o resultado da meta. Um Task SLA pode ser concluído depois do vencimento. [Processamento de SLA](https://www.servicenow.com/docs/r/it-service-management/service-level-management/c_SLAProcessing.html)

**Evidências para a apresentação** · Mostre impacto, urgência e prioridade no incidente, a atribuição ao grupo e ao analista e o Task SLA em andamento, pausado e concluído na variação com pausa. A política da instância define calendário, pausas e o comportamento de novos ciclos. [Tabela Task SLA](https://www.servicenow.com/docs/r/it-service-management/service-level-management/r_TaskSLATable.html)
