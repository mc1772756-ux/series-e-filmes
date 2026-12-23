# Meus Doramas

App web instalável (Android e iPhone) com doramas da Netflix, Prime Video, Disney+ e Viki no Brasil. Funciona offline.

## Configurar (uma vez)

1. Crie uma chave gratuita em https://www.themoviedb.org/settings/api (uso pessoal, não comercial).
2. No GitHub: **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → New repository secret**: nome `TMDB_API_KEY`.
4. **Actions → Atualizar catálogo e publicar → Run workflow**.

## Instalar no celular

Abra o endereço publicado. No iPhone (Safari): Compartilhar → Adicionar à Tela de Início. No Android (Chrome): menu → Instalar app.

## Notas do IMDb e Rotten Tomatoes

Crie uma chave em https://www.omdbapi.com/apikey.aspx e cole em **Ajustes** no app.

## Limites

- O catálogo depende do TMDB e da JustWatch e pode ter falhas, sobretudo no Viki. Use **Corrigir dados** ou **Adicionar série**.
- Capas ficam disponíveis offline depois de vistas uma vez.
- As notas ficam só no aparelho. Exporte o backup de vez em quando.

## Testes

`npm test`
