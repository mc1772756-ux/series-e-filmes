// "Se você gostou, veja também": indicações com motivo, só para doramas.
import { readDataJson } from '../dados.js';
import { isDorama } from '../lib.js';
import { el } from './base.js';
import { poster } from './cartao.js';
import { allShows } from './catalogo.js';
import { dismissed, watched, wishlist } from './estado.js';

const PARTS = 16;

// Indicações do título, sem o que saiu do catálogo nem o que a pessoa dispensou.
async function similarTo(show) {
  const number = Number(/^tmdb-(\d+)$/.exec(show.id)?.[1]);
  if (!number || !isDorama(show)) return [];
  const part = await readDataJson(`parecidos/${number % PARTS}.json`);
  const list = part?.[number];
  if (!Array.isArray(list)) return [];
  const byId = new Map(allShows().map((s) => [s.id, s]));
  return list
    .map(([other, reason]) => ({ show: byId.get(`tmdb-${other}`), reason }))
    .filter((r) => r.show && !Object.hasOwn(dismissed, r.show.id));
}
const mark = (id) =>
  (watched[id] && '✓ Assistido') || (wishlist[id] && '★ Quero ver');

export async function fillSimilar(box, show, open) {
  const found = await similarTo(show);
  if (!found.length) return;
  box.replaceChildren(
    el('h3', { textContent: 'Se você gostou, veja também' }),
    el(
      'ul',
      {},
      ...found.map(({ show: other, reason }) =>
        el(
          'li',
          {},
          el(
            'button',
            { type: 'button', onclick: () => open(other) },
            poster(other),
            el(
              'div',
              {},
              el('strong', { textContent: other.title }),
              el('small', {
                textContent: [other.year, mark(other.id)]
                  .filter(Boolean)
                  .join(' · '),
              }),
              el('small', { className: 'why', textContent: reason }),
            ),
          ),
        ),
      ),
    ),
  );
}
