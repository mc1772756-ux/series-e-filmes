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

## Detalhes, para todos os títulos

`k = Math.floor(tmdbId / 10000)` (só as faixas que existem têm arquivo).

| arquivo | conteúdo |
|---|---|
| `data/sinopses/<k>.json` | `{ "<id>": "texto" }` |
| `data/elenco/<k>.json` | `{ "<id>": { "cast": [ids], "directors": [ids], "writers": [ids] } }` |
| `data/pessoas/<idDaPessoa % 64>.json` | `{ "<idDaPessoa>": { "name", "photo" } }` (cada pessoa uma vez só) |
| `data/vetores/<k>.json` e `.bin` | busca por IA: `{ model, ids, hashes }` e os vetores na mesma ordem |
| `data/episodes.json`, `data/episodes-series.json` | episódios dos doramas e das outras séries |
| `data/links.json` | adaptações (só doramas) |
| `data/etiquetas/nomes.json` | `[[letra, código, nome, tipo, quantos], …]`: o que cada letra quer dizer |
| `data/etiquetas/<catalog\|series\|filmes>.json` | `{ "<tmdbId>": "letras" }`, uma letra por etiqueta |
| `data/parecidos/<tmdbId % 16>.json` | só doramas: `{ "<tmdbId>": [[outro, "motivo"], …] }` |
| `data/manifest.json` | `{ files: { "<caminho>": [marca, bytes] } }` |

`data/sinopses.json`, `data/people.json` e `data/vetores.*` **deixam de existir**.

## Como o app lê (`public/dados.js`, já no branch)

- `readDataJson(nome, padrão)`: `readDataJson('series.json', { shows: [] })`. Cópia do aparelho primeiro.
- `loadSynopses(ids)` devolve `{ id: { o } }`, o formato do antigo `sinopses.json`.
- `loadCredits(ids)` devolve `{ people, shows }`, o formato do antigo `people.json`.
- `syncData()`: chamar ao abrir, depois da tela pronta. Baixa só o que mudou e apaga o que saiu.
  Com `spare(nome)`, deixa de baixar o que não serve ao aparelho: em "Só doramas", as etiquetas
  de `series` e `filmes` (`spareFile`, em `app/etiquetas.js`).
  Devolve `{ updated, failed }` ou `null` sem internet; se `updated > 0`, releia as listas.
- A cópia fica no cache `doramas-dados`: o `sw.js` não deve apagá-lo, nem guardar ou interceptar `data/`,
  e precisa incluir `dados.js` nos arquivos do app.

## Título que saiu das plataformas

O robô o mantém por mais uma rodada (`missingSince`) e depois o apaga das listas e dos detalhes.
Para o app, saiu = o id não está em nenhuma das três listas (só conclua isso com as três carregadas).
O que estiver em assistidas, "Quero ver" ou Diário continua pela cópia `show` salva no aparelho.

## Quem mexe no quê

- Base (esta): `scripts/{catalog,details,episodes,links,vectors}-lib.mjs`, os `update-*` deles e o workflow.
- Notas do IMDb: `scripts/ratings-lib.mjs`, `scripts/update-ratings.mjs` e o passo "Buscar notas".
  Devem ler e gravar os três arquivos de lista.
- Tela / só doramas: `public/index.html`, `app.js`, `app/`, `lib.js`, `sw.js`, `css/`.
- Funções para filmes: `diary*`, `planner`, `marathon`, `retro*`, `recommend`, `mapa*`, `phrases`, `busca`.

Várias threads usam o mesmo branch: faça `git pull --rebase` antes de cada `git push` e não use `--force`.
