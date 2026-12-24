// Planejador de maratona: funções puras, usadas pela tela e pelos testes.
import { byStreaming, isMovie } from './lib.js';

export const DEFAULT_RUNTIME = 60; // minutos, quando a duração é desconhecida
export const MOVIE_RUNTIME = 120;

export function parseMarathon(saved) {
  const p = saved && typeof saved === 'object' ? saved : {};
  return {
    // Minutos livres de domingo (0) a sábado (6), como em Date.getDay().
    minutes: Array.from({ length: 7 }, (_, day) => {
      const n = Number(p.minutes?.[day]);
      return Number.isFinite(n) && n > 0 ? Math.min(n, 1440) : 0;
    }),
    off: Array.isArray(p.off)
      ? p.off.filter((id) => typeof id === 'string')
      : [],
  };
}

// AAAA-MM-DD no horário do aparelho (toISOString usaria o de Londres).
export function localDate(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function remaining(info, seen) {
  const list = [];
  (info?.seasons ?? []).forEach((count, index) => {
    for (let episode = 1; episode <= count; episode++) {
      const season = index + 1;
      if (seen[`${season}x${episode}`]) continue;
      // Com data de estreia futura, só entra na agenda a partir desse dia.
      // Depois do último lançado e sem data marcada, ainda não entra.
      // Sem registro do último lançado, vale a primeira estreia marcada.
      const limit = info.last ?? info.upcoming?.[0];
      const unaired =
        limit &&
        (season > limit.season ||
          (season === limit.season && episode > limit.episode));
      const date =
        info.upcoming?.find((u) => u.season === season && u.episode === episode)
          ?.date ?? (unaired ? '9999-99-99' : null);
      list.push({ season, episode, date });
    }
  });
  return list;
}

// Fila: primeiro o que está sendo visto (mais recente antes), depois o "Quero ver".
export function buildQueue({
  shows = [],
  wishlist = {},
  watched = {},
  diary = {},
  episodes = {},
  streamings = [],
}) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  const started = Object.entries(diary)
    .filter(([, d]) => Object.keys(d?.episodes ?? {}).length)
    .sort((a, b) =>
      String(b[1].updatedAt ?? '').localeCompare(String(a[1].updatedAt ?? '')),
    );
  const wanted = Object.entries(wishlist).sort((a, b) =>
    String(a[1].addedAt ?? '').localeCompare(String(b[1].addedAt ?? '')),
  );
  const entries = new Map();
  for (const [id, d] of started)
    entries.set(id, { copy: d.show, watching: true });
  for (const [id, w] of wanted)
    if (!entries.has(id)) entries.set(id, { copy: w.show, watching: false });

  const queue = [];
  for (const [id, { copy, watching }] of entries) {
    // Marcada como assistida, não volta à agenda, mesmo com episódios sem marcar no diário.
    if (watched[id]) continue;
    const show = { ...(byId.get(id) ?? copy ?? {}), id };
    if (!byStreaming([show], streamings).length) continue;
    if (isMovie(show)) {
      const runtime = Math.round(show.runtime > 0 ? show.runtime : 0);
      queue.push({
        id,
        title: show.title ?? id,
        movie: true,
        watching,
        known: true,
        left: [{ date: null }],
        minutes: runtime || MOVIE_RUNTIME,
        estimated: !runtime,
      });
      continue;
    }
    // Temporadas e duração vêm do catálogo; episodes.json só traz as datas.
    const info = {
      ...episodes[id],
      seasons: show.seasons ?? episodes[id]?.seasons,
    };
    const left = remaining(info, diary[id]?.episodes ?? {});
    const known = Boolean(info.seasons?.some((n) => n > 0));
    if (known && !left.length) continue; // já viu tudo
    const runtime = Math.round(
      [show.runtime, info.runtime].find((n) => n > 0) ?? 0,
    );
    queue.push({
      id,
      title: show.title ?? id,
      watching,
      known,
      left,
      minutes: runtime || DEFAULT_RUNTIME,
      estimated: !runtime,
    });
  }
  return queue;
}

// Monta os próximos 7 dias, só com episódios e filmes inteiros, terminando uma série antes da próxima.
// Filme que não cabe no dia espera um dia maior sem travar a fila.
export function planWeek(queue, minutes, today = new Date()) {
  const longest = Math.max(0, ...minutes);
  const usable = queue.filter((s) => s.known && s.minutes <= longest);
  const next = new Map(usable.map((s) => [s.id, 0]));
  const days = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + i,
      12,
    );
    const date = localDate(day);
    let free = minutes[day.getDay()] ?? 0;
    const items = [];
    for (const show of usable) {
      let index = next.get(show.id);
      while (index < show.left.length && show.minutes <= free) {
        const ep = show.left[index];
        if (ep.date && ep.date > date) break;
        items.push({
          id: show.id,
          title: show.title,
          ...(show.movie
            ? { movie: true }
            : { season: ep.season, episode: ep.episode }),
          minutes: show.minutes,
          estimated: show.estimated,
        });
        free -= show.minutes;
        index++;
      }
      next.set(show.id, index);
      const pending = show.left[index];
      // Episódio que não coube hoje: não pula para outra série mais curta.
      if (pending && !show.movie && !(pending.date && pending.date > date))
        break;
    }
    days.push({ date, weekday: day.getDay(), items });
  }
  return {
    days,
    tooLong: queue.filter((s) => s.known && longest > 0 && s.minutes > longest),
    noData: queue.filter((s) => !s.known),
  };
}
