// Conquistas: contas puras sobre o que a pessoa já registrou. Nada é inventado:
// o que depende de data só conta quando a data foi guardada.
import { genreLabel, isMovie } from './lib.js';

// Só texto é data.
const dayOf = (iso) => {
  const date = new Date(typeof iso === 'string' ? iso : '');
  return Number.isNaN(date.getTime()) ? null : date;
};

// O sábado do fim de semana (no fuso do aparelho), ou null em dia útil.
function weekendOf(date) {
  const day = date.getDay();
  if (day !== 0 && day !== 6) return null;
  const saturday = new Date(date);
  saturday.setDate(date.getDate() - (day === 0 ? 1 : 0));
  return saturday.toDateString();
}

// Maior número de episódios marcados num só fim de semana. "Parei neste" grava
// o mesmo instante em vários: conta uma vez, porque não diz quando foram vistos.
export function bestWeekend(diary) {
  const weekends = new Map();
  for (const [id, entry] of Object.entries(diary ?? {})) {
    for (const e of Object.values(entry?.episodes ?? {})) {
      const date = dayOf(e?.at);
      const key = date && weekendOf(date);
      if (!key) continue;
      if (!weekends.has(key)) weekends.set(key, new Set());
      weekends.get(key).add(`${id}|${e.at}`);
    }
  }
  return Math.max(0, ...[...weekends.values()].map((s) => s.size));
}

// watched e diary: o que o app salva. shows: catálogo atual (pode estar vazio).
export function stats({ watched = {}, diary = {}, shows = [] }) {
  const byId =
    shows instanceof Map ? shows : new Map(shows.map((s) => [s.id, s]));
  const seen = Object.entries(watched).map(([id, w]) => ({
    ...w,
    show: byId.get(id) ?? w.show ?? {},
  }));
  const distinct = (list) => new Set(list.filter(Boolean)).size;
  const scores = seen.map((w) => w.score).filter((s) => typeof s === 'number');
  return {
    titles: seen.length,
    movies: seen.filter((w) => isMovie(w.show)).length,
    series: seen.filter((w) => !isMovie(w.show)).length,
    countries: distinct(seen.map((w) => w.show.country)),
    genres: distinct(
      seen.flatMap((w) => (w.show.genres ?? []).map(genreLabel)),
    ),
    rated: scores.length,
    tens: scores.filter((s) => s === 10).length,
    classics: seen.filter((w) => w.show.year > 0 && w.show.year < 2000).length,
    episodes: Object.values(diary).reduce(
      (n, d) => n + Object.keys(d?.episodes ?? {}).length,
      0,
    ),
    weekend: bestWeekend(diary),
  };
}

const medal = (id, icon, name, what, field, goal) => ({
  id,
  icon,
  name,
  what,
  field,
  goal,
});

// Os ids ficam guardados no aparelho: não mudar.
export const MEDALS = [
  medal('titulos-1', '🎬', 'Primeira sessão', 'título assistido', 'titles', 1),
  medal('titulos-10', '🍿', 'Pipoqueiro', 'títulos assistidos', 'titles', 10),
  medal('titulos-50', '🎞️', 'Cinéfilo', 'títulos assistidos', 'titles', 50),
  medal('titulos-100', '🏆', 'Centenário', 'títulos assistidos', 'titles', 100),
  medal('filmes-25', '📽️', 'Sala escura', 'filmes assistidos', 'movies', 25),
  medal('series-25', '📺', 'Seriador', 'séries assistidas', 'series', 25),
  medal('paises-3', '🧳', 'Passaporte', 'países', 'countries', 3),
  medal('paises-10', '🌍', 'Volta ao mundo', 'países', 'countries', 10),
  medal('generos-10', '🎭', 'De tudo um pouco', 'gêneros', 'genres', 10),
  medal('notas-20', '📝', 'Crítico', 'títulos com nota', 'rated', 20),
  medal('dez-1', '⭐', 'Nota dez', 'título com nota 10', 'tens', 1),
  medal(
    'classicos-5',
    '🕰️',
    'Das antigas',
    'títulos de antes de 2000',
    'classics',
    5,
  ),
  medal(
    'episodios-100',
    '📅',
    'Cem episódios',
    'episódios no Diário',
    'episodes',
    100,
  ),
  medal(
    'fimdesemana-5',
    '🌙',
    'Maratona de fim de semana',
    'episódios marcados num fim de semana',
    'weekend',
    5,
  ),
];

export function medals(data) {
  const s = stats(data);
  return MEDALS.map((m) => ({
    ...m,
    have: Math.min(s[m.field], m.goal),
    earned: s[m.field] >= m.goal,
  }));
}

// O que avisar. seen: ids já avisados (null na primeira vez do recurso).
export function fresh(list, seen) {
  const known = new Set(Array.isArray(seen) ? seen : []);
  const news = list.filter((m) => m.earned && !known.has(m.id));
  return {
    first: !Array.isArray(seen),
    news,
    seen: [...known, ...news.map((m) => m.id)],
  };
}
