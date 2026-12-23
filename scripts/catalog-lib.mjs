// Monta o catálogo a partir do TMDB (disponibilidade fornecida pela JustWatch).
export const COUNTRIES = ['KR', 'JP', 'CN', 'TW', 'TH'];
// Animação, documentário, infantil, notícias, reality e talk show não são dorama.
const EXCLUDED_GENRES = '16,99,10762,10763,10764,10767';
const PROVIDERS = {
  netflix: /^netflix( standard with ads)?$/i,
  prime: /^amazon prime video( with ads)?$/i,
  disney: /^disney( plus|\+)$/i,
  viki: /viki/i,
};

export function createClient(key, fetchImpl = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const isToken = key.startsWith('eyJ');
  return async function get(path, params = {}) {
    const url = new URL('https://api.themoviedb.org/3' + path);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    if (!isToken) url.searchParams.set('api_key', key);
    const headers = isToken ? { Authorization: `Bearer ${key}` } : {};
    for (let attempt = 1; ; attempt++) {
      let res;
      try {
        res = await fetchImpl(url, { headers });
      } catch (error) {
        if (attempt >= 5) throw new Error(`Falha de rede em ${path}: ${error.cause?.code ?? error.message}`);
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

async function providerIds(get, region) {
  const { results } = await get('/watch/providers/tv', { watch_region: region, language: 'en-US' });
  return Object.fromEntries(Object.entries(PROVIDERS).map(([platform, pattern]) =>
    [platform, results.filter((p) => pattern.test(p.provider_name.trim())).map((p) => p.provider_id)]));
}

async function discover(get, params) {
  const results = [];
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, 500); page++) {
    const data = await get('/discover/tv', { ...params, page });
    pages = data.total_pages;
    results.push(...data.results);
  }
  return results;
}

const isLatin = (text) => !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);

// previousDetails guarda sinopses e palavras-chave já buscadas, para a busca por descrição.
export async function buildCatalog(get, previous = { shows: [] }, now = new Date(), previousDetails = {}) {
  const today = now.toISOString().slice(0, 10);
  const genreList = await get('/genre/tv/list', { language: 'pt-BR' });
  const genreNames = new Map(genreList.genres.map((g) => [g.id, g.name]));
  const shows = new Map();
  const overviews = new Map();
  const br = await providerIds(get, 'BR');
  const us = await providerIds(get, 'US');

  // O Viki também é consultado nos EUA: o que só aparece lá fica "não confirmado".
  const searches = [
    ...Object.keys(PROVIDERS).map((platform) => ({ platform, region: 'BR', ids: br[platform], confirmed: true })),
    { platform: 'viki', region: 'US', ids: us.viki, confirmed: false },
  ];
  const missing = Object.keys(PROVIDERS).filter((p) => !br[p].length);

  for (const { platform, region, ids, confirmed } of searches) {
    if (!ids.length) continue;
    for (const country of COUNTRIES) {
      const params = {
        watch_region: region,
        with_watch_providers: ids.join('|'),
        with_watch_monetization_types: 'flatrate|free|ads',
        with_origin_country: country,
        without_genres: EXCLUDED_GENRES,
        'first_air_date.lte': today,
        sort_by: 'first_air_date.desc',
      };
      const portuguese = await discover(get, { ...params, language: 'pt-BR' });
      if (!portuguese.length) continue;
      const englishItems = new Map((await discover(get, { ...params, language: 'en-US' })).map((s) => [s.id, s]));
      for (const item of portuguese) {
        let show = shows.get(item.id);
        if (!show) {
          const englishTitle = englishItems.get(item.id)?.name ?? null;
          // Sem sinopse em português, fica a em inglês.
          overviews.set(`tmdb-${item.id}`, item.overview || englishItems.get(item.id)?.overview || '');
          // Sem tradução, o TMDB devolve o título em coreano, chinês etc.
          const title = isLatin(item.name) ? item.name : englishTitle || item.name;
          show = {
            id: `tmdb-${item.id}`,
            tmdbId: item.id,
            title,
            originalTitle: item.original_name,
            englishTitle,
            year: Number(item.first_air_date?.slice(0, 4)) || null,
            country,
            genres: (item.genre_ids ?? []).map((g) => genreNames.get(g)).filter(Boolean),
            platforms: [],
            unconfirmed: [],
            poster: item.poster_path ?? null,
          };
          shows.set(item.id, show);
        }
        const list = confirmed ? show.platforms : show.unconfirmed;
        if (!list.includes(platform) && !show.platforms.includes(platform)) list.push(platform);
      }
    }
  }

  const old = new Map(previous.shows.map((s) => [s.id, s]));
  const firstRun = previous.shows.length === 0;
  const result = [...shows.values()];
  for (const show of result) {
    const before = old.get(show.id);
    // Na primeira carga nada é "novo".
    show.firstSeen = before ? before.firstSeen ?? null : firstRun ? null : today;
    show.imdbId = before?.imdbId ?? null;
    // As notas vêm de outra rotina; a atualização do catálogo não as apaga.
    for (const field of ['imdb', 'rt', 'ratingsAt']) if (before?.[field] !== undefined) show[field] = before[field];
  }

  const pending = result.filter((s) => !s.imdbId);
  for (let i = 0; i < pending.length; i += 10) {
    await Promise.all(pending.slice(i, i + 10).map(async (show) => {
      // Uma série com erro fica sem código agora e é tentada de novo na próxima semana.
      show.imdbId = await get(`/tv/${show.tmdbId}/external_ids`).then((r) => r.imdb_id || null, () => null);
    }));
  }

  if (!result.length || result.length < previous.shows.length / 2) {
    throw new Error(`Catálogo suspeito: ${result.length} séries, antes eram ${previous.shows.length}. Nada foi alterado.`);
  }
  // Uma plataforma que encolhe pela metade indica falha na fonte.
  const count = (list, p) => list.filter((s) => s.platforms?.includes(p) || s.unconfirmed?.includes(p)).length;
  for (const platform of Object.keys(PROVIDERS)) {
    const beforeCount = count(previous.shows, platform);
    if (count(result, platform) < beforeCount / 2) {
      throw new Error(`Catálogo suspeito: ${platform} caiu de ${beforeCount} para ${count(result, platform)}. Nada foi alterado.`);
    }
  }
  result.sort((a, b) => a.tmdbId - b.tmdbId);

  const details = {};
  for (const show of result) {
    details[show.id] = { o: overviews.get(show.id) };
    const known = previousDetails[show.id]?.k;
    if (known) details[show.id].k = known;
  }
  const untagged = result.filter((s) => !details[s.id].k);
  for (let i = 0; i < untagged.length; i += 10) {
    await Promise.all(untagged.slice(i, i + 10).map(async (show) => {
      // Falha aqui não derruba o catálogo; tenta de novo na próxima semana.
      const keywords = await get(`/tv/${show.tmdbId}/keywords`).then((r) => r.results?.map((k) => k.name), () => null);
      if (keywords) details[show.id].k = keywords;
    }));
  }
  return { updatedAt: now.toISOString(), missingInBrazil: missing, shows: result, details };
}
