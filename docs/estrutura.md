# Onde está cada parte

Todo o app fica em `public/`, sem etapa de montagem.

## Telas e ações (`public/app/`)

`app.js` só liga as partes, na ordem.

| Arquivo | Papel |
| --- | --- |
| `base.js` | seletor, dados salvos no aparelho, criação de elementos |
| `estado.js` | listas da pessoa, ajustes, aba atual |
| `catalogo.js` | catálogo em memória, filtros salvos e sugestões (Para você) |
| `sincronizar.js` | carrega o catálogo e busca o que mudou |
| `tela.js` | desenha a aba atual |
| `cartao.js` | cada título na lista |
| `filtros.js` | caixas de filtro |
| `etiquetas.js` | etiquetas de clima e tema: dados, filtro e botões da ficha |
| `acoes.js` | assistido, quero ver, dispensar, cartões |
| `ficha.js` | janela de um título |
| `parecidos.js` | "Se você gostou, veja também" na ficha |
| `editor.js` | corrigir ou adicionar título |
| `sobre.js` | sinopse, elenco e direção guardados |
| `busca-descricao.js` | busca pela descrição e IA |
| `frase.js` | frase do dia |
| `escolha.js` | "O que ver agora" e roleta (regras em `escolha-lib.js`) |
| `guia.js` | guia dos doramas (regras em `lib/guia.js`) |
| `partes.js` | cria diário, estante, cartões, mapa e cidade |
| `navegacao.js` | abas, botões e instalação |
| `ajustes.js` | tela de Ajustes |
| `avisos.js` | aviso de episódio novo ao abrir o app |
| `aparencia.js` | tema, cores e nome |
| `backup.js` | exportar e importar |
| `capas.js` | espaço e download das capas |
| `sons.js` | sons dos botões |

## Regras sem tela

- `lib.js` reúne os nomes; o código está em `lib/` (`titulos`, `busca`,
  `notas`, `salvos`, `ajustes`); as de etiquetas ficam em `lib/etiquetas.js`.
- `recommend.js` (Para você), `busca.js` (índice da busca por descrição),
  `diary-lib.js`, `planner.js`, `retro.js`, `mapa-lib.js`, `cidade-lib.js`,
  `cinema-lib.js`, `estante-lib.js`, `conquistas-lib.js`, `listas-lib.js`,
  `dupla-lib.js`.

## Telas próprias

`diary.js`, `estante.js`, `cartoes.js`, `cinema.js`, `mapa.js`, `marathon.js`,
`retro-view.js`, `webtoon.js`, `conquistas.js`, `listas.js`, `dupla.js`,
`cidade.js` (desenho em `cidade-desenho.js`; ilha, ruas e terrenos em
`cidade-mapa.js`, sem tela), `temas.js` (desenhos em
`temas-cenas.js`), `phrases.js`.

## Estilos

`css/` (nesta ordem em `index.html`): `base`, `diario`, `estilos`, `ficha`,
`webtoon`, `cidade`, `conquistas`, `dupla`. Depois `temas.css`, `estante.css`,
`cinema.css`.

## Regras da casa

- Linhas de até 80 colunas: `npx prettier@3 --write "public/**/*.{js,css}"
  "!public/data/**" "test/*.js" "scripts/*.mjs"`.
- Arquivo novo em `public/` entra em `FILES` no `sw.js`, e a versão `APP` sobe.
  `test/estrutura.test.js` confere.
- Outro módulo não atribui a uma variável importada: usa a função `trocarX`.
