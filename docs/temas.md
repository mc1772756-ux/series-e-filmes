# Temas por gênero (contrato entre as telas)

Branch de trabalho: `visual-generos`. O código está em `public/temas.js`, `public/temas.css` e
`categoriesOf` de `public/lib.js`. As estações mudam só o fundo, não as cores.

## Divisão

- **Tema** (gênero ou estação): cores e fundo.
- **Estilo** (`data-style`, inclusive `webtoon`): formas, contornos, fontes, balões, personagem e disposição.

Um estilo usa só as variáveis CSS abaixo (nunca cor fixa nem fundo próprio em `body`), para o tema valer nele.

## Ids

Gêneros: `terror, comedia, romance, fantasia, ficcao, misterio, acao, historico`.
Estações: `primavera, verao, outono, inverno`. Sem tema = visual normal do app.

## JavaScript (`public/temas.js`)

```js
temaDe(show)                 // id ou null, a partir de show.genres e show.themes
temaDoGenero(genero)         // id ou null, para o filtro de gênero
aplicarTema(elemento, id, { cenario = true } = {})  // id null remove
```

`aplicarTema` põe `data-tema="<id>"` no elemento e, com `cenario`, um `<svg class="cenario" aria-hidden="true">`
atrás do conteúdo. Vale para um elemento só (um `dialog`, um cartão, um bairro) ou para
`document.documentElement` (app todo). Quem só quer as cores usa `{ cenario: false }`.

Quando vários temas servem, a ordem é: terror, historico, fantasia, ficcao, misterio, acao, comedia, romance.
`Drama` sozinho não tem tema.

## CSS (`public/temas.css`)

`[data-tema=<id>]` redefine `--bg --card --line --accent --text --soft`, no modo escuro e no claro
(`:root[data-mode=light]`). Funciona em qualquer elemento, não só no `:root`.

## Movimento e celular fraco

- Animação só dentro de `@media (prefers-reduced-motion: no-preference)`.
- `:root[data-efeitos=leve]`: fundo parado.

## Dia e noite

Em toda aparência, inclusive `normal`, `:root[data-hora]` é `dia` ou `noite` (horário de Brasília) e
`--hora` é um véu sobre o fundo. Quem mudar o `--bg` base não precisa fazer nada; quem pintar um fundo
opaco próprio perde o véu (some ao `background-image: linear-gradient(var(--hora), var(--hora))`).

## Aparência escolhida em Ajustes

`prefs.look`, copiado em `:root[data-aparencia]`: `normal` (padrão), `genero`, `estacoes`, `ambos`
(lista `LOOKS` em `lib.js`), e `webtoon`, que aplica `data-style=webtoon` no lugar do estilo. Os três estilos continuam à parte. Uma aparência de fundo nova entra com mais um valor em `LOOKS` e mais um
`input[name=look]` em `index.html`; o CSS dela usa `:root[data-aparencia=<valor>]`.
`aplicarTema` sempre aplica o que receber. Tela que põe tema num título consulta antes
`porGenero()` (de `temas.js`), para respeitar o `normal`.

## Ao juntar na main

Incluir `temas.js` e `temas.css` em `FILES` do `sw.js` e subir a versão `APP`.
