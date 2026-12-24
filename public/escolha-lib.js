// "O que ver agora": escolhe 3 títulos pelo humor, tempo e companhia.
import { bestRatings, categoriesOf, isMovie } from './lib.js';

// tags: etiquetas do título; genres: saída para quem não tem etiqueta.
export const MOODS = {
  rir: { name: 'Rir', tags: ['rir', 'fofo'], genres: ['Comédia'] },
  leve: {
    name: 'Algo leve',
    tags: ['leve', 'aconchego', 'fofo'],
    genres: ['Comédia', 'Família'],
  },
  romance: { name: 'Romance', tags: ['romance'], genres: ['Romance'] },
  chorar: {
    name: 'Me emocionar',
    tags: ['chorar', 'inspirador'],
    genres: ['Drama'],
  },
  tensao: {
    name: 'Adrenalina',
    tags: ['adrenalina', 'tenso'],
    genres: ['Action & Adventure', 'Ação', 'Thriller'],
  },
  pensar: {
    name: 'Mistério',
    tags: ['misterio', 'pensar'],
    genres: ['Mistério'],
  },
  medo: { name: 'Sentir medo', tags: ['medo'], genres: ['Terror'] },
  tanto: { name: 'Tanto faz', tags: [], genres: [] },
};

export const TIMES = {
  curto: 'Até 40 minutos',
  hora: 'Cerca de 1 hora',
  noite: 'Uma noite inteira',
  fim: 'O fim de semana',
};

export const COMPANIES = {
  so: 'Só eu',
  par: 'Com meu par',
  amigos: 'Com amigos',
  criancas: 'Com crianças',
};

const BOOST = {
  par: ['romance', 'fofo'],
  amigos: ['rir', 'adrenalina', 'misterio'],
};
// Com crianças, nada disto.
const ADULT_TAGS = ['medo', 'sombrio', 'serial', 'crime'];
const ADULT_GENRES = ['Terror', 'Crime', 'Thriller', 'War & Politics'];
const KID_GENRES = ['Kids', 'Família'];

const hours = (min) => {
  const h = Math.round(min / 60);
  return h === 1 ? '1 hora' : `${h} horas`;
};

// Cabe no tempo? Devolve a frase que explica, ou null.
export function fits(show, time) {
  const run = show.runtime;
  if (!(run > 0)) return null;
  if (isMovie(show)) {
    const max = { curto: 45, hora: 75, noite: 210 }[time];
    return run <= max ? `o filme dura ${run} min` : null;
  }
  const episode = `cada episódio tem ${run} min`;
  if (time === 'curto') return run <= 40 ? episode : null;
  if (time === 'hora') {
    if (run > 75) return null;
    return run <= 35 ? `dá para ver 2 episódios de ${run} min` : episode;
  }
  if (time === 'noite')
    return run <= 70 ? `${episode}, dá para ver alguns` : null;
  const total = run * (show.episodes || 0);
  return total >= 180 && total <= 1200
    ? `a série toda tem cerca de ${hours(total)}`
    : null;
}

export function forKids(show, tags) {
  const genres = show.genres ?? [];
  if (!tags.includes('criancas') && !genres.some((g) => KID_GENRES.includes(g)))
    return false;
  return (
    !tags.some((t) => ADULT_TAGS.includes(t)) &&
    !genres.some((g) => ADULT_GENRES.includes(g))
  );
}

// Quanto o título tem do humor pedido; 0 é nada.
function moodPoints(show, tags, mood) {
  const wanted = MOODS[mood];
  if (!wanted.tags.length) return 1;
  // A primeira etiqueta é a mais marcante.
  const at = tags.findIndex((t) => wanted.tags.includes(t));
  if (at >= 0) return Math.max(1, 4 - at);
  if (tags.length) return 0;
  const genres = categoriesOf(show);
  return wanted.genres.some((g) => genres.has(g)) ? 1 : 0;
}

// Uma frase por opção. `used` evita repetir o mesmo complemento nas três.
function reason(item, company, labels, used) {
  const { show, time, wished, liked, tags } = item;
  const imdb = Number(bestRatings(show).imdb);
  const extras = [
    wished && 'está no seu “Quero ver”',
    imdb >= 7.5 && `tem nota ${String(imdb).replace('.', ',')} no IMDb`,
    liked && 'parece com o que você gostou',
    company === 'criancas' && 'serve para ver com crianças',
    BOOST[company]?.some((t) => tags.includes(t)) &&
      `combina com ver ${company === 'par' ? 'a dois' : 'entre amigos'}`,
    show.popularity >= 50 && 'está em alta',
  ].filter(Boolean);
  const extra = extras.find((e) => !used.has(e)) ?? (wished && extras[0]);
  if (extra) used.add(extra);
  const own = labels.slice(0, 2).map((l) => `“${l.toLowerCase()}”`);
  const first = own.length && `é marcado como ${own.join(' e ')}`;
  const parts = [first, time, extra].filter(Boolean);
  const last = parts.pop();
  const text = parts.length ? `${parts.join(', ')} e ${last}` : last;
  return text[0].toUpperCase() + text.slice(1) + '.';
}

// Devolve até `count` { show, reason }. `liked` são ids na ordem do "Para você".
export function pick({
  shows,
  mood = 'tanto',
  time = 'hora',
  company = 'so',
  tagsOf = () => [],
  labelsOf = () => [],
  skip = () => false,
  wishlist = {},
  liked = [],
  random = Math.random,
  count = 3,
}) {
  const rank = new Map(liked.slice(0, 200).map((id, i) => [id, i]));
  const found = [];
  for (const show of shows) {
    if (skip(show)) continue;
    const fit = fits(show, time);
    if (!fit) continue;
    const tags = tagsOf(show);
    if (company === 'criancas' && !forKids(show, tags)) continue;
    const match = moodPoints(show, tags, mood);
    if (!match) continue;
    const wished = Object.hasOwn(wishlist, show.id);
    const at = rank.get(show.id);
    const imdb = Number(bestRatings(show).imdb);
    const points =
      match +
      Math.log10((show.popularity || 0) + 1) * 2 +
      (imdb ? (imdb - 6.5) * 0.8 : 0) +
      (at === undefined ? 0 : 3 - at / 100) +
      (wished ? 2.5 : 0) +
      (show.platforms?.length ? 1 : 0) +
      (BOOST[company]?.some((t) => tags.includes(t)) ? 1 : 0) +
      random() * 3;
    found.push({
      show,
      tags,
      time: fit,
      wished,
      liked: at !== undefined,
      points,
    });
  }
  found.sort((a, b) => b.points - a.points);
  // Três parecidos não ajudam a escolher: repetir gêneros ou país custa pontos.
  const chosen = [];
  const pool = found.slice(0, 40);
  const kind = (show) => [...(show.genres ?? [])].sort().join('|');
  const cost = ({ show, points }) =>
    points -
    chosen.reduce(
      (n, c) =>
        n +
        (kind(c.show) === kind(show) ? 1.5 : 0) +
        (c.show.country === show.country ? 0.5 : 0),
      0,
    );
  while (chosen.length < count && pool.length) {
    let best = 0;
    for (let i = 1; i < pool.length; i++)
      if (cost(pool[i]) > cost(pool[best])) best = i;
    chosen.push(...pool.splice(best, 1));
  }
  const used = new Set();
  return chosen.map((item) => ({
    show: item.show,
    reason: reason(item, company, labelsOf(item.show), used),
  }));
}

// Sorteia um da lista, sem repetir o anterior.
export function draw(list, previous, random = Math.random) {
  const pool = list.length > 1 ? list.filter((s) => s.id !== previous) : list;
  return pool[Math.floor(random() * pool.length)] ?? null;
}

// Passos da roleta: cada vez mais devagar, terminando no sorteado.
export function spinSteps(list, winner, steps = 18, random = Math.random) {
  const out = [];
  let last = null;
  for (let i = 0; i < steps - 1; i++) {
    const next = draw(list, last?.id, random);
    out.push(next);
    last = next;
  }
  out.push(winner);
  return out.map((show, i) => ({ show, wait: 60 + Math.round(i * i * 0.9) }));
}
