# Decisões técnicas

| Data | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| 13/12/2026 | Nenhum código ou config traz senha: compose, API, testes e pipeline leem do ambiente/`.env`; `.env.example` tem valor de exemplo. | Não versionar senha. O escopo da tarefa citava só compose, README e checklist; ampliado com aprovação do autor. | Manter `password` como default de desenvolvimento. |
| 13/12/2026 | `DATABASE_URL` é obrigatória na API, sem default. | Falhar cedo e com clareza se faltar o `.env`. | Default sem senha, que falharia só na conexão. |
| 13/12/2026 | Os testes usam usuário e senha da `DATABASE_URL`, mas forçam `localhost:5436`. | Os testes apagam tabelas; só podem apontar para o `db-test`. | URL de teste livre por variável. |
| 13/12/2026 | Scripts de init montados um a um no compose, com a migração V4 depois do seed. | Banco novo ficava sem colunas da V4 e a API respondia 500. | Copiar as colunas para `01_schema.sql` (duplicaria a migração); Alembic (fica para a V8). |
| 13/12/2026 | CI fica fora desta entrega. | A tarefa V5.1 parte 1 a exclui, embora o handoff a listasse na V5.1. | Incluir o CI agora. |
| 13/12/2026 | Os insights do README foram recalculados a partir do CSV. | O texto antigo dizia que Software era a maioria; é Hardware (65 de 200). | Resumir o texto antigo como estava. |
| 13/12/2026 | O print mostra o banco local, com 201 tickets (1 registrado pelo formulário). | É o painel real; a legenda do README informa. | Apagar o ticket ou gerar print de um banco limpo, sem backlog. |
| 14/12/2026 | O CI sobe a stack pelo compose com o `.env.example`, em vez de um serviço Postgres do Actions. | Testa o mesmo caminho do quickstart, inclusive o banco novo. | `services: postgres` no workflow. |
| 14/12/2026 | O gerador marca os tickets na descrição e `--replace` apaga só esses. | Permite renovar a demo sem tocar em registros manuais. | Coluna nova no schema; apagar todos os abertos. |
| 14/12/2026 | O print passou a sair de um banco limpo (seed + 15 tickets do gerador). Substitui a decisão de 13/12 sobre o print. | Qualquer pessoa consegue reproduzir. | Print do banco local. |
| 14/12/2026 | As portas do Compose são publicadas em `127.0.0.1`. | A demo local inclui escrita na API com dados simulados e dispensa acesso externo. | Publicação em todas as interfaces do host. |
| 14/12/2026 | O painel usa relevo no que é fixo, vidro no que flutua e cor só para o estado do SLA ([desenho](design-painel.md)). | Assinatura visual própria, com estados legíveis. | Tokens violeta do SaudeConecta; tema Obsidian do AdvPot. |
| 14/12/2026 | O guia de portfólio usa um incidente de VPN no SupportOps e propõe o mesmo exercício em Jira Service Management e ServiceNow. | O cenário permite comparar triagem, fila e ciclo de SLA com evidências de cada plataforma. | Construir dois conectores para a versão de demonstração. |
| 14/12/2026 | O painel analítico em Shiny (`shiny/`) foi criado neste repositório, lendo o banco do SupportOps em modo somente leitura e repetindo em R as regras de SLA e métricas, conferidas por teste de paridade com a API. | Os apps do protótipo antigo usavam outros dados. Ler o banco mantém o app de pé sem a API. | Reaproveitar o protótipo; consumir a API (acoplaria o painel a ela). |
| 15/12/2026 | `--rebase-history` desloca as datas dos chamados 1 a 200 e do histórico no banco, em dias inteiros, sem tocar em `data/tickets.csv`. | O dataset termina em abril e a demo roda meses depois: o gráfico semanal ligava março a dezembro e os filtros de período ficavam vazios. Durações iguais mantêm MTTR, conformidade e os 54 de 74. | Editar o CSV (quebra o histórico do V0); gerar um histórico novo (mudaria as métricas citadas). |
