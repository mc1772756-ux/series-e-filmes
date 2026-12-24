# Maratona de testes (em andamento)

Sessões aleatórias com semente, sobre uma cópia local do app. Nunca no site publicado.

Preparar: ver as dependências em `testes-simulacao/LEIA-ME.md` (pasta do projeto).
Os caminhos estão fixos em `/home/user/sim`: copie os `.mjs` para lá e o app para `/home/user/sim/app`.

    ROOT=/home/user/sim/app SCEN=./maratona.mjs SESSOES=300 xvfb-run -a node harness.mjs

`SEMENTE=1013 SESSOES=1` repete uma sessão. `LOTES` muda o tamanho (10 ações por lote).
Falhas vão para `falhas.jsonl`; ações lentas (mais de 2,5 s) para `falhas.jsonl.lento`.
A repetição pode variar um pouco, por causa do tempo de rede e do relógio.

## Primeira amostra (main 83c5ae3, 15 sessões)
Ainda sem analisar: pode ser defeito do app ou alarme falso do teste.
- semente 1000 (iPhone SE): contraste 1,1 num texto, visual webtoon escuro.
- semente 1013 (Android): texto "undefined" na tela (o teste digita essa palavra: provável alarme falso).
- semente 1008 (celular fraco): toques levando de 2,5 a 5,6 s com listas grandes.

## Falta
- Analisar as falhas e rodar milhares de sessões.
- Atualização de versões antigas do app (ainda não escrita).
- Repetir no código dividido e nos recursos novos.
