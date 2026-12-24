// Sessão a dois: a lista vai dentro do link e é cruzada no aparelho de quem abre.
// O link leva só ids, notas e "Quero ver". Nada de texto, diário ou ajustes.
import { keptId } from './lib/salvos.js';

export const PREFIX = 'dupla=';
// Cabe numa mensagem: no pior caso o link fica perto de 8 mil letras.
export const MAX_SENT = 1500;
const MAX_WISH = 500;
// Limites de quem recebe: o link vem de fora e não é confiável.
export const MAX_CHARS = 12000;
const MAX_ENTRIES = 3000;
const MAX_ID = 0xfffffff;
const NO_SCORE = 255;
const VERSION = 1;
const KINDS = ['tmdb-', 'tmdb-m'];

// Título criado à mão não entra: o id não existe no aparelho da outra pessoa.
function parseId(id) {
  const found = /^tmdb-(m?)([1-9]\d{0,8})$/.exec(id);
  if (!found || Number(found[2]) > MAX_ID) return null;
  return { kind: found[1] ? 1 : 0, number: Number(found[2]) };
}

const isScore = (v) => typeof v === 'number' && v >= 0 && v <= 10;
const newest = (field) => (a, b) =>
  String(b[1]?.[field] ?? '').localeCompare(String(a[1]?.[field] ?? ''));

// O que vai no link. Quando não cabe tudo, ficam o "Quero ver" mais recente
// e depois as maiores notas.
export function selectShared(watched = {}, wishlist = {}, withScores = true) {
  const usable = (list) =>
    Object.entries(list).filter(([id, v]) => v && parseId(id));
  const allWish = usable(wishlist).filter(([id]) => !watched[id]);
  const allWatched = usable(watched);
  const wish = allWish.sort(newest('addedAt')).slice(0, MAX_WISH);
  const score = ([, w]) => (withScores && isScore(w.score) ? w.score : null);
  const seen = allWatched
    .sort((a, b) => (score(b) ?? -1) - (score(a) ?? -1) || newest('at')(a, b))
    .slice(0, MAX_SENT - wish.length);
  return {
    watched: seen.map((e) => [e[0], score(e)]),
    wish: wish.map(([id]) => id),
    left: allWish.length + allWatched.length - wish.length - seen.length,
    manual: [...Object.keys(watched), ...Object.keys(wishlist)].filter((id) =>
      id.startsWith('manual-'),
    ).length,
  };
}

function writeNumber(out, n) {
  while (n > 127) {
    out.push((n % 128) + 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
}

// Ids em ordem, guardando só a diferença para o anterior: link bem mais curto.
function writeGroup(out, entries, kind, scored) {
  const chosen = entries
    .map(([id, score]) => ({ ...parseId(id), score }))
    .filter((e) => e.kind === kind)
    .sort((a, b) => a.number - b.number);
  writeNumber(out, chosen.length);
  let last = 0;
  for (const { number, score } of chosen) {
    writeNumber(out, number - last);
    last = number;
    if (scored) out.push(score === null ? NO_SCORE : Math.round(score * 10));
  }
}

export function encode({ watched, wish }) {
  const out = [VERSION];
  for (const kind of [0, 1]) writeGroup(out, watched, kind, true);
  const wished = wish.map((id) => [id, null]);
  for (const kind of [0, 1]) writeGroup(out, wished, kind, false);
  return btoa(String.fromCharCode(...out))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

// Aceita o link inteiro (colado com o recado junto) ou só o que vem depois do #.
export function extract(text) {
  const clean = String(text ?? '').slice(0, MAX_CHARS * 2);
  const found = /(?:#|^\s*)dupla=([\w-]*)/.exec(clean);
  return found ? found[1] : null;
}

// Devolve null para qualquer coisa fora do formato; nunca "conserta" pela metade.
export function decode(code) {
  if (typeof code !== 'string' || !code || code.length > MAX_CHARS) return null;
  if (!/^[\w-]+$/.test(code)) return null;
  let bytes;
  try {
    bytes = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  } catch {
    return null;
  }
  let at = 0;
  let total = 0;
  const bad = new Error('link');
  const byte = () => {
    if (at >= bytes.length) throw bad;
    return bytes.charCodeAt(at++);
  };
  const number = () => {
    let value = 0;
    for (let i = 0, scale = 1; i < 4; i++, scale *= 128) {
      const b = byte();
      value += (b % 128) * scale;
      if (b < 128) return value;
    }
    throw bad;
  };
  const group = (kind, scored, add) => {
    const count = number();
    total += count;
    if (total > MAX_ENTRIES) throw bad;
    let last = 0;
    for (let i = 0; i < count; i++) {
      const step = number();
      last += step;
      if (!step || last > MAX_ID) throw bad;
      let score = null;
      if (scored) {
        const raw = byte();
        if (raw > 100 && raw !== NO_SCORE) throw bad;
        if (raw !== NO_SCORE) score = raw / 10;
      }
      add(KINDS[kind] + last, score);
    }
  };
  const watched = new Map();
  const wish = new Set();
  try {
    if (byte() !== VERSION) return null;
    for (const kind of [0, 1])
      // Um link antigo pode trazer o id de um título repetido.
      group(kind, true, (id, score) =>
        watched.set(keptId(id), score ?? watched.get(keptId(id)) ?? null),
      );
    for (const kind of [0, 1]) group(kind, false, (id) => wish.add(keptId(id)));
    if (at !== bytes.length) return null;
  } catch {
    return null;
  }
  return { watched, wish };
}

// Nota a partir da qual vale indicar para a outra pessoa.
const LIKED = 7;
// Novidades não têm fim: bastam as melhores.
const NEW = 30;

// byId: títulos do catálogo deste aparelho. mine: listas daqui, sem alterar nada.
// ranked(watched, wishlist) devolve os ids sugeridos para um gosto, em ordem.
export function cross(byId, mine, theirs, ranked) {
  const { watched = {}, wishlist = {}, diary = {}, dismissed = {} } = mine;
  const known = (id) => byId.has(id);
  const used = new Set();
  const pick = (ids, max = Infinity) => {
    const out = ids.filter((id) => known(id) && !used.has(id)).slice(0, max);
    for (const id of out) used.add(id);
    return out;
  };
  const mineSeen = (id) => Boolean(watched[id]);
  const theySeen = (id) => theirs.watched.has(id);
  const mineScore = (id) => watched[id]?.score ?? -1;
  const theirScore = (id) => theirs.watched.get(id) ?? -1;
  const hidden = (id) => Object.hasOwn(dismissed, id);
  // A ordem dentro de cada parte é a do meu gosto, não a dos ids.
  const mineRanked = ranked(watched, wishlist, diary);
  const place = new Map(mineRanked.map((id, i) => [id, i]));
  const taste = (a, b) =>
    (place.get(a) ?? mineRanked.length) - (place.get(b) ?? mineRanked.length);
  const theirWish = [...theirs.wish].filter((id) => !theySeen(id)).sort(taste);
  const myWish = Object.keys(wishlist)
    .filter((id) => !mineSeen(id))
    .sort(taste);
  const both = pick(theirWish.filter((id) => wishlist[id] && !mineSeen(id)));
  const theyWant = pick(theirWish.filter((id) => !mineSeen(id) && !hidden(id)));
  const iWant = pick(myWish.filter((id) => !theySeen(id)));
  const theyLiked = pick(
    [...theirs.watched.keys()]
      .filter(
        (id) =>
          !mineSeen(id) && !hidden(id) && !diary[id] && theirScore(id) >= LIKED,
      )
      .sort((a, b) => theirScore(b) - theirScore(a) || taste(a, b)),
  ).map((id) => ({ id, score: theirScore(id) }));
  const iLiked = pick(
    Object.keys(watched)
      .filter((id) => !theySeen(id) && mineScore(id) >= LIKED)
      .sort((a, b) => mineScore(b) - mineScore(a)),
  ).map((id) => ({ id, score: mineScore(id) }));

  // Novidade para os dois: o que aparece bem colocado nos dois gostos.
  const theirSaved = (list) =>
    Object.fromEntries(
      list
        .filter(([id]) => known(id))
        .map(([id, score]) => [id, { score, show: byId.get(id) }]),
    );
  const forThem = new Map(
    ranked(
      theirSaved([...theirs.watched]),
      theirSaved(theirWish.map((id) => [id, null])),
      {},
    ).map((id, i) => [id, i]),
  );
  const fresh = pick(
    mineRanked
      .map((id, i) => ({ id, rank: i + forThem.get(id) }))
      .filter(
        ({ id, rank }) =>
          !Number.isNaN(rank) &&
          !mineSeen(id) &&
          !theySeen(id) &&
          !theirs.wish.has(id) &&
          !wishlist[id] &&
          !diary[id] &&
          !hidden(id),
      )
      .sort((a, b) => a.rank - b.rank)
      .map(({ id }) => id),
    NEW,
  );
  const unknown = [...theirs.watched.keys(), ...theirs.wish].filter(
    (id) => !known(id),
  ).length;
  return { both, theyWant, iWant, theyLiked, iLiked, fresh, unknown };
}
