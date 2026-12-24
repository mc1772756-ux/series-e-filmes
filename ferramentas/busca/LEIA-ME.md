# Medição da busca por descrição

320 frases escritas pelo Haiku a partir das sinopses, sem nomes nem títulos.
`frases0` a `frases2` (240) servem para ajustar. `frases3` (80) é só para a
conferência final: não ajustar a busca por ela.

`sample.mjs` e `items.json` registram como os títulos foram sorteados.

## Rodar

    npm i --no-save @huggingface/transformers@4.3.2
    node ferramentas/busca/eval.mjs             # ajuste
    SET=final node ferramentas/busca/eval.mjs   # só no fim

No contêiner, use `NODE_USE_ENV_PROXY=1`. `REPO=/outra/copia` mede outra
versão. `qvec.json` (cache) e `erros.json` saem na pasta atual.

## Resultado nas 80 frases separadas (catálogo inteiro)

1º lugar / 10 primeiros / 30 primeiros, em %.

| Versão | Só texto | IA + texto |
|---|---|---|
| main 83c5ae3 | 41 / 69 / 75 | 25 / 69 / 76 |
| madrugada, busca antiga | 45 / 70 / 80 | 25 / 71 / 80 |
| busca-melhor | 64 / 89 / 96 | 70 / 90 / 98 |

Frases feitas de sinopses são mais parecidas com o texto do que as de uma
pessoa: os números servem para comparar versões, não como promessa.
