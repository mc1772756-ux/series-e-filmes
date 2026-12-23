# Temas por gênero (contrato entre as telas)

Branch de trabalho: `visual-generos`. **`public/temas.js` e `public/temas.css` ainda não existem**:
este documento fixa os nomes, para as outras telas já poderem contar com eles.
As perguntas de visual ao Mario estão abertas; elas mudam cores e desenhos, não estes nomes.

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
- `:root[data-efeitos=leve]`: fundo parado. `:root[data-efeitos=desligado]`: sem tema nenhum
  (`aplicarTema` não faz nada). A opção fica em Ajustes.

## Ao juntar na main

Incluir `temas.js` e `temas.css` em `FILES` do `sw.js` e subir a versão `APP`.
