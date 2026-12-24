# Medição da busca por descrição

320 frases escritas pelo Haiku a partir das sinopses, sem nomes nem títulos.
`frases0` a `frases2` (240) servem para ajustar. `frases3` (80) é só para a conferência final:
não abrir nem ajustar a busca por ela.

`sample.mjs` e `items.json` registram como os títulos foram sorteados.

## Rodar

    npm i --no-save @huggingface/transformers@4.3.2
    NODE_USE_ENV_PROXY=1 node ferramentas/busca/eval.mjs          # ajuste
    SET=final NODE_USE_ENV_PROXY=1 node ferramentas/busca/eval.mjs  # só no fim

A variável do proxy só é necessária no contêiner. `qvec.json` (cache) e `erros.json` saem na pasta atual.

## Base medida na main 83c5ae3 (240 frases de ajuste, catálogo inteiro)

| Modo | 1º lugar | 10 primeiros | 30 primeiros |
|---|---|---|---|
| Só texto | 51,3% | 74,6% | 81,7% |
| IA + texto (como o app junta) | 16,7% | 73,3% | 82,9% |
| Só IA | 16,7% | 46,3% | 57,1% |

Só doramas (150 frases): texto 62,7 / 83,3 / 89,3; IA + texto 29,3 / 82,0 / 89,3.

Pista principal: `fuse` alterna as listas começando pela IA, então o acerto em 1º do texto cai para o 2º lugar.
