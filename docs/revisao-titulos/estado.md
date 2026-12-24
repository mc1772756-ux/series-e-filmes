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
Repetidos prováveis (ocultar exige mexer no app): tmdb-339206=tmdb-2437 (Pocoyo), tmdb-117840=tmdb-65517
(Cooked), tmdb-278755=tmdb-77031 (Vida), tmdb-m1525169=tmdb-m653733 (Be Water).
tmdb-m631331 está com o código IMDb da série tmdb-73275.
