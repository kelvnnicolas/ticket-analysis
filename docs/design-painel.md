# Desenho do painel

**Data:** 14/12/2026 · **Estado:** adotado (direção B)

## Intenção

O painel responde primeiro a uma pergunta: qual chamado já venceu ou vence em seguida. O público principal são recrutadores de suporte avaliando o portfólio.

## Caminhos considerados

| Direção | Ganho | Custo |
| --- | --- | --- |
| A. Tokens violeta do SaudeConecta | reconhecimento imediato entre projetos | aparência genérica; cor sem relação com suporte |
| **B. Mesmo material, cor operacional** (escolhida) | identidade própria e estados legíveis | a ligação entre projetos fica no material |
| C. Obsidian, do AdvPot | mudança pequena | quase sem neumorfismo |

## Regra de material

- **Relevo (neumorfismo):** o que é fixo. As superfícies de dados têm um ressalto leve. Campos, régua de SLA e filtros selecionados têm um sulco.
- **Vidro:** o que flutua. A borda e o reflexo da barra, do painel lateral, do diálogo e do aviso mostram a altura de cada camada.
- Sem `backdrop-filter`, ou com transparência reduzida no sistema, o vidro vira fundo opaco.
- Campos e controles têm borda visível. O relevo sozinho não delimita um controle.

## Assinatura

- **Contadores da fila:** vencidos, em risco e em dia ocupam uma superfície segmentada. Um clique filtra a lista e o segmento selecionado afunda. Quando há chamados sem política, aparece o filtro Sem SLA.
- **Régua de SLA:** sulco preenchido pelo prazo consumido, com a marca de risco em 80%. O prazo, a situação do SLA e o status do chamado ficam disponíveis na mesma linha.

## Cor

Cinza-aço nas superfícies. Vermelho, âmbar e verde identificam os estados do SLA com texto e formas. A ação principal, links e foco usam tons de aço azulado. Os temas claro e escuro usam os mesmos componentes e trocam os valores de cor em `styles.css`.

## Telas

- **Fila:** o próximo vencimento abre o chamado diretamente. A lista segue a ordem de prazo e deixa os chamados sem prazo ao final.
- **Tickets:** busca visível, filtros avançados recolhíveis e tabela que vira cartões em telas de até 800 px.
- **Indicadores:** conformidade, tempos, volume, carga e evolução semanal.
- **Detalhe e novo incidente:** painel lateral em tela ampla e painel de largura integral em telas de até 560 px. A ação de status fica acima do histórico e abre o diálogo de transição.

## Erros

A tela mostra só mensagens em português que dizem o que fazer. Status HTTP, texto da API e exceções vão para o console do navegador e para o log do servidor. A versão da API não aparece na barra.

## Idioma

Tela em português. Títulos, categorias e prioridades dos dados de exemplo são traduzidos só na exibição (mapas no início de `app.js`); banco e API seguem em inglês. A busca converte o termo em português no título gravado quando há uma única correspondência. Um valor novo sem tradução aparece como foi gravado.

## Restrições

HTML, CSS e JavaScript sem dependências. Contraste AA, teclado e movimento reduzido.
