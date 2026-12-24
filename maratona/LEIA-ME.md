# Maratona de testes

Sessões aleatórias com semente sobre uma cópia local do app. Nunca no site publicado.

Preparar: dependências em `testes-simulacao/LEIA-ME.md` (pasta do projeto).
Caminhos fixos em `/home/user/sim`: copie os `.mjs` para lá.
App novo em `sim/app`, app publicado em `sim/old` (com `data/manifest.json` gerado).

    export ROOT=/home/user/sim/app
    SCEN=./maratona.mjs SEMENTE=3000 SESSOES=30 LOTES=9 xvfb-run -a node harness.mjs
    SCEN=./maratona.mjs TIPO=atualizacao SEMENTE=2004 SESSOES=26 xvfb-run -a node harness.mjs
    SCEN=./mistura.mjs xvfb-run -a node harness.mjs    # tela em branco ao atualizar
    SCEN=./largura.mjs xvfb-run -a node harness.mjs    # fichas que rolam para o lado

Blocos de 30 sessões cabem em 10 minutos. Falhas em `falhas.jsonl` (ou `FALHAS=`).

## Resultado no commit 4417d27 (30 atualizações e 170 sessões)
Reais:
- iPhone com internet lenta: primeira abertura depois de publicar fica em branco
  (`Importing binding name 'THEME_COLORS' is not found`). Reabrir resolve. `mistura.mjs`.
- "Planejar maratona" em 280 px com letras grandes rola para o lado (306 > 280).
  Semente 3064 (repetiu 1 de 3 vezes).
Não confirmado:
- Semente 3115 (iPhone SE, letras muito grandes): janela 446 > 367. Não repetiu.
Alarmes falsos:
- Contraste 1,1 no disco da caixa (fundo é um degradê claro que o teste não lê).
- "undefined" na tela: o teste tinha digitado essa palavra como gênero.
- Atualização: 30 s não bastam para guardar os dados novos com internet lenta.
- Atualização sem internet (semente 2021): falhou uma vez e não repetiu.

## Conferência no commit bedacb6
- `mistura.mjs`: iPhone (4 de 4) ainda tem o erro, mas o app reabre sozinho e abre em 69 a 72 s.
- 30 atualizações a partir da main 52d8c78: todas abriram, nenhuma mudança nos dados.
- Celular fraco com internet lenta (sementes 2013 e 2028): a versão nova fica instalada
  e esperando, a antiga segue ativa 40 s depois. Igual no 4417d27.
- Semente 2021: não repetiu (7 tentativas).
- Semente 3115: não repetiu (9 tentativas e `ep.mjs`). Não confirmado.
