# Desenho dos painéis do SupportOps

## Painel operacional

**Data:** 14/12/2026 · **Estado:** adotado (direção B)

### Intenção

O painel responde primeiro a uma pergunta: qual chamado já venceu ou vence em seguida. O público principal são recrutadores de suporte avaliando o portfólio.

### Caminhos considerados

| Direção | Ganho | Custo |
| --- | --- | --- |
| A. Tokens violeta do SaudeConecta | reconhecimento imediato entre projetos | aparência genérica; cor sem relação com suporte |
| **B. Mesmo material, cor operacional** (escolhida) | identidade própria e estados legíveis | a ligação entre projetos fica no material |
| C. Obsidian, do AdvPot | mudança pequena | quase sem neumorfismo |

### Regra de material

- **Relevo (neumorfismo):** o que é fixo. As superfícies de dados têm um ressalto leve. Campos, régua de SLA e filtros selecionados têm um sulco.
- **Vidro:** o que flutua. A borda e o reflexo da barra, do painel lateral, do diálogo e do aviso mostram a altura de cada camada.
- Sem `backdrop-filter`, ou com transparência reduzida no sistema, o vidro vira fundo opaco.
- Campos e controles têm borda visível. O relevo sozinho não delimita um controle.

### Controles da fila

- **Contadores da fila:** vencidos, em risco e em dia ocupam uma superfície segmentada. Um clique filtra a lista e o segmento selecionado afunda. Quando há chamados sem política, aparece o filtro Sem SLA.
- **Régua de SLA:** sulco preenchido pelo prazo consumido, com a marca de risco em 80%. O prazo, a situação do SLA e o status do chamado ficam disponíveis na mesma linha.

### Cor

Cinza-aço nas superfícies. Vermelho, âmbar e verde identificam os estados do SLA com texto e formas. A ação principal, links e foco usam tons de aço azulado. Os temas claro e escuro usam os mesmos componentes e trocam os valores de cor em `styles.css`.

### Telas

- **Fila:** o próximo vencimento abre o chamado diretamente. A lista segue a ordem de prazo e deixa os chamados sem prazo ao final.
- **Tickets:** busca visível, filtros avançados recolhíveis e tabela que vira cartões em telas de até 800 px.
- **Indicadores:** conformidade, tempos, volume, carga e evolução semanal.
- **Detalhe e novo incidente:** painel lateral em tela ampla e painel de largura integral em telas de até 560 px. A ação de status fica acima do histórico e abre o diálogo de transição.

### Erros

A tela mostra só mensagens em português que dizem o que fazer. Status HTTP, texto da API e exceções vão para o console do navegador e para o log do servidor. A versão da API não aparece na barra.

### Idioma

Tela em português. Títulos, categorias e prioridades dos dados de exemplo são traduzidos só na exibição (mapas no início de `app.js`); banco e API seguem em inglês. A busca converte o termo em português no título gravado quando há uma única correspondência. Um valor novo sem tradução aparece como foi gravado.

### Requisitos de design

HTML, CSS e JavaScript sem dependências. As metas de design incluem contraste AA, navegação por teclado e suporte à preferência por movimento reduzido.

## Painel analítico em R/Shiny

O painel analítico organiza a investigação dos indicadores e a leitura de chamados. A [fila operacional](../README.MD#rode-a-demo) continua sendo o ponto de registro e de mudança de status.

| Componente | Comportamento |
| --- | --- |
| Navegação | Seis visões, contadores de abertos e vencidos e busca por número ou tela (`Ctrl+K` / `⌘K`). O menu pode ser recolhido em ícones e usa uma gaveta em telas pequenas. |
| Filtros | Prioridade, categoria, status, analista, período de 7, 30 ou 90 dias ou histórico completo, e seleção de chamados fora do SLA. Filtros ativos aparecem com opção de remoção. |
| Retorno da interface | Indicador visual de carregamento, ação para limpar filtros no estado vazio, nova tentativa após erro de conexão e avisos de conclusão. |
| Chamados | Tabela com estados e prioridades, detalhe lateral com histórico e exportação dos chamados filtrados em CSV. |
| Metodologia | Ajuda contextual para MTTR, FRT e conformidade de SLA, além de uma tela com as fórmulas dos indicadores. |

### Movimento e layout

- O indicador lateral se move em 280 ms, microinterações usam 150 ms e painéis usam 250 ms. O recolhimento do menu redimensiona os gráficos ao terminar.
- As transições usam principalmente `opacity` e `transform`. A troca de filtro aplica fade em CSS e a contagem visual dos indicadores ocorre na primeira carga.
- `prefers-reduced-motion` desliga transições, shimmer e contagem. Sem suporte a `backdrop-filter`, a navegação tem fundo sólido.
- O rodapé mostra quando o banco foi lido. A data da carga dos dados não é registrada. O recorte temporal usa o chamado mais recente como referência e as tabelas rolam horizontalmente em telas pequenas.

[Visão geral](img/shiny-desktop.png) · [Detalhe](img/shiny-detalhe.png) · [Celular](img/shiny-mobile.png) · [Menu no celular](img/shiny-mobile-menu.png) · [Validação da V5.2](project-audit.md#validação-da-v52)
