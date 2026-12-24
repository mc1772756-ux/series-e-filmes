// Funções puras, usadas pelo app e pelos testes.
export const PLATFORMS = {
  netflix: 'Netflix',
  prime: 'Prime Video',
  disney: 'Disney+',
  viki: 'Viki',
  globoplay: 'Globoplay',
};
export const COUNTRIES = {
  KR: 'Coreia do Sul',
  JP: 'Japão',
  CN: 'China',
  TW: 'Taiwan',
  TH: 'Tailândia',
};

// Nome de qualquer país; os de dorama têm a grafia fixa acima.
let regions = null;
export function countryName(code) {
  if (!code) return '';
  if (Object.hasOwn(COUNTRIES, code)) return COUNTRIES[code];
  try {
    regions ??= new Intl.DisplayNames('pt-BR', { type: 'region' });
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

export const isMovie = (show) => show?.type === 'movie';

// Animação, documentário, infantil, notícias, reality e talk show não são dorama.
const NOT_DRAMA = new Set([
  'Animação',
  'Documentário',
  'Kids',
  'News',
  'Reality',
  'Talk',
]);
// O catálogo pode trazer a resposta pronta; sem ela, dorama é série asiática de ficção.
export function isDorama(show) {
  if (typeof show.dorama === 'boolean') return show.dorama;
  return (
    !isMovie(show) &&
    Object.hasOwn(COUNTRIES, show.country ?? '') &&
    !show.genres?.some((g) => NOT_DRAMA.has(g))
  );
}

export const byMode = (shows, doramaOnly) =>
  doramaOnly ? shows.filter(isDorama) : shows;

// O TMDB não traduz estes gêneros para o português.
const GENRES = {
  'Action & Adventure': 'Ação e aventura',
  'Sci-Fi & Fantasy': 'Ficção científica e fantasia',
  'War & Politics': 'Guerra e política',
  Soap: 'Novela',
  História: 'Histórico',
};
export const genreLabel = (genre) =>
  Object.prototype.hasOwnProperty.call(GENRES, genre) ? GENRES[genre] : genre;
// Caminho de volta, para o que a pessoa digita em "Corrigir dados".
export const genreKey = (label) =>
  Object.keys(GENRES).find((k) => GENRES[k] === label) ?? label;

// Categorias tiradas dos temas (palavras-chave do TMDB, em inglês): o TMDB não tem, por exemplo,
// gênero de terror nem de romance para séries. Fantasma e vampiro sozinhos costumam ser fantasia.
const FROM_THEMES = [
  ['Terror', /horror|zombie|exorcis|haunted|slasher|vengeful ghost/],
  [
    'Romance',
    /^(.* )?(romance|romcom)$|^romantic|^(love triangle|first love|love story)$/,
  ],
  [
    'História',
    /^(historical|costume drama|period drama|wuxia|ancient (korea|china))|dynasty/,
  ],
  [
    'Fantasia',
    /fantasy|supernatural|^(magic|reincarnation|time travel|xianxia|chinese mythology|ghost|vampire)$/,
  ],
  [
    'Escolar',
    /high school|school life|college life|campus|school bullying|transfer student|^(school|university|college|student)$/,
  ],
  [
    'Médico',
    /doctor|hospital|surgeon|^(medical|medical drama|nurse|medic|paramedic)$/,
  ],
  [
    'Culinária',
    /^(female )?chef$|cuisine$|^(food|cooking|restaurant|culinary arts|food competition)$/,
  ],
  ['Vingança', /revenge|vengeance/],
];
const categories = new WeakMap();
// Gêneros do título mais as categorias dos temas. Um título pode ter várias.
export function categoriesOf(show) {
  let found = categories.get(show);
  if (!found) {
    const themes = (show.themes ?? []).map((t) => String(t).toLowerCase());
    found = new Set([
      ...(show.genres ?? []),
      ...FROM_THEMES.filter(([, re]) => themes.some((t) => re.test(t))).map(
        ([name]) => name,
      ),
    ]);
    categories.set(show, found);
  }
  return found;
}

// Aparência escolhida em Ajustes; a primeira, o app como sempre foi, é o padrão.
export const LOOKS = ['normal', 'genero', 'estacoes', 'ambos', 'webtoon'];
export const EFFECTS = ['auto', 'completo', 'leve'];

// Passo a passo para quando o navegador não abre a instalação sozinho.
export function installSteps(userAgent, touchPoints = 0) {
  // O iPad se apresenta como Mac; só o toque o diferencia.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && touchPoints > 1);
  if (ios) {
    return [
      'Abra este endereço no Safari.',
      'Toque no botão Compartilhar (quadrado com seta para cima).',
      'Escolha "Adicionar à Tela de Início".',
      'Toque em "Adicionar".',
    ];
  }
  return [
    'Abra este endereço no Chrome.',
    'Toque no menu ⋮ no canto da tela.',
    'Escolha "Instalar app" ou "Adicionar à tela inicial".',
    'Confirme em "Instalar".',
  ];
}

// Dez cores base: [tom para o modo escuro, tom para o modo claro].
export const COLORS = {
  Rosa: ['#ff7aa8', '#b8275f'],
  Vermelho: ['#ff7b72', '#b3261e'],
  Laranja: ['#ffa257', '#9a4a00'],
  Amarelo: ['#f2cc4d', '#765a00'],
  Verde: ['#6fd68a', '#1b6e37'],
  Turquesa: ['#4fd6c8', '#006b62'],
  Azul: ['#6fb1ff', '#1a5fb4'],
  Anil: ['#9fa8ff', '#3f46b8'],
  Roxo: ['#c79bff', '#6f35b0'],
  Cinza: ['#c3c7cf', '#4a505c'],
};

// Sons de bolha: cada uma é um tom curto que desliza de uma frequência (Hz) a outra.
// at e length são em segundos.
export const BUBBLES = {
  tap: [{ from: 380, to: 760, at: 0, length: 0.07 }],
  nav: [{ from: 520, to: 880, at: 0, length: 0.06 }],
  save: [
    { from: 420, to: 820, at: 0, length: 0.08 },
    { from: 620, to: 1240, at: 0.07, length: 0.1 },
  ],
  remove: [
    { from: 640, to: 320, at: 0, length: 0.09 },
    { from: 420, to: 200, at: 0.08, length: 0.12 },
  ],
};

// Estilos visuais; o primeiro é o padrão.
export const STYLES = ['cartoes', 'vitrine', 'romantico'];

export function parsePrefs(saved) {
  const p = saved && typeof saved === 'object' ? saved : {};
  return {
    style: STYLES.includes(p.style) ? p.style : STYLES[0],
    mode: p.mode === 'light' ? 'light' : 'dark',
    color: Object.prototype.hasOwnProperty.call(COLORS, p.color)
      ? p.color
      : 'Rosa',
    sound: p.sound !== false,
    motion: p.motion !== false,
    doramaOnly: p.doramaOnly === true,
    look: LOOKS.includes(p.look) ? p.look : LOOKS[0],
    effects: EFFECTS.includes(p.effects) ? p.effects : EFFECTS[0],
    streamings: Array.isArray(p.streamings)
      ? p.streamings.filter((s) =>
          Object.prototype.hasOwnProperty.call(PLATFORMS, s),
        )
      : [],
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

// Busca no Spotify: abre o aplicativo ou o site, sem login neste app nem chave.
export function spotifyLinks(show) {
  // O título em inglês é o mais usado nos álbuns de trilha.
  const name = show.englishTitle || show.title;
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
    return true;
  });
}

// Um comparador só: criar um a cada comparação é muito mais lento em listas grandes.
const collator = new Intl.Collator('pt-BR');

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

// Nota vazia vira null; aceita vírgula; fora de 0 a 10 é recusada (undefined).
export function parseScore(text) {
  const clean = String(text ?? '')
    .trim()
    .replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : undefined;
}

// Vale a nota mais recente: a buscada no aparelho ou a do catálogo.
export function bestRatings(show, mine) {
  const newer =
    Boolean(mine?.ratedAt) && mine.ratedAt >= (show.ratingsAt ?? '');
  const [first, second] =
    newer || !show.ratingsAt ? [mine, show] : [show, mine];
  return {
    imdb: first?.imdb || second?.imdb || null,
    rt: first?.rt || second?.rt || null,
  };
}

// O OMDb responde em inglês.
export function omdbError(error) {
  if (/api key/i.test(error))
    return 'O OMDb recusou a chave. Confira em Ajustes e veja se ela foi ativada pelo email.';
  if (/limit/i.test(error))
    return 'O limite diário do OMDb acabou. Tente de novo amanhã.';
  if (/not found|incorrect imdb/i.test(error))
    return 'O OMDb não tem esta série.';
  return 'O OMDb não respondeu: ' + error;
}

export function ratingsFromOmdb(data) {
  const imdb =
    data?.imdbRating && data.imdbRating !== 'N/A' ? data.imdbRating : null;
  const rt =
    data?.Ratings?.find((r) => r.Source === 'Rotten Tomatoes')?.Value ?? null;
  return { imdb, rt };
}

const isObject = (v) =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isList = (v) =>
  v === undefined ||
  (Array.isArray(v) && v.every((x) => typeof x === 'string'));
const isShow = (v) =>
  isObject(v) &&
  [v.genres, v.platforms, v.unconfirmed].every(isList) &&
  (v.title === undefined || isText(v.title));
const isScore = (v) =>
  v === null || v === undefined || (typeof v === 'number' && v >= 0 && v <= 10);

// Séries marcadas com "Não me interessa". Entrada estragada é ignorada: não vale perder o backup por ela.
export function cleanDismissed(saved) {
  if (!isObject(saved)) return {};
  return Object.fromEntries(
    Object.entries(saved)
      .filter(([, d]) => isObject(d))
      .map(([id, d]) => [id, { ...d, title: isText(d.title) ? d.title : id }]),
  );
}

// Listas guardadas no aparelho com algo estragado não podem derrubar o app:
// o que não dá para mostrar sai, e o que falta é completado.
export function cleanSaved(key, value) {
  if (!['watched', 'wishlist', 'custom', 'diary'].includes(key)) return value;
  if (!isObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => isObject(entry))
      .flatMap(([id, entry]) => {
        if (key === 'custom') {
          const change = cleanShow(entry);
          if (id.startsWith('manual-') && !change.title)
            change.title = 'Sem nome';
          return [[id, change]];
        }
        const show = cleanShow(entry.show);
        if (!show.title) show.title = id;
        if (key !== 'diary') return [[id, { ...entry, show }]];
        return [
          [
            id,
            {
              ...entry,
              show,
              episodes: isObject(entry.episodes) ? entry.episodes : {},
            },
          ],
        ];
      }),
  );
}

function cleanShow(show) {
  const out = { ...(isObject(show) ? show : {}) };
  if ('title' in out && !isText(out.title)) delete out.title;
  for (const field of ['genres', 'platforms', 'unconfirmed'])
    if (field in out && !isList(out[field])) delete out[field];
  return out;
}

export function parseBackup(text) {
  const invalid = new Error('O arquivo não é um backup válido.');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw invalid;
  }
  if (!isObject(data) || !isObject(data.watched) || !isObject(data.custom))
    throw invalid;
  const watchedOk = Object.values(data.watched).every(
    (w) =>
      isObject(w) && isScore(w.score) && isShow(w.show) && isText(w.show.title),
  );
  // Uma série incluída à mão precisa de nome; uma correção pode mudar só outros campos.
  const customOk = Object.entries(data.custom).every(
    ([id, c]) => isShow(c) && (!id.startsWith('manual-') || isText(c.title)),
  );
  // Backups antigos não têm a lista "Quero ver".
  const wishlist = data.wishlist ?? {};
  const wishlistOk =
    isObject(wishlist) &&
    Object.values(wishlist).every(
      (w) => isObject(w) && isShow(w.show) && isText(w.show.title),
    );
  if (!watchedOk || !customOk || !wishlistOk) throw invalid;
  return {
    watched: data.watched,
    custom: data.custom,
    wishlist,
    dismissed: cleanDismissed(data.dismissed),
  };
}

// Guarda só o que difere do catálogo, para o resto continuar sendo atualizado.
export function correctionFor(original, edited) {
  if (!original) return edited;
  const same = (a, b) =>
    JSON.stringify(Array.isArray(a) ? [...a].sort() : (a ?? null)) ===
    JSON.stringify(Array.isArray(b) ? [...b].sort() : (b ?? null));
  const change = Object.fromEntries(
    Object.entries(edited).filter(
      ([key, value]) => key !== 'unconfirmed' && !same(value, original[key]),
    ),
  );
  if (change.platforms) change.unconfirmed = edited.unconfirmed;
  return change;
}
