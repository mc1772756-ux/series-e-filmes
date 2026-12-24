// Funções puras da estante, usadas pelo app e pelos testes.
export const ORDERS = ['score', 'title', 'date', 'mine'];
const LISTS = ['watched', 'wishlist'];

export function parseShelf(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  const ids = (list) =>
    Array.isArray(list)
      ? [...new Set(list.filter((id) => typeof id === 'string'))]
      : [];
  return {
    view: s.view === 'shelf' ? 'shelf' : 'list',
    // Cada estante guarda a própria ordem. "Quero ver" não tem nota: começa por data.
    order: {
      watched: ORDERS.includes(s.order?.watched) ? s.order.watched : 'score',
      wishlist:
        ORDERS.includes(s.order?.wishlist) && s.order.wishlist !== 'score'
          ? s.order.wishlist
          : 'date',
    },
    mine: Object.fromEntries(LISTS.map((l) => [l, ids(s.mine?.[l])])),
  };
}

const byTitle = (a, b) =>
  String(a.show.title).localeCompare(String(b.show.title), 'pt-BR');
const score = (i) => (typeof i.score === 'number' ? i.score : -1);
const when = (i) => String(i.at ?? '');

// items: [{ id, show, score, at }]. Devolve uma cópia na ordem pedida.
export function sortShelf(items, order, mine = []) {
  const list = [...items];
  if (order === 'title') return list.sort(byTitle);
  if (order === 'date')
    return list.sort((a, b) => when(b).localeCompare(when(a)) || byTitle(a, b));
  if (order === 'mine') {
    const rank = new Map(mine.map((id, i) => [id, i]));
    // Quem ainda não foi arrumado vai para o fim, os mais novos primeiro.
    const at = (i) => rank.get(i.id) ?? mine.length;
    return list.sort(
      (a, b) =>
        at(a) - at(b) || when(b).localeCompare(when(a)) || byTitle(a, b),
    );
  }
  return list.sort((a, b) => score(b) - score(a) || byTitle(a, b));
}

// Tira `id` do lugar e põe antes (ou depois) de `target`.
export function moveId(ids, id, target, after = false) {
  if (id === target || !ids.includes(id) || !ids.includes(target)) return ids;
  const rest = ids.filter((x) => x !== id);
  rest.splice(rest.indexOf(target) + (after ? 1 : 0), 0, id);
  return rest;
}

export function chunk(list, size) {
  const n = Math.max(1, Math.floor(size) || 1);
  return Array.from({ length: Math.ceil(list.length / n) }, (_, i) =>
    list.slice(i * n, (i + 1) * n),
  );
}

// Cor e altura fixas para cada série, calculadas pelo id.
export function spineLook(id) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { hue: h % 360, height: 188 + ((h >>> 9) % 3) * 6 };
}

export const scoreText = (value) =>
  typeof value === 'number' ? String(value).replace('.', ',') : '—';

// Versão leve: sem giro nem animação.
export function isLight({
  memory,
  cores,
  saveData,
  reducedMotion,
  effects,
} = {}) {
  return Boolean(
    saveData ||
    reducedMotion ||
    effects === 'leve' ||
    effects === 'desligado' ||
    (memory && memory <= 2) ||
    (cores && cores <= 2),
  );
}
