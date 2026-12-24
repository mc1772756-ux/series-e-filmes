// Janela da Cidade das Histórias.
import { drawCity } from './cidade-desenho.js';
import { el } from './cidade-svg.js';
import { buildCity, nextStep } from './cidade-lib.js';

// state() devolve { shows, watched, diary }; openShow abre os detalhes do título.
export function createCity(state, openShow) {
  const dialog = el('dialog', { id: 'city' });
  dialog.setAttribute('aria-label', 'Cidade das Histórias');
  document.body.append(dialog);

  return function open() {
    const { shows, watched, diary } = state();
    const city = buildCity(shows, watched, diary);
    const panel = el('div', { className: 'city-panel' });

    const show = (id) => {
      const d = city.districts.find((item) => item.id === id);
      const item = (s, note) =>
        el(
          'li',
          {},
          el(
            'button',
            {
              type: 'button',
              onclick: () => {
                dialog.close();
                openShow(s);
              },
            },
            el('span', { textContent: note + s.title }),
          ),
        );
      const title = el('h3', { textContent: d.name, tabIndex: -1 });
      panel.replaceChildren(
        title,
        el('p', { className: 'small', textContent: nextStep(d) }),
        el(
          'ul',
          {},
          ...d.watching.map((s) => item(s, '▶ Assistindo: ')),
          ...d.seen.map((s) => item(s, '')),
        ),
      );
      title.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'nearest' });
    };

    dialog.replaceChildren(
      el(
        'div',
        { className: 'city-bar' },
        el('strong', { textContent: 'Cidade das Histórias' }),
        el('button', {
          type: 'button',
          textContent: 'Fechar',
          onclick: () => dialog.close(),
        }),
      ),
      el('p', {
        className: 'small',
        textContent: `${city.total} ${city.total === 1 ? 'título assistido' : 'títulos assistidos'}. Toque em um bairro.`,
      }),
      drawCity(city, show),
      panel,
    );
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}

export { drawCity } from './cidade-desenho.js';
