# Etiquetas de clima e tema

Dados prontos para o app em `public/data/etiquetas/`:

| arquivo | conteúdo |
|---|---|
| `nomes.json` | `[letra, código, nome na tela, "clima" \| "romance" \| "tema", quantos títulos]`, 74 etiquetas |
| `catalog.json`, `series.json`, `filmes.json` | `{ "<tmdbId>": "letras" }`, uma letra por etiqueta, a mais marcante primeiro |

Os três arquivos seguem as listas de mesmo nome: com "Só doramas", basta `catalog.json`.
O número do TMDB só é único dentro de cada arquivo. Título sem entrada não tem etiqueta: não há base para marcar.

## De onde vem

1. `vocabulario.json`: a lista fixa. Etiqueta nova entra no fim, para as letras não mudarem.
2. `lotes/NNN.txt`: etiquetas lidas da sinopse, dos gêneros e das palavras-chave, título a título. Código sem
   `m` é série, com `m` é filme. O arquivo de número maior corrige os anteriores.
3. `retirar.txt`: etiquetas que entregariam a trama, tiradas na conferência.
4. `palavras.json`: palavras-chave do TMDB que completam títulos com poucas etiquetas.
5. `node etiquetas/montar.mjs` junta tudo e grava os arquivos do app.

"Final feliz" não existe de propósito: o catálogo quase nunca informa, e marcar seria chute ou spoiler.

## Títulos novos

`montar.mjs` já etiqueta os que ainda não foram lidos só pelas palavras-chave (`--novos` lista quais são).
Para ler esses títulos, `node etiquetas/preparar.mjs <pasta>` monta os lotes que faltam, com as regras de
`instrucoes.md`. O robô semanal ainda não roda o `montar.mjs`.
