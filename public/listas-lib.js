// Listas com tema: mudanças puras. Cada função devolve um objeto novo.

export const newId = () =>
  'lista-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function createList(lists, { name, emoji, color }, id = newId()) {
  const clean = String(name ?? '')
    .trim()
    .slice(0, 40);
  if (!clean) return lists;
  return {
    ...lists,
    [id]: {
      name: clean,
      emoji,
      color,
      cover: null,
      createdAt: new Date().toISOString(),
      items: {},
    },
  };
}

export function editList(lists, id, change) {
  if (!lists[id]) return lists;
  const next = { ...lists[id], ...change };
  next.name = next.name.trim().slice(0, 40) || lists[id].name;
  return { ...lists, [id]: next };
}

export function removeList(lists, id) {
  const { [id]: _, ...rest } = lists;
  return rest;
}

export function setItem(lists, id, show, on) {
  const list = lists[id];
  if (!list) return lists;
  const items = { ...list.items };
  if (on)
    items[show.id] = items[show.id] ?? {
      show,
      addedAt: new Date().toISOString(),
    };
  else delete items[show.id];
  const cover = items[list.cover] ? list.cover : null;
  return { ...lists, [id]: { ...list, items, cover } };
}

// Importar um backup nunca tira títulos de uma lista deste aparelho.
export function mergeLists(mine, theirs) {
  const result = { ...mine };
  for (const [id, list] of Object.entries(theirs)) {
    result[id] = result[id]
      ? { ...result[id], items: { ...list.items, ...result[id].items } }
      : list;
  }
  return result;
}
