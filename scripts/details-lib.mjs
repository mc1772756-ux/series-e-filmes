// Detalhes de cada título no TMDB: código do IMDb, temas, temporadas, duração e quem fez.
// É a única coleta desses dados; outras partes do app só leem.

const byEpisodes = (a, b) =>
  (b.total_episode_count ?? 0) - (a.total_episode_count ?? 0);
const unique = (ids) => [...new Set(ids)];

function crewIds(crew, department, jobs) {
  return [...crew]
    .sort(byEpisodes)
    .filter(
      (p) =>
        p.department === department &&
        (!jobs || p.jobs?.some((j) => jobs.includes(j.job))),
    )
    .map((p) => p.id);
}

export function parseDetails(data) {
  const cast = (data.aggregate_credits?.cast ?? []).slice(0, 12);
  const crew = data.aggregate_credits?.crew ?? [];
  const created = data.created_by ?? [];
  const directors = unique(
    crewIds(crew, 'Directing', ['Director', 'Series Director']),
  ).slice(0, 6);
  const writers = unique([
    ...created.map((p) => p.id),
    ...crewIds(crew, 'Writing'),
  ]).slice(0, 6);
  // A temporada 0 é a dos especiais.
  const listed = (data.seasons ?? [])
    .filter((s) => s.season_number > 0 && s.episode_count > 0)
    .sort((a, b) => a.season_number - b.season_number);
  // A posição é o número da temporada: uma temporada sem episódios vira 0, para as seguintes não mudarem.
  // Há séries numeradas por ano (2024, 2025); essas ficam em sequência.
  const last = listed.at(-1)?.season_number ?? 0;
  const seasons =
    last <= 100
      ? Array.from(
          { length: last },
          (_, i) =>
            listed.find((s) => s.season_number === i + 1)?.episode_count ?? 0,
        )
      : listed.map((s) => s.episode_count);

  const used = new Set([...cast.map((p) => p.id), ...directors, ...writers]);
  const people = {};
  for (const p of [...cast, ...crew, ...created]) {
    if (used.has(p.id) && p.name)
      people[p.id] = { name: p.name, photo: p.profile_path ?? null };
  }
  return {
    show: {
      themes: (data.keywords?.results ?? []).map((k) => k.name),
      seasons,
      episodes: seasons.reduce((sum, n) => sum + n, 0) || null,
      runtime:
        data.episode_run_time?.[0] || data.last_episode_to_air?.runtime || null,
    },
    credits: { cast: cast.map((p) => p.id), directors, writers },
    people,
  };
}

export function parseMovie(data) {
  const cast = (data.credits?.cast ?? []).slice(0, 12);
  const crew = data.credits?.crew ?? [];
  const directors = unique(
    crew.filter((p) => p.job === 'Director').map((p) => p.id),
  ).slice(0, 6);
  const writers = unique(
    crew.filter((p) => p.department === 'Writing').map((p) => p.id),
  ).slice(0, 6);
  const used = new Set([...cast.map((p) => p.id), ...directors, ...writers]);
  const people = {};
  for (const p of [...cast, ...crew]) {
    if (used.has(p.id) && p.name)
      people[p.id] = { name: p.name, photo: p.profile_path ?? null };
  }
  return {
    show: {
      themes: (data.keywords?.keywords ?? []).map((k) => k.name),
      runtime: data.runtime || null,
    },
    credits: { cast: cast.map((p) => p.id), directors, writers },
    people,
  };
}

// Temas que viram categoria na tela ficam primeiro, para o corte não os perder.
const CATEGORY =
  /horror|zombie|vampire|ghost|roman|histor|period|supernatural|fantasy/i;

async function details(get, show) {
  const movie = show.type === 'movie';
  const data = await get(`/${movie ? 'movie' : 'tv'}/${show.tmdbId}`, {
    language: 'en-US',
    append_to_response: `${movie ? 'credits' : 'aggregate_credits'},keywords,external_ids`,
  });
  const found = movie ? parseMovie(data) : parseDetails(data);
  // Fora dos doramas a lista é grande: menos temas por título para o celular.
  const themes = [...found.show.themes].sort(
    (a, b) => CATEGORY.test(b) - CATEGORY.test(a),
  );
  found.show.themes = themes.slice(0, show.dorama ? 15 : 8);
  found.show.imdbId =
    data.external_ids?.imdb_id || data.imdb_id || show.imdbId || null;
  found.show.country =
    show.country ??
    data.origin_country?.[0] ??
    data.production_countries?.[0]?.iso_3166_1 ??
    null;
  return found;
}

// Completa os títulos (altera os objetos) e devolve o novo elenco: { people, shows }.
export async function addDetails(
  get,
  shows,
  previous = { people: {}, shows: {} },
  now = new Date(),
) {
  const recent = now.getUTCFullYear() - 1;
  const people = { ...previous.people };
  const credits = {};
  for (const show of shows) {
    if (previous.shows?.[show.id]) credits[show.id] = previous.shows[show.id];
  }
  // Título novo, ou recente que ainda pode ganhar episódios e elenco.
  const pending = shows.filter(
    (s) =>
      !credits[s.id] || (s.type !== 'movie' && !s.seasons) || s.year >= recent,
  );
  let failed = 0;
  for (let i = 0; i < pending.length; i += 16) {
    await Promise.all(
      pending.slice(i, i + 16).map(async (show) => {
        try {
          const found = await details(get, show);
          Object.assign(show, found.show);
          credits[show.id] = found.credits;
          Object.assign(people, found.people);
        } catch {
          // Fica o que já havia; tenta de novo na próxima atualização.
          failed++;
        }
      }),
    );
  }
  const used = new Set(
    Object.values(credits).flatMap((c) => [
      ...c.cast,
      ...c.directors,
      ...c.writers,
    ]),
  );
  return {
    people: {
      people: Object.fromEntries(
        Object.entries(people).filter(([id]) => used.has(Number(id))),
      ),
      shows: credits,
    },
    asked: pending.length,
    failed,
  };
}
