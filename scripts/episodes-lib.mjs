// Datas dos episódios, vindas do TMDB. Temporadas e duração já vêm no catálogo.
const BATCH = 20;

const brief = (e) =>
  e && e.season_number >= 1 && e.air_date
    ? { season: e.season_number, episode: e.episode_number, date: e.air_date }
    : null;

async function showEpisodes(get, show, today) {
  const data = await get(`/tv/${show.tmdbId}`);
  // brief() deixa de fora a temporada 0, que são os especiais.
  const info = { last: brief(data.last_episode_to_air), upcoming: [] };
  const next = brief(data.next_episode_to_air);
  if (next) {
    const season = await get(`/tv/${show.tmdbId}/season/${next.season}`);
    info.upcoming = (season.episodes ?? [])
      .map(brief)
      .filter((e) => e && e.date >= today);
  }
  return info.last || info.upcoming.length ? info : null;
}

export async function buildEpisodes(
  get,
  shows,
  previous = { shows: {} },
  now = new Date(),
) {
  // Um dia de folga: perto da meia-noite o Brasil ainda está no dia anterior.
  const today = new Date(now - 86400000).toISOString().slice(0, 10);
  const result = {};
  let failures = 0;
  for (let i = 0; i < shows.length; i += BATCH) {
    await Promise.all(
      shows.slice(i, i + BATCH).map(async (show) => {
        let info;
        try {
          info = await showEpisodes(get, show, today);
        } catch {
          // Uma série com erro mantém o que já se sabia dela.
          failures++;
          info = previous.shows[show.id];
        }
        if (info) result[show.id] = info;
      }),
    );
  }
  if (failures > shows.length / 2)
    throw new Error(
      `Episódios suspeitos: ${failures} de ${shows.length} séries falharam. Nada foi alterado.`,
    );
  const ordered = Object.fromEntries(
    shows.filter((s) => result[s.id]).map((s) => [s.id, result[s.id]]),
  );
  return { updatedAt: now.toISOString(), shows: ordered };
}
