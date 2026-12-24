// Monta o catálogo de séries e filmes a partir do TMDB (disponibilidade fornecida pela JustWatch).
// Formato dos arquivos em docs/formato-catalogo.md.
import { dropRepeated } from './correcoes-lib.mjs';

export const COUNTRIES = ['KR', 'JP', 'CN', 'TW', 'TH'];
// Animação, documentário, infantil, notícias, reality e talk show não são dorama.
const NOT_DORAMA = [16, 99, 10762, 10763, 10764, 10767];
export const PROVIDERS = {
  netflix: /^netflix( standard with ads)?$/i,
  prime: /^amazon prime video( with ads)?$/i,
  disney: /^disney( plus|\+)$/i,
  viki: /viki/i,
  globoplay: /^globoplay$/i,
};

export function createClient(
  key,
  fetchImpl = fetch,
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
) {
  const isToken = key.startsWith('eyJ');
  return async function get(path, params = {}) {
    const url = new URL('https://api.themoviedb.org/3' + path);
    for (const [name, value] of Object.entries(params))
      url.searchParams.set(name, value);
    if (!isToken) url.searchParams.set('api_key', key);
    const headers = isToken ? { Authorization: `Bearer ${key}` } : {};
    for (let attempt = 1; ; attempt++) {
      let res;
      try {
        res = await fetchImpl(url, { headers });
      } catch (error) {
        if (attempt >= 5)
          throw new Error(
            `Falha de rede em ${path}: ${error.cause?.code ?? error.message}`,
          );
      }
      if (res?.ok) return res.json();
      if (res && ((res.status !== 429 && res.status < 500) || attempt >= 5)) {
        // O caminho vai sem a chave, para ela nunca aparecer no log.
        throw new Error(`TMDB respondeu ${res.status} em ${path}`);
      }
      await wait(attempt * 2000);
    }
  };
}

// Diferenças entre séries e filmes na API do TMDB.
const MEDIA = {
  tv: {
    prefix: 'tmdb-',
    name: 'name',
    original: 'original_name',
    date: 'first_air_date',
  },
  movie: {
    prefix: 'tmdb-m',
    name: 'title',
    original: 'original_title',
    date: 'primary_release_date',
    released: 'release_date',
  },
};
// O TMDB não devolve mais que 500 páginas por busca.
const MAX_PAGES = 500;
// Quem some da fonte só sai do catálogo se continuar ausente na atualização seguinte.
const GRACE_DAYS = 6;

async function providerIds(get, media, region) {
  const { results } = await get(`/watch/providers/${media}`, {
    watch_region: region,
    language: 'en-US',
  });
  return Object.fromEntries(
    Object.entries(PROVIDERS).map(([platform, pattern]) => [
      platform,
      results
        .filter((p) => pattern.test(p.provider_name.trim()))
        .map((p) => p.provider_id),
    ]),
  );
}

const day = (ms) => new Date(ms).toISOString().slice(0, 10);

// Busca com mais páginas que o limite é repartida por período de estreia.
export async function discover(
  get,
  media,
  params,
  from = '1870-01-01',
  to = day(Date.now()),
) {
  const range = {
    ...params,
    [`${MEDIA[media].date}.gte`]: from,
    [`${MEDIA[media].date}.lte`]: to,
  };
  const first = await get(`/discover/${media}`, { ...range, page: 1 });
  if (first.total_pages > MAX_PAGES && from < to) {
    const middle =
      Math.floor((Date.parse(from) + Date.parse(to)) / 2 / 86400000) * 86400000;
    return [
      ...(await discover(get, media, params, from, day(middle))),
      ...(await discover(get, media, params, day(middle + 86400000), to)),
    ];
  }
  if (first.total_pages > MAX_PAGES)
    console.warn(
      `Aviso: ${media} em ${from} passa de ${MAX_PAGES} páginas; o excedente ficou de fora.`,
    );
  const results = [...first.results];
  const pages = Math.min(first.total_pages, MAX_PAGES);
  for (let page = 2; page <= pages; page += 8) {
    const batch = Array.from(
      { length: Math.min(8, pages - page + 1) },
      (_, i) => get(`/discover/${media}`, { ...range, page: page + i }),
    );
    for (const data of await Promise.all(batch)) results.push(...data.results);
  }
  return results;
}

const isLatin = (text) =>
  !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);

export const isDorama = (media, item) =>
  media === 'tv' &&
  (item.origin_country ?? []).some((c) => COUNTRIES.includes(c)) &&
  !(item.genre_ids ?? []).some((g) => NOT_DORAMA.includes(g));

// Notas e detalhes vêm de outras rotinas; a atualização do catálogo não os apaga.
const KEPT = [
  'imdbId',
  'imdb',
  'rt',
  'ratingsAt',
  'themes',
  'seasons',
  'episodes',
  'runtime',
];

// Devolve todos os títulos numa lista só (`shows`) e as sinopses encontradas.
export async function buildCatalog(
  get,
  previous = { shows: [] },
  now = new Date(),
) {
  const today = day(now.getTime());
  const titles = new Map();
  const overviews = new Map();
  const missing = new Set(Object.keys(PROVIDERS));

  for (const [media, kind] of Object.entries(MEDIA)) {
    const genreList = await get(`/genre/${media}/list`, { language: 'pt-BR' });
    const genreNames = new Map(genreList.genres.map((g) => [g.id, g.name]));
    const br = await providerIds(get, media, 'BR');
    const us = await providerIds(get, media, 'US');
    // O Viki também é consultado nos EUA: o que só aparece lá fica "não confirmado".
    const searches = [
      ...Object.keys(PROVIDERS).map((platform) => ({
        platform,
        region: 'BR',
        ids: br[platform],
        confirmed: true,
      })),
      { platform: 'viki', region: 'US', ids: us.viki, confirmed: false },
    ];

    for (const { platform, region, ids, confirmed } of searches) {
      if (!ids.length) continue;
      if (confirmed) missing.delete(platform);
      const params = {
        watch_region: region,
        with_watch_providers: ids.join('|'),
        with_watch_monetization_types: 'flatrate|free|ads',
        include_adult: false,
        sort_by: `${kind.date}.desc`,
      };
      const portuguese = await discover(
        get,
        media,
        { ...params, language: 'pt-BR' },
        undefined,
        today,
      );
      if (!portuguese.length) continue;
      const englishItems = new Map(
        (
          await discover(
            get,
            media,
            { ...params, language: 'en-US' },
            undefined,
            today,
          )
        ).map((s) => [s.id, s]),
      );
      for (const item of portuguese) {
        const id = kind.prefix + item.id;
        let show = titles.get(id);
        if (!show) {
          const english = englishItems.get(item.id);
          const englishTitle = english?.[kind.name] ?? null;
          // Sem sinopse em português, fica a em inglês.
          overviews.set(id, item.overview || english?.overview || '');
          // Sem tradução, o TMDB devolve o título em coreano, chinês etc.
          const name = item[kind.name];
          const dorama = isDorama(media, item);
          const origin = item.origin_country ?? [];
          show = {
            id,
            tmdbId: item.id,
            type: media,
            dorama,
            title: isLatin(name) ? name : englishTitle || name,
            originalTitle: item[kind.original],
            englishTitle,
            year: Number(item[kind.released ?? kind.date]?.slice(0, 4)) || null,
            country:
              (dorama
                ? origin.find((c) => COUNTRIES.includes(c))
                : origin[0]) ?? null,
            genres: (item.genre_ids ?? [])
              .map((g) => genreNames.get(g))
              .filter(Boolean),
            platforms: [],
            unconfirmed: [],
            poster: item.poster_path ?? null,
            popularity: Math.round(item.popularity ?? 0),
          };
          titles.set(id, show);
        }
        const list = confirmed ? show.platforms : show.unconfirmed;
        if (!list.includes(platform) && !show.platforms.includes(platform))
          list.push(platform);
      }
    }
  }

  const old = new Map(previous.shows.map((s) => [s.id, s]));
  // Numa categoria carregada pela primeira vez, nada é "novo".
  const category = (s) =>
    (s.dorama ?? !s.type)
      ? 'doramas'
      : s.type === 'movie'
        ? 'filmes'
        : 'séries';
  const had = new Set(previous.shows.map(category));
  const result = [...titles.values()];
  for (const show of result) {
    const before = old.get(show.id);
    show.firstSeen = before
      ? (before.firstSeen ?? null)
      : had.has(category(show))
        ? today
        : null;
    show.imdbId = null;
    for (const field of KEPT)
      if (before?.[field] !== undefined) show[field] = before[field];
    // A busca de filmes não informa o país; ele vem dos detalhes.
    show.country ??= before?.country ?? null;
  }

  // As conferências comparam com o que estava de fato na fonte da última vez.
  const listed = previous.shows.filter((s) => !s.missingSince);
  for (const name of ['doramas', 'séries', 'filmes']) {
    const beforeCount = listed.filter((s) => category(s) === name).length;
    const count = result.filter((s) => category(s) === name).length;
    if (!result.length || count < beforeCount / 2) {
      throw new Error(
        `Catálogo suspeito: ${count} ${name}, antes eram ${beforeCount}. Nada foi alterado.`,
      );
    }
  }
  // Uma plataforma que encolhe pela metade indica falha na fonte.
  const count = (list, p) =>
    list.filter((s) => s.platforms?.includes(p) || s.unconfirmed?.includes(p))
      .length;
  for (const platform of Object.keys(PROVIDERS)) {
    const beforeCount = count(listed, platform);
    if (count(result, platform) < beforeCount / 2) {
      throw new Error(
        `Catálogo suspeito: ${platform} caiu de ${beforeCount} para ${count(result, platform)}. Nada foi alterado.`,
      );
    }
  }
  // Um título ausente fica mais uma rodada: pode ser falha passageira da fonte.
  for (const before of previous.shows) {
    if (titles.has(before.id) || !before.type) continue;
    const missingSince = before.missingSince ?? today;
    if (Date.parse(today) - Date.parse(missingSince) < GRACE_DAYS * 86400000)
      result.push({ ...before, missingSince });
  }
  // Repetidos saem depois das conferências, que comparam com a fonte.
  const shows = dropRepeated(result);
  shows.sort((a, b) => a.tmdbId - b.tmdbId || a.type.localeCompare(b.type));

  // Para a busca por descrição e para a tela de cada título.
  const texts = Object.fromEntries(
    shows.map((s) => [s.id, { o: overviews.get(s.id) ?? '' }]),
  );
  return {
    updatedAt: now.toISOString(),
    missingInBrazil: [...missing],
    shows,
    overviews: texts,
  };
}
