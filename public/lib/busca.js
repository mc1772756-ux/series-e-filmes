// Juntar, filtrar e ordenar o catálogo.
import { isMovie, categoriesOf } from './titulos.js';

// Nenhum streaming marcado significa todos. Série sem plataforma informada continua visível.
export function byStreaming(shows, mine = []) {
  if (!mine.length) return shows;
  return shows.filter((s) => {
    const all = [...(s.platforms ?? []), ...(s.unconfirmed ?? [])];
    return !all.length || all.some((p) => mine.includes(p));
  });
}

// Busca no Spotify: abre o aplicativo ou o site, sem login neste app nem chave.
export function spotifyLinks(show) {
  // O título em inglês é o mais usado nos álbuns de trilha.
  // Meio emoji solto (título cortado) não pode virar endereço: encodeURIComponent falharia.
  const name = String(show.englishTitle || show.title).replace(
    /\p{Surrogate}/gu,
    '',
  );
  const search = (query, kind) =>
    `https://open.spotify.com/search/${encodeURIComponent(query)}/${kind}`;
  return {
    soundtrack: search(
      `${name} ${isMovie(show) ? 'soundtrack' : 'OST'}`,
      'albums',
    ),
    playlists: search(name, 'playlists'),
  };
}

export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Junta o catálogo com as correções e inclusões feitas no aparelho.
export function mergeCatalog(shows, custom = {}) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  for (const [id, change] of Object.entries(custom)) {
    // Correção de uma série que saiu do catálogo não recria a série.
    if (!byId.has(id) && !id.startsWith('manual-')) continue;
    const show = {
      genres: [],
      platforms: [],
      unconfirmed: [],
      ...byId.get(id),
      ...change,
      id,
      edited: true,
    };
    // Corrigir país, gênero ou tipo muda a resposta sobre ser dorama.
    if (['country', 'genres', 'type'].some((key) => key in change))
      delete show.dorama;
    byId.set(id, show);
  }
  return [...byId.values()];
}

// Tirar acentos de milhares de nomes a cada letra trava o celular: faz uma vez por série.
const searchable = new WeakMap();

function titles(show) {
  let text = searchable.get(show);
  if (text === undefined) {
    text = [show.title, show.originalTitle, show.englishTitle]
      .map(normalize)
      .join('\n');
    searchable.set(show, text);
  }
  return text;
}

export function filterShows(shows, f = {}) {
  const query = normalize(f.query);
  return shows.filter((s) => {
    if (query && !titles(s).includes(query)) return false;
    if (f.type && isMovie(s) !== (f.type === 'movie')) return false;
    if (
      f.platform &&
      !s.platforms?.includes(f.platform) &&
      !s.unconfirmed?.includes(f.platform)
    )
      return false;
    if (f.genre && !categoriesOf(s).has(f.genre)) return false;
    if (f.country && s.country !== f.country) return false;
    if (f.year && String(s.year) !== String(f.year)) return false;
    // Teste das etiquetas escolhidas (hasTags).
    if (f.tagged && !f.tagged(s)) return false;
    return true;
  });
}

// Um comparador só: criar um a cada comparação é muito mais lento em listas grandes.
const collator = new Intl.Collator('pt-BR', {
  ignorePunctuation: true,
  numeric: true,
});

export function sortShows(shows, order = 'recent') {
  const byTitle = (a, b) => collator.compare(a.title, b.title);
  const by = (field) => (a, b) =>
    (b[field] || 0) - (a[field] || 0) || byTitle(a, b);
  return [...shows].sort(
    order === 'title'
      ? byTitle
      : by(order === 'popular' ? 'popularity' : 'year'),
  );
}

export function isNew(show, now = new Date(), days = 30) {
  return (
    Boolean(show.firstSeen) && now - new Date(show.firstSeen) <= days * 86400000
  );
}
