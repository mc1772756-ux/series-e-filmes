# Revisão e tradução dos títulos

## Feito
- 2.790 sinopses traduzidas (Sonnet), em `scripts/traducoes/`; amostra lado a lado em `amostra-100.md`.
  O Opus revisou a amostra e os alertas de números (16 correções); os demais lotes só passaram por
  conferência automática.
- `scripts/correcoes-lib.mjs`: o robô semanal reaplica a tradução enquanto o TMDB devolver o mesmo texto.
- Espaços sobrando nos títulos removidos. Ids, notas e elenco iguais aos da main.

## Ao juntar
Se `public/data` conflitar (o robô grava na main todo dia), fique com os dados da main e rode
`node scripts/aplicar-correcoes.mjs`.

## Ficou de fora (dados não inventados)
230 sinopses vazias, 151 sem capa, 490 sem gênero, 61 títulos em escrita não latina.
Repetidos: tirados do catálogo tmdb-339206 (Pocoyo), tmdb-117840 (Cooked) e tmdb-278755 (Vida).
A lista está em `public/lib/salvos.js` (`REPEATED`): o robô, `aplicar-correcoes.mjs` e o que está
salvo no aparelho usam a mesma. Be Water fica com os dois: tmdb-m653733 é sobre Bruce Lee e
tmdb-m1525169 sobre os protestos de 2019 em Hong Kong.
tmdb-m631331 está com o código IMDb da série tmdb-73275.
