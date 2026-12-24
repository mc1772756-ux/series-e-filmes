// Funções puras do mapa: quem se liga a quem.
// people: conteúdo de data/people.json. links: conteúdo de data/links.json.

export const ROLES = {
  cast: 'Elenco',
  directors: 'Direção',
  writers: 'Roteiro',
};

// Para cada pessoa, as séries do app em que ela aparece e em quais funções.
// Com `only`, olha só essas pessoas: indexar o catálogo inteiro trava o celular.
export function indexPeople(data, showIds, only = null) {
  const index = new Map();
  for (const [showId, credits] of Object.entries(data?.shows ?? {})) {
    if (!showIds.has(showId)) continue;
    for (const role of Object.keys(ROLES)) {
      for (const personId of credits[role] ?? []) {
        const key = String(personId);
        if (only && !only.has(key)) continue;
        if (!data.people?.[key]) continue;
        if (!index.has(key)) index.set(key, new Map());
        const shows = index.get(key);
        if (!shows.has(showId)) shows.set(showId, []);
        if (!shows.get(showId).includes(role)) shows.get(showId).push(role);
      }
    }
  }
  return index;
}

// Volta a volta entre as listas, para a primeira tela ter um pouco de cada.
function interleave(...lists) {
  const out = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const list of lists) if (i < list.length) out.push(list[i]);
  }
  return out;
}

export function showNeighbors(showId, data, index, links) {
  const credits = data?.shows?.[showId] ?? {};
  const roles = new Map();
  const ordered = (role) =>
    (credits[role] ?? []).map(String).filter((id) => index.has(id));
  for (const role of Object.keys(ROLES)) {
    for (const id of ordered(role)) {
      if (!roles.has(id)) roles.set(id, []);
      roles.get(id).push(role);
    }
  }
  const people = [
    ...new Set(
      interleave(ordered('cast'), ordered('directors'), ordered('writers')),
    ),
  ].map((id) => ({
    type: 'person',
    id,
    roles: roles.get(id),
    count: index.get(id).size,
  }));
  const related = (links?.shows?.[showId] ?? []).map((l) => ({
    type: 'link',
    id: l.id ?? null,
    title: l.title,
    rel: l.rel,
  }));
  return [...related, ...people];
}

// Séries de uma pessoa: primeiro as assistidas, depois "Quero ver", depois as mais novas.
export function personNeighbors(
  personId,
  index,
  byId,
  watched = {},
  wishlist = {},
) {
  const rank = (id) => (watched[id] ? 0 : wishlist[id] ? 1 : 2);
  return [...(index.get(String(personId)) ?? [])]
    .filter(([id]) => byId.has(id))
    .map(([id, roles]) => ({ type: 'show', id, roles }))
    .sort(
      (a, b) =>
        rank(a.id) - rank(b.id) ||
        (byId.get(b.id).year || 0) - (byId.get(a.id).year || 0) ||
        byId.get(a.id).title.localeCompare(byId.get(b.id).title, 'pt-BR'),
    );
}

// Posições em volta do centro, em % da área do mapa; a primeira fica no alto.
export function ringPositions(count) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    return { x: 50 + 37 * Math.cos(angle), y: 50 + 39 * Math.sin(angle) };
  });
}
