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
