# Formato do catálogo ampliado (versão 2)

Branch de trabalho: `expansao-catalogo`. Nada disto vai para a `main` antes de a tela saber ler.

## Ids e tipo

| | série | filme |
|---|---|---|
| `id` | `tmdb-<n>` (igual ao de hoje, listas salvas continuam valendo) | `tmdb-m<n>` |
| `type` | `"tv"` | `"movie"` |

`tmdbId` é o número puro (se repete entre série e filme: nunca use sozinho como chave).
Título salvo no aparelho sem `type` é série.

`dorama: true` = **série** de KR, JP, CN, TW ou TH que não é animação, documentário,
infantil, notícias, reality nem talk show (a mesma regra de hoje). Filme nunca é dorama.

## Listas (carregadas pelo app)

| arquivo | conteúdo |
|---|---|
| `data/catalog.json` | só os doramas (o app atual continua funcionando com ele) |
| `data/series.json` | as outras séries |
| `data/filmes.json` | os filmes |

Cada um: `{ "updatedAt", "missingInBrazil": [], "shows": [...] }`. Um título aparece em um só arquivo.
"Só doramas" nos Ajustes = carregar apenas `catalog.json`. Se um arquivo não existir, use lista vazia.

Campos de cada título:

`id, tmdbId, type, dorama, title, originalTitle, englishTitle, year, country, genres,
platforms, unconfirmed, poster, popularity, firstSeen, imdbId, imdb, rt, ratingsAt, themes, runtime`
e, só em séries, `seasons, episodes`.

- `genres`: nomes em pt-BR do TMDB (alguns de série vêm em inglês, ver `genreLabel`). Filmes trazem gêneros próprios ("Ação", "Terror"...).
- `country`: código ISO de 2 letras **de qualquer país** (ou `null`). A tela não pode supor que é um dos 5 asiáticos.
- `runtime`: minutos (do filme, ou de um episódio).
- `popularity`: número inteiro do TMDB, maior = mais popular.
- `themes`: em inglês, até 15 nos doramas e 8 nos demais.
- `imdbId`, `imdb`, `rt`, `ratingsAt`: como hoje. A atualização do catálogo preserva as notas.

## Detalhes (baixados só ao abrir um título)

`data/detalhes/<k>.json`, com `k = tmdbId % 128` (de `0` a `127`), séries e filmes juntos, doramas inclusive:

```json
{ "shows": { "tmdb-m550": { "o": "sinopse", "cast": [287], "directors": [7467], "writers": [7468] } },
  "people": { "287": { "name": "Brad Pitt", "photo": "/x.jpg" } } }
```

Offline: o pedido é guardar o máximo no celular. O `sw.js` deve guardar os três arquivos de lista
e, sem travar a instalação, os 128 de detalhes. Capas: só as das listas do usuário e as já vistas,
com um botão em Ajustes para baixar todas.

Plataformas: `netflix, prime, disney, viki, globoplay`.

## Outros arquivos

- `data/sinopses.json`, `data/people.json`, `data/links.json`, `data/vetores.*`: **só doramas**, como hoje
  (mapa, elenco na recomendação, busca por descrição e busca por IA).
- `data/episodes.json`: episódios dos doramas. `data/episodes-series.json`: das outras séries (mesmo formato).

## Quem mexe no quê

- Base (esta): `scripts/{catalog,details,episodes,links,vectors}-lib.mjs`, os `update-*` deles e o workflow.
- Notas do IMDb: `scripts/ratings-lib.mjs`, `scripts/update-ratings.mjs` e o passo "Buscar notas".
  Devem ler e gravar os três arquivos de lista.
- Tela / só doramas: `public/index.html`, `app.js`, `lib.js`, `sw.js`, `styles.css`.
- Funções para filmes: `diary*`, `planner`, `marathon`, `retro*`, `recommend`, `mapa*`, `phrases`, `busca`.

Várias threads usam o mesmo branch: faça `git pull --rebase` antes de cada `git push` e não use `--force`.
