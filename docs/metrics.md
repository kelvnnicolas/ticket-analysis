# Métricas de suporte e SLA

O painel usa as rotas `/analytics/*` da API, que consultam o PostgreSQL. As definições abaixo ajudam a explicar quais decisões cada indicador sustenta durante a [demonstração ITSM](itsm-demo.md).

| Indicador | Regra do painel | Uso na operação |
| --- | --- | --- |
| Volume | Conta todos os chamados da base. Os gráficos segmentam por categoria, prioridade ou agente, conforme a dimensão disponível. | Entender demanda e distribuição dos chamados. |
| Tempo de resolução | Abertura até o carimbo de resolução. Média, mediana e P90 usam chamados `Resolved` ou `Closed` com duração registrada. | Entender o tempo típico e o dos atendimentos mais demorados. |
| Primeira resposta (FRT) | Intervalo entre o primeiro `New` e o primeiro `In Progress` no histórico. Inclui somente chamados com os dois eventos. | Estimar o início do atendimento. A métrica usa uma transição interna como aproximação da resposta ao solicitante. |
| Conformidade de SLA | Chamados resolvidos ou fechados dentro da meta ÷ total de resolvidos ou fechados com política válida. Resolução no instante exato do prazo conta como cumprimento. | Comparar a entrega com a meta por prioridade. O painel mostra os prazos vencidos de chamados abertos no indicador de backlog vencido. |
| Backlog | Soma os chamados `New`, `Assigned` e `In Progress`. A fila usa o prazo de resolução e, para um chamado sem política, a data de abertura. | Priorizar a fila e identificar riscos antes do vencimento. |

## Relógio de resolução

O prazo é a data de abertura mais a meta da prioridade, em **horas corridas**. A configuração inicial é `High` (24 h), `Medium` (48 h) e `Low` (72 h). Um chamado aberto fica **em risco** ao consumir 80% ou mais do prazo e **vencido** quando ultrapassa a meta. A reabertura limpa o carimbo de resolução e retoma o cálculo a partir da abertura original. O relógio da demo é contínuo, inclusive ao aguardar o solicitante ou atravessar o fim de semana.

## Indicadores da demonstração

Na instalação nova há 200 chamados fechados simulados. Destes, 74 têm prioridade `High`, 54 venceram o prazo de 24 h e 20 cumpriram, resultando em **27,03% de conformidade na prioridade alta**. Isso ilustra como identificar uma prioridade para revisar a triagem ou a meta de atendimento em um cenário fictício.

O gerador adiciona 15 chamados abertos com idades relativas ao horário de execução. Execute-o imediatamente antes da demo para obter os três estados de SLA na fila.

## Pipeline em lote

O pipeline Pandas produz CSVs e um resumo JSON em `analytics/outputs/`. O conjunto tabular do batch usa os chamados com categoria, agente e política vinculados, por isso seu volume pode diferir do painel ao incluir chamados recém-criados sem agente ou política. O cálculo de primeira resposta do batch consulta o histórico.

Com o banco local ativo e partindo da raiz do repositório, execute o pipeline com Python 3.13.

```bash
python3.13 -m venv analytics/venv
analytics/venv/bin/pip install -r analytics/requirements.txt
(cd analytics && venv/bin/python pipeline.py)
```

A API em desenvolvimento local pode ler o JSON em `/analytics/pipeline-report`. A imagem Docker padrão serve o painel com as métricas ao vivo do PostgreSQL. [Configuração da API](api.md#analytics)
