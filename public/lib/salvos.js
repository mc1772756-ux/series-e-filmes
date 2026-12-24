// Conferir o que foi salvo, o backup e as correções.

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

// Capa de uma lista com tema: desenho e cor, ou a capa de um título dela.
export const THEME_EMOJIS = [
  '📋',
  '😭',
  '🎄',
  '😂',
  '❤️',
  '😱',
  '🍿',
  '🌙',
  '☀️',
  '✨',
];
export const THEME_COLORS = [
  '#b4436c',
  '#3f6fb5',
  '#2f8f6b',
  '#c9752b',
  '#7a55b8',
  '#a83a3a',
];

// Listas com tema: { "<id>": { name, emoji, color, cover, createdAt, items } }.
// items tem o formato de "Quero ver": { "<id do título>": { show, addedAt } }.
export function cleanLists(saved) {
  if (!isObject(saved)) return {};
  return Object.fromEntries(
    Object.entries(saved)
      .filter(([, list]) => isObject(list))
      .map(([id, list]) => {
        const items = cleanSaved('wishlist', list.items ?? {});
        const name = isText(list.name) ? list.name.trim().slice(0, 40) : '';
        return [
          id,
          {
            name: name || 'Sem nome',
            emoji: THEME_EMOJIS.includes(list.emoji)
              ? list.emoji
              : THEME_EMOJIS[0],
            color: THEME_COLORS.includes(list.color)
              ? list.color
              : THEME_COLORS[0],
            cover: Object.hasOwn(items, list.cover) ? list.cover : null,
            createdAt:
              typeof list.createdAt === 'string' ? list.createdAt : null,
            items,
          },
        ];
      }),
  );
}

// Listas guardadas no aparelho com algo estragado não podem derrubar o app:
// o que não dá para mostrar sai, e o que falta é completado.
export function cleanSaved(key, value) {
  if (key === 'lists') return cleanLists(value);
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

const orNull = (type) => (v) => v === null || typeof v === type;

// Quantidade de episódios de cada temporada. A soma tem limite: um número absurdo
// num arquivo alterado faria a tela desenhar milhões de botões.
const isSeasons = (v) =>
  Array.isArray(v) &&
  v.length <= 500 &&
  v.every((n) => Number.isInteger(n) && n >= 0) &&
  v.reduce((a, b) => a + b, 0) <= 50000;

const FIELDS = {
  title: isText,
  seasons: isSeasons,
  dorama: (v) => typeof v === 'boolean',
};
for (const field of [
  'genres',
  'platforms',
  'unconfirmed',
  'themes',
  'cast',
  'writers',
  'directors',
])
  FIELDS[field] = isList;
for (const field of [
  'type',
  'originalTitle',
  'englishTitle',
  'country',
  'poster',
  'imdbId',
  'firstSeen',
  'ratingsAt',
])
  FIELDS[field] = orNull('string');
for (const field of ['year', 'runtime', 'episodes', 'popularity'])
  FIELDS[field] = orNull('number');

// Um campo de tipo errado sai: usado como veio, ele travaria a tela a cada abertura.
function cleanShow(show) {
  const out = { ...(isObject(show) ? show : {}) };
  for (const [field, valid] of Object.entries(FIELDS))
    if (field in out && !valid(out[field])) delete out[field];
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
  // Nem as listas com tema.
  const lists = data.lists ?? {};
  const listsOk =
    isObject(lists) &&
    Object.values(lists).every(
      (l) =>
        isObject(l) &&
        isText(l.name) &&
        isObject(l.items) &&
        Object.values(l.items).every(
          (i) => isObject(i) && isShow(i.show) && isText(i.show.title),
        ),
    );
  if (!watchedOk || !customOk || !wishlistOk || !listsOk) throw invalid;
  return {
    watched: cleanSaved('watched', data.watched),
    custom: cleanSaved('custom', data.custom),
    wishlist: cleanSaved('wishlist', wishlist),
    dismissed: cleanDismissed(data.dismissed),
    lists: cleanLists(lists),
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
