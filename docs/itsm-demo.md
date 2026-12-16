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

## Preparar os ambientes de laboratório

Faça esta parte antes dos exercícios. Criação de conta, aceite de termos e login são feitos por você. Use somente dados fictícios.

### Jira Service Management

O site `kelvnnicolas.atlassian.net` hoje tem só o projeto `KAN`, do Jira Software. Ele não tem Jira Service Management, então não gera SLA.

1. Em [atlassian.com/software/jira/service-management/pricing](https://www.atlassian.com/software/jira/service-management/pricing), escolha o plano **Free** e adicione o produto ao site existente. O plano gratuito permite até três agentes. Se passar disso, o Atlassian oferece um teste de 7 dias do plano Standard. Confira na tela se o produto entra neste site ou cria outro. Esse ponto não foi confirmado na documentação.
2. Crie um **space de serviço** a partir do modelo de gerenciamento de serviços de TI, com a chave `SOP`, que é a usada na JQL do exercício.
3. Crie as três pessoas do exercício:
   - Agente 1, de suporte de rede, com licença.
   - Agente 2, opcional, para a segunda atribuição.
   - Solicitante fictício, que é cliente e não precisa de licença. Use um e-mail de teste seu (alias ou conta secundária), nunca o de outra pessoa.
4. Em **Configurações do space → Tipos de solicitação**, confirme que existe um tipo de incidente (por exemplo, "Report a system problem") e habilite **Time to resolution** em **SLAs**.
5. Verifique: o portal do space abre, o tipo de incidente aparece no formulário e a fila **All open** lista o item criado.

### ServiceNow

1. Crie a conta em [developer.servicenow.com](https://developer.servicenow.com) e peça um **Personal Developer Instance (PDI)**. Ele é gratuito.
2. Guarde só a URL da instância (`devNNNNNN.service-now.com`). Salve a senha de `admin` no seu gerenciador de senhas. Não a registre neste repositório nem no chat.
3. Em **User Administration → Users**, crie o solicitante fictício e o analista de rede, e em **Groups** o grupo "Network Support" com o analista como membro.
4. Confira em **Incident → Priority Lookup Rules** a prioridade que resulta de impacto alto e urgência alta, e em **Service Level Management → SLA Definitions** se existe uma definição de resolução para Incident. Se não existir, crie a de 24 h do exercício.
5. Verifique: ao abrir um Incident de teste, a lista relacionada **Task SLAs** mostra o relógio em andamento.

**Atenção ao prazo do PDI.** A documentação diz que a instância hiberna após 10 dias sem uso e que usuários relatam nos fóruns instâncias recolhidas sem aviso. Uma instância recolhida não volta. Faça os dois exercícios e as capturas na mesma semana, e entre em um ou dois dias antes para evitar a hibernação.

### Onde guardar as evidências

- As capturas ficam em `docs/img/itsm/`, nomeadas por ferramenta e conteúdo: `jsm-fila-sla.png`, `jsm-sla-concluido.png`, `snow-incident-prioridade.png`, `snow-task-sla.png`.
- Cada captura registra a data. Oculte e-mails, URLs de instância pessoais e avatares antes de publicar.

### Registro de evidências no Jira Service Management (15/12/2026)

Executado em um espaço de laboratório com o chamado SOP-2, aberto por uma conta de cliente pelo portal, com o tipo de solicitação "Report a system problem". Todos os dados são fictícios.

| Etapa | O que a captura mostra | Arquivo |
| --- | --- | --- |
| Triagem | Prioridade alterada de Medium para **High** e atribuição a um agente. O SLA de resolução passou de 36 h para **24 h**, e a primeira resposta, de 6 h para 4 h. | [jsm-sop2-triagem.jpg](img/itsm/jsm-sop2-triagem.jpg) |
| Atendimento | Status **Work in progress** e nota interna registrada (cadeado). O Time to first response continua correndo, porque nota interna não é resposta ao cliente. | [jsm-sop2-nota-interna.jpg](img/itsm/jsm-sop2-nota-interna.jpg) |
| Primeira resposta | Resposta pública ao solicitante. O **Time to first response** foi concluído às 19:46, dentro da meta de 4 h. O Time to resolution continua em andamento. | [jsm-sop2-resposta-publica.jpg](img/itsm/jsm-sop2-resposta-publica.jpg) |
| Resolução | Item em **Concluída** com a nota de restauração e a resolução registrada. O **Time to resolution** foi concluído às 20:10, dentro da meta de 24 h. Um terceiro SLA, **Time to close after resolution** (48 h), passa a contar. | [jsm-sop2-sla-concluido.jpg](img/itsm/jsm-sop2-sla-concluido.jpg) |
| Notificação | E-mail enviado ao solicitante após a resposta pública. A nota interna não gerou e-mail de comentário. A mensagem de confirmação do chamado e o aviso de mudança para Work in progress também chegaram. | [jsm-sop2-email-notificacao.png](img/itsm/jsm-sop2-email-notificacao.png) |

Observações do laboratório:

- O portal não permite ao solicitante escolher a prioridade. O chamado entrou como **Medium**, e a triagem do agente definiu **High**.
- As metas de SLA só se aplicam a itens com tipo de solicitação, na categoria **Incidents**. Um incidente criado direto pela API, sem tipo de solicitação, não iniciou o relógio (SOP-1).
- O calendário padrão do SLA é o **Sample 9-5 Calendar**. As 24 h da meta são 24 h de expediente e vencem em três dias úteis. O SupportOps usa 24 h corridas. Para reproduzir a regra local no Jira, a meta de High precisaria de um calendário 24×7.
- A transição **Resolver** exige o campo Resolução. Neste site o seletor do diálogo vinha vazio, e a API aceitou apenas a resolução padrão "Itens concluídos". Foi criada também uma resolução "Done" em Configurações do Jira, que não foi necessária.
- O relógio só anda no expediente. O chamado foi aberto às 19:13, fora do calendário, e começou a contar no dia seguinte.

### Registro de evidências no ServiceNow (16/12/2026)

Executado em um Personal Developer Instance, com o INC0010001. A solicitante (Marina Financeiro Teste), o analista (Rafael Rede Teste) e o grupo "Network Support" são fictícios, sem senha e sem e-mail.

| Etapa | O que a captura mostra | Arquivo |
| --- | --- | --- |
| Triagem | Categoria Network, subcategoria VPN, impacto **2 - Medium** e urgência **1 - High**, que resultam em prioridade **2 - High**, com o grupo atribuído. | [snow-incident-prioridade.jpg](img/itsm/snow-incident-prioridade.jpg) |
| SLA em andamento | Dois Task SLAs abertos: resposta (1 h) e resolução (8 h). | [snow-task-sla-andamento.jpg](img/itsm/snow-task-sla-andamento.jpg) |
| Atendimento | Atribuído ao analista e movido para **In Progress**. | [snow-incident-atendimento.jpg](img/itsm/snow-incident-atendimento.jpg) |
| Nota interna | **Work note** "Suporte de rede investigando autenticação da VPN" no histórico, sem comentário visível ao cliente. | [snow-incident-work-note.jpg](img/itsm/snow-incident-work-note.jpg) |
| SLA pausado | Incidente em **On Hold / Awaiting Caller**, com comentário visível à solicitante. O Task SLA de resolução fica **Paused** e o de resposta aparece **Completed**. | [snow-task-sla-pausado.jpg](img/itsm/snow-task-sla-pausado.jpg) |
| Resolução | Estado **Resolved**, código "Resolved – Workaround Applied" e nota de resolução. | [snow-incident-resolvido.jpg](img/itsm/snow-incident-resolvido.jpg) |
| SLA após resolver | Resposta **Completed**; resolução continua **Paused**, pois a definição só encerra em **Closed**. | [snow-task-sla-resolvido.jpg](img/itsm/snow-task-sla-resolvido.jpg) |
| Regra de pausa | Definição padrão: calendário "8-5 weekdays" e pausa em **Awaiting Caller** ou **Resolved**. | [snow-sla-definicao-pausa.jpg](img/itsm/snow-sla-definicao-pausa.jpg) |
| Fechamento | Estado **Closed**, com os campos do incidente bloqueados. | [snow-incident-fechado.jpg](img/itsm/snow-incident-fechado.jpg) |
| SLA concluído | Task SLAs de resposta e resolução **Completed**. | [snow-task-sla-concluido.jpg](img/itsm/snow-task-sla-concluido.jpg) |

Observações do laboratório:

- A reabertura, etapa opcional do roteiro, não foi executada: o incidente foi fechado para encerrar o SLA de resolução.
- O SLA de resolução usa o calendário **"8-5 weekdays"**, no fuso do solicitante. O incidente foi tratado fora desse horário (04:32 a 05:18 no relógio da instância), então o tempo útil decorrido ficou em **0 s**: as capturas mostram os estados do SLA, não consumo de prazo.
- **Awaiting Caller** exige um comentário visível ao solicitante. A definição padrão de resolução pausa nesse motivo, diferente do SupportOps, que conta o prazo sem pausa.
- A matriz padrão dá **High** para impacto Medium com urgência High, e a meta nativa de resolução é de **8 h**, não as 24 h do SupportOps. Foi mantida a definição padrão, sem alterar a instância.
- O grupo padrão "Network" tem um OLA de 4 h. Foi usado o grupo "Network Support" para não somar esse relógio.
- O campo **Assigned to** só oferece usuários com o papel `itil` que sejam membros do grupo. O analista fictício recebeu esse papel.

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
