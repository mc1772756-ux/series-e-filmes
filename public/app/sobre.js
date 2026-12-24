// Sinopse, elenco e direção, também guardados no aparelho.
import { loadSynopses, loadCredits } from '../dados.js';
import { load, save } from './base.js';
import { allShows } from './catalogo.js';
import { watched, wishlist } from './estado.js';
import { diary } from './partes.js';

// Sinopse, elenco e direção dos títulos pedidos. Os dos títulos salvos também são copiados
// para o aparelho, para continuarem lá se o título sair do catálogo.
export async function aboutOf(shows) {
  const ids = shows.map((s) => s.id);
  const [synopses, credits] = await Promise.all([
    loadSynopses(ids),
    loadCredits(ids),
  ]);
  const names = (ids, max) =>
    (ids ?? [])
      .slice(0, max)
      .map((p) => credits.people[p]?.name)
      .filter(Boolean);
  return Object.fromEntries(
    shows
      .filter((s) => synopses[s.id] || credits.shows[s.id])
      .map((s) => [
        s.id,
        {
          o: synopses[s.id]?.o ?? '',
          cast: names(credits.shows[s.id]?.cast, 8),
          directors: names(credits.shows[s.id]?.directors, 3),
        },
      ]),
  );
}
export async function rememberAbout() {
  const about = load('about', {});
  const ids = new Set([watched, wishlist, diary.get()].flatMap(Object.keys));
  const kept = Object.fromEntries(
    Object.entries(about).filter(([id]) => ids.has(id)),
  );
  const missing = allShows().filter((s) => ids.has(s.id) && !kept[s.id]);
  const next = { ...kept, ...(missing.length ? await aboutOf(missing) : {}) };
  if (JSON.stringify(next) !== JSON.stringify(about)) save('about', next);
}
