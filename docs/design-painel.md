# Desenho do painel

**Data:** 14/12/2026 · **Estado:** adotado (direção B)

## Intenção

O painel responde primeiro a uma pergunta: qual chamado já venceu ou vence em seguida. O público principal são recrutadores de suporte avaliando o portfólio.

## Caminhos considerados

| Direção | Ganho | Custo |
| --- | --- | --- |
| A. Tokens violeta do SaudeConecta | reconhecimento imediato entre projetos | aparência genérica; cor sem relação com suporte |
| **B. Mesmo material, cor só para o SLA** (escolhida) | identidade própria e estados legíveis | a ligação entre projetos fica no material |
| C. Obsidian, do AdvPot | mudança pequena | quase sem neumorfismo |

## Regra de material

- **Relevo (neumorfismo):** o que é fixo. Painel da fila, contadores, sulcos das réguas, campos e aba selecionada.
- **Vidro:** o que flutua. Barra superior, barra inferior no celular, painel lateral, diálogo e aviso.
- Sem `backdrop-filter`, ou com transparência reduzida no sistema, o vidro vira fundo opaco.
- Campos e controles têm borda visível. O relevo sozinho não delimita um controle.

## Assinatura

- **Contadores da fila:** vencidos, em risco e em dia, cada um com a regra escrita embaixo. Um clique filtra a lista e o botão afunda. Substituíram o "horizonte de prazo" (eixo de tempo) em 14/12/2026: exigia decifrar posição e forma antes de agir.
- **Régua de SLA:** sulco preenchido pelo prazo consumido, com a marca de risco em 80%.

## Cor

Neutros em cinza-aço. Vermelho, âmbar e verde aparecem só para o estado do SLA, sempre acompanhados de texto ou forma. A ação principal usa a própria cor do texto. Tema claro e escuro trocam apenas variáveis em `styles.css`.

## Telas

- **Fila:** total aberto, próximo vencimento, contadores e lista ordenada por prazo.
- **Tickets:** filtros e tabela, que vira cartões abaixo de 720 px.
- **Indicadores:** conformidade, tempos, volume, carga e evolução semanal.
- **Detalhe e novo incidente:** painel lateral. **Mudança de status:** diálogo.

## Erros

A tela mostra só mensagens em português que dizem o que fazer. Status HTTP, texto da API e exceções vão para o console do navegador e para o log do servidor. A versão da API não aparece na barra.

## Idioma

Tela em português. Títulos, categorias e prioridades dos dados de exemplo são traduzidos só na exibição (mapas no início de `app.js`); banco e API seguem em inglês. A busca converte o termo em português no título gravado quando há uma única correspondência. Um valor novo sem tradução aparece como foi gravado.

## Restrições

HTML, CSS e JavaScript sem dependências. Contraste AA, teclado e movimento reduzido.
