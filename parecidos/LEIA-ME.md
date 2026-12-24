# "Se você gostou de X, veja Y"

Dados prontos em `public/data/parecidos/<tmdbId % 16>.json`: 16 partes de uns 35 KB; a ficha de um título abre só uma.

`{ "<X>": [[Y, "motivo"], ...] }`: X e Y são o número do TMDB de doramas, até 4 indicações, da mais forte
para a mais fraca. O motivo é lido na página de X, ao lado do nome de Y, e não repete os títulos. X sem
entrada não tem indicação (sinopse vazia ou curta demais).

## De onde vem

1. Candidatos: os 9 doramas mais próximos de cada um, por etiquetas, palavras-chave, sinopse, roteirista e país.
2. `lotes/NN.txt`: escolha e motivo escritos a partir das duas sinopses. `=X`, depois `Y | motivo`.
3. `correcoes.txt`: revisão. `X Y | -` tira, `X Y | motivo` troca.
4. `node parecidos/montar.mjs` junta tudo e deixa de fora quem saiu do catálogo.
