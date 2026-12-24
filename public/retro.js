// Retrospectiva do ano: só contas, sem tela. Usada pelo app e pelos testes.
import { genreLabel, isMovie } from './lib.js';
import { countryName } from './details.js';

// Antes da retrospectiva o app não guardava a data: o que já estava em "Assistidas" conta em 2026.
export const UNDATED_YEAR = 2026;
// Usados quando o catálogo ainda não informa a duração da série.
const EPISODES = 16;
const MINUTES = 60;
const MOVIE_MINUTES = 120;
// Países cujas séries são chamadas de dorama.
const DORAMA = ['KR', 'JP', 'CN', 'TW', 'TH'];

// Só texto é data: números e outros valores de um arquivo alterado não contam como 1970.
const yearOf = (iso) => {
  const year = new Date(typeof iso === 'string' ? iso : '').getFullYear();
  return Number.isNaN(year) ? null : year;
};
const positive = (n) => (Number.isFinite(n) && n > 0 ? n : null);
const watchedYear = (w) => yearOf(w.at) ?? UNDATED_YEAR;
const episodesOf = (diary, id) =>
  Object.values(diary?.[id]?.episodes ?? {}).filter(Boolean);

export function retroYears(watched, diary = {}) {
  const years = new Set(
    Object.values(watched).filter(Boolean).map(watchedYear),
  );
  for (const id of Object.keys(diary)) {
    for (const e of episodesOf(diary, id))
      if (yearOf(e.at)) years.add(yearOf(e.at));
  }
  return [...years].sort((a, b) => b - a);
}

// Minutos de uma série no ano. null quando nada dela foi visto no ano.
function minutesInYear(show, w, episodes, year) {
  const runtime = positive(show.runtime);
  if (isMovie(show))
    return w && watchedYear(w) === year ? (runtime ?? MOVIE_MINUTES) : null;
  const total = (list) =>
    list.reduce((sum, e) => sum + (positive(e.min) ?? runtime ?? MINUTES), 0);
  const inYear = episodes.filter((e) => yearOf(e.at) === year);
  if (!w || watchedYear(w) !== year)
    return inYear.length ? total(inYear) : null;
  // Série terminada no ano: conta inteira, menos o visto antes e o que o diário data em outros anos.
  const seasons = Array.isArray(show.seasons)
    ? show.seasons.reduce((a, b) => a + b, 0)
    : 0;
  const count = positive(show.episodes) ?? positive(seasons) ?? EPISODES;
  const others = episodes.filter((e) => yearOf(e.at) !== year);
  return Math.max(total(inYear), count * (runtime ?? MINUTES) - total(others));
}

// Os mais frequentes primeiro; empate em ordem alfabética.
function top(names, limit) {
  const counts = new Map();
  for (const name of names.filter((n) => typeof n === 'string' && n))
    counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export function retrospective({
  watched,
  diary = {},
  shows = [],
  people = null,
  year,
}) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  const list = [];
  for (const id of new Set([...Object.keys(watched), ...Object.keys(diary)])) {
    const w = watched[id];
    const show = byId.get(id) ?? w?.show ?? diary[id]?.show;
    if (!show) continue;
    const minutes = minutesInYear(show, w, episodesOf(diary, id), year);
    if (minutes !== null)
      list.push({ id, show, minutes, score: w?.score ?? null });
  }
  // Só o elenco principal (os primeiros da lista), para figurantes não contarem.
  const mainCast = (id) => {
    const cast = people?.shows?.[id]?.cast;
    return Array.isArray(cast) ? [...new Set(cast.slice(0, 5))] : [];
  };
  const actors = list
    .flatMap(({ id }) => mainCast(id))
    .map((person) => people.people?.[person]?.name);
  return {
    year,
    count: list.length,
    movies: list.filter((s) => isMovie(s.show)).length,
    onlyDoramas: list.every(
      (s) => !isMovie(s.show) && DORAMA.includes(s.show.country),
    ),
    hours: Math.round(list.reduce((sum, s) => sum + s.minutes, 0) / 60),
    genres: top(list.flatMap((s) => s.show.genres ?? []).map(genreLabel), 5),
    countries: top(
      list.map((s) => countryName(s.show.country)),
      5,
    ),
    actors: top(actors, 5),
    favorites: list
      .filter((s) => typeof s.score === 'number')
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.show.title.localeCompare(b.show.title, 'pt-BR'),
      )
      .slice(0, 5)
      .map((s) => ({ name: s.show.title, score: s.score })),
  };
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const series = (n) => plural(n, 'série', 'séries');
const titles = (n) => plural(n, 'título', 'títulos');
const summary = ({ count, movies }) =>
  [
    count > movies && series(count - movies),
    movies && plural(movies, 'filme', 'filmes'),
  ]
    .filter(Boolean)
    .join(' e ');

// O que vai escrito em cada cartão. Cartão sem dados não aparece.
export function retroCards(r) {
  if (!r.count) return [];
  const ranking = (slug, title, rows, detail) =>
    rows.length && {
      slug,
      title,
      rows: rows.map((row) => ({ name: row.name, detail: detail(row) })),
    };
  const noun = r.movies ? titles : series;
  return [
    r.hours > 0 && {
      slug: 'horas',
      title: r.onlyDoramas ? 'Meu ano em doramas' : 'Meu ano na tela',
      big: String(r.hours),
      caption: r.hours === 1 ? 'hora, mais ou menos' : 'horas, mais ou menos',
      footnote: summary(r),
    },
    ranking('generos', 'Meus gêneros', r.genres, (g) => noun(g.count)),
    ranking('paises', 'Meus países', r.countries, (c) => noun(c.count)),
    ranking('atores', 'Quem eu mais vi', r.actors, (a) => noun(a.count)),
    ranking(
      'favoritas',
      'Minhas favoritas',
      r.favorites,
      (f) => `nota ${String(f.score).replace('.', ',')}`,
    ),
  ].filter(Boolean);
}
