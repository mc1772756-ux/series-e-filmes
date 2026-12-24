// Etiquetas de clima e tema. Formato dos dados em docs/formato-catalogo.md.

export const KINDS = { clima: 'Clima', romance: 'Romance', tema: 'Tema' };

// Linhas de nomes.json: [letra, código, nome, tipo, quantos títulos].
export function readNames(rows) {
  const names = new Map();
  if (!Array.isArray(rows)) return names;
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [letter, id, name, kind] = row;
    if (letter && id && name && Object.hasOwn(KINDS, kind))
      names.set(letter, { id, name, kind });
  }
  return names;
}

// O número do TMDB se repete entre série e filme: só o id diz de qual lista é.
export function lettersOf(show, lists) {
  const [, movie, number] = /^tmdb-(m?)(\d+)$/.exec(show?.id) ?? [];
  if (!number) return '';
  const found = movie
    ? lists.filmes?.[number]
    : (lists.catalog?.[number] ?? lists.series?.[number]);
  return typeof found === 'string' ? found : '';
}

export const tagsOf = (show, lists, names) =>
  [...lettersOf(show, lists)].map((l) => names.get(l)).filter(Boolean);

// Teste para filterShows: o título precisa ter todas as etiquetas escolhidas.
export function hasTags(ids, lists, names) {
  const letters = ids.map(
    (id) => [...names].find(([, tag]) => tag.id === id)?.[0],
  );
  return (show) => {
    const own = lettersOf(show, lists);
    return letters.every((l) => l && own.includes(l));
  };
}

// Etiquetas que existem nestes títulos, por tipo e em ordem alfabética.
export function tagGroups(shows, lists, names) {
  const used = new Set();
  for (const show of shows)
    for (const letter of lettersOf(show, lists)) used.add(letter);
  const tags = [...names].filter(([l]) => used.has(l)).map(([, tag]) => tag);
  return Object.entries(KINDS)
    .map(([kind, label]) => ({
      label,
      tags: tags
        .filter((tag) => tag.kind === kind)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    }))
    .filter((group) => group.tags.length);
}
