// Adaptações registradas no Wikidata (propriedade "baseado em"), ligadas pelo código do TMDB.
export const QUERY = `SELECT ?tmdb ?dir ?otherTmdb ?otherLabel WHERE {
  ?a wdt:P4983 ?tmdb .
  { ?a wdt:P144 ?o . BIND("base" AS ?dir) } UNION { ?o wdt:P144 ?a . BIND("adapt" AS ?dir) }
  ?o wdt:P31/wdt:P279* wd:Q5398426 .
  OPTIONAL { ?o wdt:P4983 ?otherTmdb }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt-br,pt,en". ?o rdfs:label ?otherLabel }
}`;

const REL = { base: 'Baseada em', adapt: 'Deu origem a' };

export function buildLinks(rows, shows) {
  const byTmdb = new Map(
    shows.filter((s) => s.tmdbId).map((s) => [String(s.tmdbId), s]),
  );
  const out = {};
  const add = (show, link) => {
    const list = (out[show.id] ??= []);
    if (
      !list.some(
        (l) =>
          l.rel === link.rel &&
          (link.id ? l.id === link.id : l.title === link.title),
      )
    )
      list.push(link);
  };
  for (const row of rows) {
    const show = byTmdb.get(row.tmdb?.value);
    const rel = REL[row.dir?.value];
    const other = byTmdb.get(row.otherTmdb?.value);
    const title = other?.title ?? row.otherLabel?.value;
    // Sem nome o Wikidata devolve só o código do item (Q123).
    if (
      !show ||
      !rel ||
      !title ||
      /^Q\d+$/.test(title) ||
      other?.id === show.id
    )
      continue;
    add(show, { rel, title, id: other?.id ?? null });
  }
  // Ordem fixa: o Wikidata não garante a dele, e o arquivo mudaria sem mudança de conteúdo.
  const sorted = Object.keys(out)
    .sort()
    .map((id) => [
      id,
      out[id].sort((a, b) =>
        `${a.rel} ${a.title} ${a.id}`.localeCompare(
          `${b.rel} ${b.title} ${b.id}`,
        ),
      ),
    ]);
  return { shows: Object.fromEntries(sorted) };
}
