// Funções puras do diário de episódios, usadas pelo app e pelos testes.
// Formato salvo (também lido pela retrospectiva e pelo planejador de maratona):
// { "<id>": { show, updatedAt, episodes: { "1x3": { at: ISO|null, min: número|null } } } }
// at null = já tinha visto antes; min null = duração desconhecida.

export const epKey = (season, episode) => `${season}x${episode}`;
const parseKey = (key) => key.split('x').map(Number);
const after = (a, b) => a[0] - b[0] || a[1] - b[1];

// Data de hoje no fuso do aparelho, no mesmo formato das datas do TMDB.
export function localDay(now = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export const addDays = (day, days) =>
  new Date(Date.parse(day + 'T00:00:00Z') + days * 86400000)
    .toISOString()
    .slice(0, 10);

// Onde a pessoa parou: o episódio marcado mais adiante, ou null.
export function position(entry) {
  const keys = Object.keys(entry?.episodes ?? {})
    .map(parseKey)
    .sort(after);
  const last = keys.at(-1);
  return last ? { season: last[0], episode: last[1] } : null;
}

// Último episódio já lançado. O arquivo pode estar atrasado, então conta também as datas que já chegaram.
export function lastAired(info, today) {
  const aired = [
    info?.last,
    ...(info?.upcoming ?? []).filter((e) => e.date <= today),
  ].filter(Boolean);
  return (
    aired
      .sort((a, b) => after([a.season, a.episode], [b.season, b.episode]))
      .at(-1) ?? null
  );
}

export function airedKeys(info, today) {
  const last = lastAired(info, today);
  const keys = [];
  if (!last) return keys;
  for (let s = 1; s <= last.season; s++) {
    const count =
      s === last.season ? last.episode : (info.seasons?.[s - 1] ?? 0);
    for (let e = 1; e <= count; e++) keys.push(epKey(s, e));
  }
  return keys;
}

// Lançados que ainda faltam ver, na ordem.
export function pendingKeys(entry, info, today) {
  return airedKeys(info, today).filter((k) => !entry?.episodes?.[k]);
}

// Há episódio não visto lançado nos últimos dias.
export function hasNewEpisode(entry, info, today, days = 14) {
  const last = lastAired(info, today);
  if (!last?.date || last.date < addDays(today, -days)) return false;
  return !entry?.episodes?.[epKey(last.season, last.episode)];
}

// Episódios novos das séries acompanhadas que ainda não foram avisados.
// seen guarda o último avisado de cada série ({ "<id>": "1x3" }), para avisar uma vez só.
export function toAnnounce(diary, data, seen, today) {
  return Object.entries(diary).flatMap(([id, entry]) => {
    if (!hasNewEpisode(entry, data[id], today)) return [];
    const { season, episode, date } = lastAired(data[id], today);
    // Data que ainda não chegou no fuso do aparelho avisa no dia certo.
    if (date > today) return [];
    const told = seen?.[id];
    // Data que volta atrás no TMDB não repete aviso de episódio anterior.
    if (
      typeof told === 'string' &&
      after([season, episode], parseKey(told)) <= 0
    )
      return [];
    return [{ id, season, episode, date }];
  });
}

// "Parei neste": marca tudo até ele e desmarca o que vier depois.
// Sem a quantidade de episódios das temporadas anteriores, elas ficam como estão.
export function markUpTo(entry, info, season, episode, stamp) {
  const target = [season, episode];
  const episodes = Object.fromEntries(
    Object.entries(entry.episodes ?? {}).filter(
      ([key]) => after(parseKey(key), target) <= 0,
    ),
  );
  const removed =
    Object.keys(entry.episodes ?? {}).length - Object.keys(episodes).length;
  let added = 0;
  for (let s = 1; s <= season; s++) {
    const count = s === season ? episode : (info?.seasons?.[s - 1] ?? 0);
    for (let e = 1; e <= count; e++) {
      const key = epKey(s, e);
      if (episodes[key]) continue;
      episodes[key] = { at: stamp.at, min: stamp.min };
      added++;
    }
  }
  return { entry: { ...entry, episodes }, added, removed };
}

export function unmark(entry, season, episode) {
  const episodes = { ...entry.episodes };
  delete episodes[epKey(season, episode)];
  return { ...entry, episodes };
}

// Próximos lançamentos das séries acompanhadas, por data.
export function releases(diary, data, shows, today) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  return Object.entries(diary)
    .flatMap(([id, entry]) =>
      (data[id]?.upcoming ?? [])
        .filter((e) => e.date >= today)
        .map((e) => ({
          id,
          title: (byId.get(id) ?? entry.show).title,
          season: e.season,
          episode: e.episode,
          date: e.date,
        })),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.title.localeCompare(b.title, 'pt-BR') ||
        a.season - b.season ||
        a.episode - b.episode,
    );
}

const eventName = (r) => `${r.title}: T${r.season} E${r.episode}`;
const compact = (day) => day.replaceAll('-', '');
const EVENT_NOTE =
  'Data do TMDB. A chegada ao streaming no Brasil pode ser diferente.';

// Abre o evento preenchido no Google Agenda (o Android não costuma abrir arquivos .ics).
export function googleCalendarLink(release) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: eventName(release),
    dates: `${compact(release.date)}/${compact(addDays(release.date, 1))}`,
    details: EVENT_NOTE,
  });
  return 'https://calendar.google.com/calendar/render?' + params;
}

const escapeIcs = (text) =>
  String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

// Linhas de calendário têm limite de 75 bytes; o resto continua na linha seguinte.
function fold(line) {
  const bytes = new TextEncoder();
  let out = '';
  let size = 0;
  for (const char of line) {
    const length = bytes.encode(char).length;
    if (size + length > 75) {
      out += '\r\n ';
      size = 1;
    }
    out += char;
    size += length;
  }
  return out;
}

export function toIcs(list, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const events = list.flatMap((r) => [
    'BEGIN:VEVENT',
    // O mesmo código por episódio faz o calendário atualizar em vez de duplicar.
    `UID:${r.id}-${r.season}x${r.episode}@meus-doramas`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(r.date)}`,
    `DTEND;VALUE=DATE:${compact(addDays(r.date, 1))}`,
    `SUMMARY:${escapeIcs(eventName(r))}`,
    `DESCRIPTION:${escapeIcs(EVENT_NOTE)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(eventName(r))}`,
    'TRIGGER:PT9H',
    'END:VALARM',
    'END:VEVENT',
  ]);
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Meus Doramas//PT-BR',
      ...events,
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  );
}

const isObject = (v) =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function isDiary(diary) {
  return (
    isObject(diary) &&
    Object.values(diary).every(
      (d) =>
        isObject(d) &&
        isObject(d.show) &&
        typeof d.show.title === 'string' &&
        d.show.title.trim() !== '' &&
        isObject(d.episodes) &&
        Object.entries(d.episodes).every(
          ([key, e]) =>
            /^[1-9]\d{0,2}x[1-9]\d{0,3}$/.test(key) &&
            isObject(e) &&
            (e.at === null || typeof e.at === 'string') &&
            (e.min === null || typeof e.min === 'number'),
        ),
    )
  );
}

// Importar um backup nunca apaga episódios já marcados neste aparelho.
export function mergeDiary(mine, theirs) {
  const result = { ...mine };
  for (const [id, entry] of Object.entries(theirs)) {
    result[id] = result[id]
      ? {
          ...entry,
          ...result[id],
          episodes: { ...entry.episodes, ...result[id].episodes },
        }
      : entry;
  }
  return result;
}
