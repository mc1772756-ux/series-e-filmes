# Meus Doramas

App web instalável (Android e iPhone) com doramas da Netflix, Prime Video, Disney+ e Viki no Brasil. Funciona offline.

## Configurar (uma vez)

1. Crie uma chave gratuita em https://www.themoviedb.org/settings/api (uso pessoal, não comercial).
2. No GitHub: **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → New repository secret**: nome `TMDB_API_KEY`.
4. **Actions → Atualizar catálogo e publicar → Run workflow**.

## Notas no catálogo

Crie o segredo `OMDB_API_KEY` do mesmo jeito que o do TMDB. O robô busca até 950 notas por dia e renova cada uma depois de 30 dias. Notas do OMDb: CC BY-NC 4.0, uso não comercial.

## Diário de episódios

Marque na série onde você parou. A aba **Diário** mostra os episódios que faltam e o calendário de lançamentos das séries acompanhadas. O robô atualiza as datas todo dia. Sem servidor, o app não envia avisos fechado: para isso, ponha os episódios no calendário do celular.

## Instalar no celular

Abra o endereço publicado. No iPhone (Safari): Compartilhar → Adicionar à Tela de Início. No Android (Chrome): menu → Instalar app.

## Notas do IMDb e Rotten Tomatoes

Crie uma chave em https://www.omdbapi.com/apikey.aspx e cole em **Ajustes** no app.

## Frase do dia

Só no modo **Só doramas** (Ajustes), no topo do Catálogo: uma frase simples no idioma da série em andamento ou da última assistida, com leitura, tradução e áudio. O áudio usa a voz do próprio celular: sem a voz do idioma instalada, o app avisa. As frases foram escritas para o app e ainda não passaram por revisão de falantes nativos.

## Limites

- A busca por descrição usa as sinopses do TMDB. A IA opcional (multilingual-e5-small) baixa cerca de 140 MB uma vez e pode não caber em celulares com pouca memória.
- O catálogo depende do TMDB e da JustWatch e pode ter falhas, sobretudo no Viki. Use **Corrigir dados** ou **Adicionar série**.
- Capas ficam disponíveis offline depois de vistas uma vez.
- As notas ficam só no aparelho. Exporte o backup de vez em quando.

## Testes

`npm test`
