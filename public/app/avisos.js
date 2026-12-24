// Aviso de episódio novo, mostrado ao abrir o app.
import { epKey, localDay, toAnnounce } from '../diary-lib.js';
import { $, load, el, save } from './base.js';
import { allShows } from './catalogo.js';
import { prefs, tab } from './estado.js';
import { openDetail } from './ficha.js';
import { diary } from './partes.js';

const SHOWN = 5;
// O que está no quadro nesta abertura. O que já foi avisado fica guardado no aparelho.
const open = new Map();

export function announce() {
  if (!prefs.notices) return;
  const seen = load('avisados', {});
  const fresh = toAnnounce(diary.get(), diary.dates(), seen, localDay());
  if (!fresh.length) return;
  for (const item of fresh) open.set(item.id, item);
  paintNotices();
  // O quadro aparece sozinho; isto faz o leitor de tela avisar.
  $('#news-status').textContent =
    fresh.length === 1
      ? '1 episódio novo no quadro no alto da tela'
      : `${fresh.length} episódios novos no quadro no alto da tela`;
}

// Só conta como avisado o que chegou a aparecer na tela.
function remember() {
  const seen = load('avisados', {});
  let changed = false;
  for (const [id, item] of open) {
    const key = epKey(item.season, item.episode);
    if (seen[id] === key) continue;
    seen[id] = key;
    changed = true;
  }
  if (changed) save('avisados', seen);
}

export function paintNotices() {
  const box = $('#news');
  const entries = diary.get();
  // Saiu do quadro o que já foi marcado como visto ou deixou de ser acompanhado.
  for (const [id, item] of open) {
    const key = epKey(item.season, item.episode);
    if (!entries[id] || entries[id].episodes[key]) open.delete(id);
  }
  box.hidden = !prefs.notices || tab === 'settings' || !open.size;
  if (box.hidden) {
    box.replaceChildren();
    return;
  }
  remember();
  const byId = new Map(allShows().map((s) => [s.id, s]));
  const items = [...open.values()]
    .map((item) => ({
      ...item,
      show: byId.get(item.id) ?? { ...entries[item.id].show, id: item.id },
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.show.title.localeCompare(b.show.title, 'pt-BR'),
    );
  const rest = items.length - SHOWN;
  const close = el('button', { type: 'button', textContent: 'Ok, entendi' });
  close.onclick = () => {
    open.clear();
    paintNotices();
  };
  const more = el('button', {
    type: 'button',
    className: 'news-more',
    textContent: `E mais ${rest} no Diário`,
  });
  more.onclick = () => $('nav button[data-tab=diary]').click();
  const parts = [
    el(
      'div',
      { className: 'news-head' },
      el('h2', {
        textContent: items.length === 1 ? 'Episódio novo' : 'Episódios novos',
      }),
      close,
    ),
    el(
      'ul',
      {},
      ...items.slice(0, SHOWN).map(({ show, season, episode }) => {
        const button = el(
          'button',
          { type: 'button' },
          el('strong', { textContent: show.title }),
          el('span', { textContent: `T${season} E${episode}` }),
        );
        button.onclick = () => openDetail(show);
        return el('li', {}, button);
      }),
    ),
    rest > 0 && more,
  ];
  box.replaceChildren(...parts.filter(Boolean));
}
