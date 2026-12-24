// O que a pessoa faz com um título: assistido, quero ver, dispensar.
import { filterShows, byMode } from '../lib.js';
import { save, $ } from './base.js';
import { suggestions, allShows, catalogList } from './catalogo.js';
import {
  trocarDismissed,
  dismissed,
  watched,
  wishlist,
  prefs,
} from './estado.js';
import { diary } from './partes.js';
import { keep, listPosters } from './sincronizar.js';
import { rememberAbout } from './sobre.js';
import { play } from './sons.js';
import { render } from './tela.js';

export function dismiss(show) {
  trocarDismissed({
    ...dismissed,
    [show.id]: { title: show.title || show.id, at: new Date().toISOString() },
  });
  if (save('dismissed', dismissed)) play('remove');
  render();
}
// Marca como assistido (nota pode ser null). Usada pela tela do título e pelos cartões.
export function setWatched(show, score) {
  // A data é a da primeira marcação; mudar a nota depois não muda o ano.
  const at = watched[show.id] ? {} : { at: new Date().toISOString() };
  watched[show.id] = { ...watched[show.id], ...at, score, show };
  const saved = save('watched', watched);
  // Depois de assistida, sai da lista "Quero ver".
  if (saved && wishlist[show.id]) {
    delete wishlist[show.id];
    save('wishlist', wishlist);
  }
  keep([show.poster]);
  rememberAbout();
  return saved;
}
export function toggleWish(show) {
  if (wishlist[show.id]) delete wishlist[show.id];
  else wishlist[show.id] = { show, addedAt: new Date().toISOString() };
  const saved = save('wishlist', wishlist);
  keep([show.poster]);
  rememberAbout();
  return saved;
}
// Os cartões guardam como o título estava, para o "Desfazer".
const before = new Map();
export function cardAction(way, show, score) {
  const lists = { watched, wishlist, dismissed };
  before.set(
    show.id,
    Object.fromEntries(
      Object.entries(lists).map(([name, list]) => [name, list[show.id]]),
    ),
  );
  let saved = true;
  if (way === 'right') saved = wishlist[show.id] ? true : toggleWish(show);
  else if (way === 'up') saved = setWatched(show, score);
  else {
    trocarDismissed({
      ...dismissed,
      [show.id]: { title: show.title || show.id, at: new Date().toISOString() },
    });
    saved = save('dismissed', dismissed);
  }
  if (saved) play(way === 'left' ? 'remove' : 'save');
  return saved;
}
export function cardUndo(show) {
  const was = before.get(show.id);
  for (const [name, list] of Object.entries({ watched, wishlist, dismissed })) {
    if (was?.[name]) list[show.id] = was[name];
    else delete list[show.id];
    save(name, list);
  }
  keep(listPosters());
  rememberAbout();
  play('remove');
}
// Ainda sem decisão: entra no monte.
export const pending = (s) =>
  !watched[s.id] &&
  !wishlist[s.id] &&
  !Object.hasOwn(dismissed, s.id) &&
  !diary.get()[s.id];
// O monte dos cartões: as sugestões; sem gosto conhecido ainda, os populares.
export function cardList() {
  const filters = Object.fromEntries(
    ['query', 'type', 'platform', 'genre', 'country', 'year'].map((k) => [
      k,
      $('#' + k).value,
    ]),
  );
  const rank = new Map(suggestions().map((r, i) => [r.show.id, i]));
  let shows = filterShows(
    byMode(allShows(), prefs.doramaOnly).filter(
      (s) => rank.has(s.id) && pending(s),
    ),
    filters,
  ).sort((a, b) => rank.get(a.id) - rank.get(b.id));
  const title = shows.length ? 'Para você' : 'Populares para começar';
  if (!shows.length)
    shows = filterShows(catalogList('popular'), filters).filter(pending);
  return { title, shows: shows.slice(0, 30) };
}
