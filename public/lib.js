// Funções puras, usadas pelo app e pelos testes.
export const PLATFORMS = { netflix: 'Netflix', prime: 'Prime Video', disney: 'Disney+', viki: 'Viki' };
export const COUNTRIES = { KR: 'Coreia do Sul', JP: 'Japão', CN: 'China', TW: 'Taiwan', TH: 'Tailândia' };

// O TMDB não traduz estes gêneros para o português.
const GENRES = {
  'Action & Adventure': 'Ação e aventura', 'Sci-Fi & Fantasy': 'Ficção científica e fantasia',
  'War & Politics': 'Guerra e política', 'Soap': 'Novela',
};
export const genreLabel = (genre) => (Object.prototype.hasOwnProperty.call(GENRES, genre) ? GENRES[genre] : genre);
// Caminho de volta, para o que a pessoa digita em "Corrigir dados".
export const genreKey = (label) => Object.keys(GENRES).find((k) => GENRES[k] === label) ?? label;

// Passo a passo para quando o navegador não abre a instalação sozinho.
export function installSteps(userAgent, touchPoints = 0) {
  // O iPad se apresenta como Mac; só o toque o diferencia.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  if (ios) {
    return ['Abra este endereço no Safari.', 'Toque no botão Compartilhar (quadrado com seta para cima).',
      'Escolha "Adicionar à Tela de Início".', 'Toque em "Adicionar".'];
  }
  return ['Abra este endereço no Chrome.', 'Toque no menu ⋮ no canto da tela.',
    'Escolha "Instalar app" ou "Adicionar à tela inicial".', 'Confirme em "Instalar".'];
}

// Dez cores base: [tom para o modo escuro, tom para o modo claro].
export const COLORS = {
  'Rosa': ['#ff7aa8', '#b8275f'], 'Vermelho': ['#ff7b72', '#b3261e'], 'Laranja': ['#ffa257', '#9a4a00'],
  'Amarelo': ['#f2cc4d', '#765a00'], 'Verde': ['#6fd68a', '#1b6e37'], 'Turquesa': ['#4fd6c8', '#006b62'],
  'Azul': ['#6fb1ff', '#1a5fb4'], 'Anil': ['#9fa8ff', '#3f46b8'], 'Roxo': ['#c79bff', '#6f35b0'],
  'Cinza': ['#c3c7cf', '#4a505c'],
};

// Sons de bolha: cada uma é um tom curto que desliza de uma frequência (Hz) a outra.
// at e length são em segundos.
export const BUBBLES = {
  tap: [{ from: 380, to: 760, at: 0, length: 0.07 }],
  nav: [{ from: 520, to: 880, at: 0, length: 0.06 }],
  save: [{ from: 420, to: 820, at: 0, length: 0.08 }, { from: 620, to: 1240, at: 0.07, length: 0.1 }],
  remove: [{ from: 640, to: 320, at: 0, length: 0.09 }, { from: 420, to: 200, at: 0.08, length: 0.12 }],
};

// Estilos visuais; o primeiro é o padrão.
export const STYLES = ['cartoes', 'vitrine', 'romantico'];

export function parsePrefs(saved) {
  const p = saved && typeof saved === 'object' ? saved : {};
  return {
    style: STYLES.includes(p.style) ? p.style : STYLES[0],
    mode: p.mode === 'light' ? 'light' : 'dark',
    color: Object.prototype.hasOwnProperty.call(COLORS, p.color) ? p.color : 'Rosa',
    sound: p.sound !== false,
    streamings: Array.isArray(p.streamings) ? p.streamings.filter((s) => Object.prototype.hasOwnProperty.call(PLATFORMS, s)) : [],
  };
}

// Nenhum streaming marcado significa todos. Série sem plataforma informada continua visível.
export function byStreaming(shows, mine = []) {
  if (!mine.length) return shows;
  return shows.filter((s) => {
    const all = [...(s.platforms ?? []), ...(s.unconfirmed ?? [])];
    return !all.length || all.some((p) => mine.includes(p));
  });
}

// Filme não tem temporada nem episódio. Sem o campo, é série.
export const isMovie = (show) => show?.type === 'movie';

// Busca no Spotify: abre o aplicativo ou o site, sem login neste app nem chave.
export function spotifyLinks(show) {
  // O título em inglês é o mais usado nos álbuns de trilha.
  const name = show.englishTitle || show.title;
  const search = (query, kind) => `https://open.spotify.com/search/${encodeURIComponent(query)}/${kind}`;
  return { soundtrack: search(`${name} ${isMovie(show) ? 'soundtrack' : 'OST'}`, 'albums'), playlists: search(name, 'playlists') };
}

export function normalize(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Junta o catálogo com as correções e inclusões feitas no aparelho.
export function mergeCatalog(shows, custom = {}) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  for (const [id, change] of Object.entries(custom)) {
    // Correção de uma série que saiu do catálogo não recria a série.
    if (!byId.has(id) && !id.startsWith('manual-')) continue;
    byId.set(id, { genres: [], platforms: [], unconfirmed: [], ...byId.get(id), ...change, id, edited: true });
  }
  return [...byId.values()];
}

export function filterShows(shows, f = {}) {
  const query = normalize(f.query);
  return shows.filter((s) => {
    if (query && ![s.title, s.originalTitle, s.englishTitle].some((t) => normalize(t).includes(query))) return false;
    if (f.platform && !s.platforms?.includes(f.platform) && !s.unconfirmed?.includes(f.platform)) return false;
    if (f.genre && !s.genres?.includes(f.genre)) return false;
    if (f.country && s.country !== f.country) return false;
    if (f.year && String(s.year) !== String(f.year)) return false;
    return true;
  });
}

export function sortShows(shows, order = 'recent') {
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'pt-BR');
  return [...shows].sort(order === 'title' ? byTitle : (a, b) => (b.year || 0) - (a.year || 0) || byTitle(a, b));
}

export function isNew(show, now = new Date(), days = 30) {
  return Boolean(show.firstSeen) && now - new Date(show.firstSeen) <= days * 86400000;
}

// Nota vazia vira null; aceita vírgula; fora de 0 a 10 é recusada (undefined).
export function parseScore(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : undefined;
}

// Vale a nota mais recente: a buscada no aparelho ou a do catálogo.
export function bestRatings(show, mine) {
  const newer = Boolean(mine?.ratedAt) && mine.ratedAt >= (show.ratingsAt ?? '');
  const [first, second] = newer || !show.ratingsAt ? [mine, show] : [show, mine];
  return { imdb: first?.imdb || second?.imdb || null, rt: first?.rt || second?.rt || null };
}

// O OMDb responde em inglês.
export function omdbError(error) {
  if (/api key/i.test(error)) return 'O OMDb recusou a chave. Confira em Ajustes e veja se ela foi ativada pelo email.';
  if (/limit/i.test(error)) return 'O limite diário do OMDb acabou. Tente de novo amanhã.';
  if (/not found|incorrect imdb/i.test(error)) return 'O OMDb não tem esta série.';
  return 'O OMDb não respondeu: ' + error;
}

export function ratingsFromOmdb(data) {
  const imdb = data?.imdbRating && data.imdbRating !== 'N/A' ? data.imdbRating : null;
  const rt = data?.Ratings?.find((r) => r.Source === 'Rotten Tomatoes')?.Value ?? null;
  return { imdb, rt };
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isList = (v) => v === undefined || (Array.isArray(v) && v.every((x) => typeof x === 'string'));
const isShow = (v) => isObject(v) && [v.genres, v.platforms, v.unconfirmed].every(isList)
  && (v.title === undefined || isText(v.title));
const isScore = (v) => v === null || v === undefined || (typeof v === 'number' && v >= 0 && v <= 10);

// Séries marcadas com "Não me interessa". Entrada estragada é ignorada: não vale perder o backup por ela.
export function cleanDismissed(saved) {
  if (!isObject(saved)) return {};
  return Object.fromEntries(Object.entries(saved).filter(([, d]) => isObject(d))
    .map(([id, d]) => [id, { ...d, title: isText(d.title) ? d.title : id }]));
}

export function parseBackup(text) {
  const invalid = new Error('O arquivo não é um backup válido.');
  let data;
  try { data = JSON.parse(text); } catch { throw invalid; }
  if (!isObject(data) || !isObject(data.watched) || !isObject(data.custom)) throw invalid;
  const watchedOk = Object.values(data.watched)
    .every((w) => isObject(w) && isScore(w.score) && isShow(w.show) && isText(w.show.title));
  // Uma série incluída à mão precisa de nome; uma correção pode mudar só outros campos.
  const customOk = Object.entries(data.custom)
    .every(([id, c]) => isShow(c) && (!id.startsWith('manual-') || isText(c.title)));
  // Backups antigos não têm a lista "Quero ver".
  const wishlist = data.wishlist ?? {};
  const wishlistOk = isObject(wishlist) && Object.values(wishlist)
    .every((w) => isObject(w) && isShow(w.show) && isText(w.show.title));
  if (!watchedOk || !customOk || !wishlistOk) throw invalid;
  return { watched: data.watched, custom: data.custom, wishlist, dismissed: cleanDismissed(data.dismissed) };
}

// Guarda só o que difere do catálogo, para o resto continuar sendo atualizado.
export function correctionFor(original, edited) {
  if (!original) return edited;
  const same = (a, b) => JSON.stringify(Array.isArray(a) ? [...a].sort() : a ?? null)
    === JSON.stringify(Array.isArray(b) ? [...b].sort() : b ?? null);
  const change = Object.fromEntries(Object.entries(edited)
    .filter(([key, value]) => key !== 'unconfirmed' && !same(value, original[key])));
  if (change.platforms) change.unconfirmed = edited.unconfirmed;
  return change;
}
