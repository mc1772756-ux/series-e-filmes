// Plataformas, países, filme ou dorama e gêneros.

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
