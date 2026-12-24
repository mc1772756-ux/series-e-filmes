# Revisão dos títulos (em fila, pausada)

Auditoria: `node docs/revisao-titulos/auditoria.mjs`. Nenhum dado ou código do app foi alterado.

## Achados (main em 2026-12-24, 21.427 títulos)
- Nenhum id repetido.
- Sinopses: 228 vazias; cerca de 2.750 em inglês (721 mil caracteres); algumas são só "Sem sinopse", "to be announced" ou "No Plot Available".
- 151 sem capa; nenhum caminho de capa mal formado (não foi conferido se as imagens abrem).
- 490 sem gênero; 89 sem país; 61 com título em escrita não latina; 17 com espaços sobrando no título.
- Repetidos prováveis: Pocoyo (tmdb-339206, marcado como dorama, repete tmdb-2437), Cooked (tmdb-117840 / tmdb-65517), Vida (tmdb-278755 / tmdb-77031), Be Water (tmdb-m1525169 / tmdb-m653733).
  Hackers, Glitch!, Anastasia e Big Shot têm mesmo nome mas parecem obras diferentes.
- tmdb-m631331 (True: Tricky Treat Day) está com o código IMDb da série tmdb-73275.

## Plano
1. `scripts/correcoes-lib.mjs` + arquivo de correções por id, aplicado no fim de `update-catalog.mjs` e uma vez nos dados atuais.
   Sinopse traduzida guarda a marca do texto em inglês: se o TMDB trouxer outro texto, vale o novo.
2. Repetidos: campo `duplicateOf` e ocultar só na navegação (`filterShows`); o id continua existindo, listas salvas não mudam.
3. Espaços nos títulos e sinopses de enchimento: limpar. Vazias ficam vazias (não inventar).
4. Depois: `node scripts/update-manifest.mjs`, testes, e juntar sobre `madrugada`.

## Tradução
Sem chave do TMDB aqui (é segredo do GitHub). Testando tradutor local `Helsinki-NLP/opus-mt-tc-big-en-pt` (saída `>>pob<<`).
`pip install torch ctranslate2 transformers sentencepiece` funciona pelo PyPI; o download do modelo falhou no host Xet
do Hugging Face: tentar `HF_HUB_DISABLE_XET=1`. Qualidade ainda não avaliada; alternativa é traduzir por agente.
