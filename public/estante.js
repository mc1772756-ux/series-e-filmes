// Estante de caixas de DVD: outra forma de ver "Assistidas" e "Quero ver".
// Só CSS 3D, sem biblioteca: funciona offline.
import { movimentoReduzido } from './acessibilidade.js';
import {
  parseShelf,
  sortShelf,
  moveId,
  chunk,
  spineLook,
  scoreText,
  isLight,
} from './estante-lib.js';

const SPINE = 42; // largura da lombada mais o vão
const HOLD = 350; // tempo segurando para começar a arrastar

export function createShelf({
  el,
  load,
  save,
  items,
  open,
  summary,
  genreLabel,
  synopsis,
  changed,
  redraw,
}) {
  let state = parseShelf(load('estante', {}));
  const keep = (change) => {
    state = { ...state, ...change };
    save('estante', state);
  };
  const root = document.querySelector('#shelf');
  const toggle = document.querySelector('#view-toggle');
  const dialog = document.querySelector('#box');
  let shown = { list: null, ids: [] };
  let themes = null; // temas por gênero, quando o app os tiver

  const light = () =>
    isLight({
      memory: navigator.deviceMemory,
      cores: navigator.hardwareConcurrency,
      saveData: navigator.connection?.saveData,
      reducedMotion: movimentoReduzido(),
      effects: document.documentElement.dataset.efeitos,
    });

  for (const button of toggle.querySelectorAll('button')) {
    button.onclick = () => {
      keep({ view: button.dataset.view });
      redraw();
    };
  }

  // Ordem completa da lista (sem os filtros), para arrastar não perder o lugar das escondidas.
  const fullOrder = (list) =>
    sortShelf(items(list), state.order[list], state.mine[list]).map(
      (i) => i.id,
    );

  function reorder(list, id, target, after) {
    const order = moveId(fullOrder(list), id, target, after);
    keep({
      order: { ...state.order, [list]: 'mine' },
      mine: { ...state.mine, [list]: order },
    });
    redraw();
  }

  // Os mesmos movimentos do arrasto, por botão.
  function mover(list, id) {
    const said = el('p', { className: 'small', role: 'status' });
    const move = (step) => {
      const visible = new Set(shown.ids);
      const order = fullOrder(list).filter((i) => visible.has(i));
      const at = order.indexOf(id);
      const target = order[at + step];
      if (target) reorder(list, id, target, step > 0);
      said.textContent = target
        ? `Agora na posição ${at + step + 1} de ${order.length}.`
        : `Já é a ${step < 0 ? 'primeira' : 'última'} caixa.`;
    };
    const button = (textContent, step) =>
      el('button', {
        type: 'button',
        className: 'so-leitor',
        textContent,
        onclick: () => move(step),
      });
    return el(
      'div',
      { className: 'mover' },
      button('Mover para antes', -1),
      button('Mover para depois', 1),
      said,
    );
  }

  function spine(list, item) {
    const { hue, height } = spineLook(item.id);
    const note = list === 'wishlist' ? '♡' : scoreText(item.score);
    const button = el(
      'button',
      { type: 'button', className: 'spine' },
      el('b', { textContent: note }),
      el('span', { textContent: item.show.title }),
    );
    button.dataset.id = item.id;
    button.style.setProperty('--h', hue);
    button.style.height = `${height}px`;
    button.setAttribute(
      'aria-label',
      list === 'wishlist'
        ? `${item.show.title}, quero ver`
        : `${item.show.title}, ${typeof item.score === 'number' ? `nota ${note}` : 'sem nota'}`,
    );
    drag(list, button, () => openBox(list, item));
    return button;
  }

  function drag(list, button, tap) {
    let start = null;
    let timer = null;
    let dragging = false;
    let dropped = false;
    const stop = () => {
      clearTimeout(timer);
      start = null;
      dragging = false;
      button.classList.remove('dragging');
      button.style.translate = '';
    };
    // Depois de arrastar, o toque solto não pode abrir a caixa.
    button.onclick = () => {
      if (dropped) dropped = false;
      else tap();
    };
    button.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      dropped = false;
      start = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => {
        dragging = true;
        button.classList.add('dragging');
        button.setPointerCapture(e.pointerId);
        navigator.vibrate?.(20);
      }, HOLD);
    });
    button.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dragging) button.style.translate = `${dx}px ${dy}px`;
      else if (Math.hypot(dx, dy) > 8) stop(); // é rolagem, não arrasto
    });
    button.addEventListener('pointerup', (e) => {
      if (!dragging) return stop();
      dropped = true;
      const target = document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((n) => n.closest('.spine'))
        .find((n) => n && n !== button);
      stop();
      if (!target) return;
      const box = target.getBoundingClientRect();
      reorder(
        list,
        button.dataset.id,
        target.dataset.id,
        e.clientX > box.left + box.width / 2,
      );
    });
    button.addEventListener('pointercancel', stop);
    // Enquanto arrasta, a tela não rola.
    button.addEventListener(
      'touchmove',
      (e) => {
        if (dragging) e.preventDefault();
      },
      { passive: false },
    );
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function cover(show) {
    if (!show.poster) return null;
    const img = el('img', {
      alt: '',
      crossOrigin: 'anonymous',
      draggable: false,
    });
    const url = (size) => `https://image.tmdb.org/t/p/${size}${show.poster}`;
    // Offline, vale a capa menor que a lista já guardou.
    img.onerror = () => {
      img.onerror = () => img.remove();
      img.src = url('w185');
    };
    img.src = url('w342');
    return img;
  }

  async function openBox(list, item) {
    const { show } = item;
    const note = list === 'wishlist' ? '♡' : scoreText(item.score);
    const lite = light();
    const meta = [show.year, ...(show.genres ?? []).map(genreLabel)]
      .filter(Boolean)
      .join(' · ');
    const close = () => dialog.close();

    const box = el(
      'div',
      { className: 'dvd' },
      el(
        'div',
        { className: 'face front' },
        el('strong', { textContent: show.title }),
        cover(show),
      ),
      el(
        'div',
        { className: 'face back' },
        el('strong', { textContent: show.title }),
        el('p', { textContent: meta }),
        el('p', {
          textContent:
            list === 'wishlist' ? '♡ Quero ver' : `Minha nota ${note}`,
        }),
      ),
      el(
        'div',
        { className: 'face side left' },
        el('b', { textContent: note }),
        el('span', { textContent: show.title }),
      ),
      el('div', { className: 'face side right' }),
      el('div', { className: 'face cap top' }),
      el('div', { className: 'face cap bottom' }),
    );
    const stage = el(
      'div',
      { className: 'stage', tabIndex: lite ? -1 : 0 },
      box,
    );
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', `Caixa de ${show.title}`);
    const turn = lite ? null : spin(stage, box);

    const closed = () => {
      dialog.replaceChildren(
        stage,
        el('p', {
          className: 'small hint',
          textContent: lite
            ? show.title
            : 'Gire a caixa com o dedo ou com as setas.',
        }),
        el(
          'div',
          { className: 'actions' },
          el('button', {
            type: 'button',
            className: 'main',
            textContent: 'Abrir caixa',
            onclick: opened,
          }),
          el('button', {
            type: 'button',
            textContent: 'Guardar',
            onclick: close,
          }),
        ),
        ...(turn
          ? [
              el(
                'div',
                { className: 'mover' },
                el('button', {
                  type: 'button',
                  className: 'so-leitor',
                  textContent: 'Girar a caixa',
                  onclick: () => turn(90),
                }),
              ),
            ]
          : []),
        mover(list, item.id),
      );
    };

    const opened = () => {
      const disc = el(
        'button',
        { type: 'button', className: 'disc' },
        el('span', { textContent: show.title }),
      );
      disc.setAttribute('aria-label', 'Girar o disco');
      disc.onclick = () => disc.classList.toggle('spinning');
      const about = el('p', { className: 'small', textContent: '' });
      const seen = summary(show.id);
      dialog.replaceChildren(
        el(
          'div',
          { className: 'case' },
          el(
            'div',
            { className: 'lid' },
            el('h2', { textContent: show.title }),
            el('p', { className: 'small', textContent: meta }),
            el('p', {
              textContent:
                list === 'wishlist' ? '♡ Quero ver' : `Minha nota ${note}`,
            }),
            seen && el('p', { textContent: seen }),
            about,
          ),
          el('div', { className: 'tray' }, disc),
        ),
        el(
          'div',
          { className: 'actions column' },
          el('button', {
            type: 'button',
            className: 'main',
            textContent: 'Ver detalhes e mudar nota',
            onclick: () => {
              close();
              open(show);
            },
          }),
          el('button', {
            type: 'button',
            textContent: 'Fechar caixa',
            onclick: () => {
              closed();
              dialog
                .querySelector('button.main')
                .focus({ preventScroll: true });
            },
          }),
        ),
      );
      dialog.querySelector('button.main').focus({ preventScroll: true });
      synopsis(show.id).then((text) => {
        about.textContent = text ?? '';
      });
    };

    dialog.classList.toggle('lite', lite);
    dialog.style.setProperty('--h', spineLook(item.id).hue);
    closed();
    if (!dialog.open) dialog.showModal();
    themes ??= await import('./temas.js').catch(() => false);
    if (themes) {
      // Com o visual "normal" escolhido nos temas, a caixa não muda de cor.
      const off = themes.porGenero && !themes.porGenero();
      themes.aplicarTema(dialog, off ? null : themes.temaDe(show), {
        cenario: false,
      });
    }
  }

  function spin(stage, box) {
    let angle = 30;
    let from = null;
    const turn = () => {
      box.style.transform = `rotateX(-8deg) rotateY(${angle}deg)`;
    };
    stage.addEventListener('pointerdown', (e) => {
      from = { x: e.clientX, angle };
      stage.setPointerCapture(e.pointerId);
      box.classList.add('held');
    });
    stage.addEventListener('pointermove', (e) => {
      if (from) {
        angle = from.angle + (e.clientX - from.x) * 0.9;
        turn();
      }
    });
    for (const type of ['pointerup', 'pointercancel'])
      stage.addEventListener(type, () => {
        from = null;
        box.classList.remove('held');
      });
    stage.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -30, ArrowRight: 30 }[e.key];
      if (step) {
        e.preventDefault();
        angle += step;
        turn();
      }
    });
    turn();
    return (step) => {
      angle += step;
      turn();
    };
  }

  function paint(list, found) {
    shown = { list, ids: found };
    const visible = new Set(found);
    const sorted = sortShelf(
      items(list),
      state.order[list],
      state.mine[list],
    ).filter((i) => visible.has(i.id));
    const perRow = Math.floor((root.clientWidth - 12) / SPINE);
    const order = el(
      'select',
      {},
      ...[
        ['score', list === 'wishlist' ? null : 'Minha nota'],
        ['title', 'Nome A–Z'],
        ['date', 'Data que marquei'],
        ['mine', 'Minha ordem'],
      ]
        .filter(([, t]) => t)
        .map(([v, t]) => new Option(t, v)),
    );
    order.value = state.order[list];
    order.setAttribute('aria-label', 'Ordem da estante');
    order.onchange = () => {
      // A primeira "Minha ordem" parte da que está na tela.
      const mine =
        order.value === 'mine' && !state.mine[list].length
          ? { ...state.mine, [list]: fullOrder(list) }
          : state.mine;
      keep({ order: { ...state.order, [list]: order.value }, mine });
      redraw();
      root.querySelector('select')?.focus(); // a lista foi recriada
    };
    root.replaceChildren(
      ...(sorted.length ? [order] : []),
      ...chunk(sorted, perRow).map((row) =>
        el(
          'div',
          { className: 'shelf-row' },
          ...row.map((i) => spine(list, i)),
        ),
      ),
      ...(sorted.length
        ? [
            el('p', {
              className: 'small hint',
              textContent:
                'Toque numa caixa para tirar. Segure e arraste para mudar de lugar.',
            }),
          ]
        : []),
    );
  }

  let width = 0;
  addEventListener('resize', () => {
    // Com a aba escondida a largura é zero; ao voltar, render() mede de novo.
    if (root.hidden || !root.clientWidth || root.clientWidth === width) return;
    width = root.clientWidth;
    paint(shown.list, shown.ids);
  });

  return {
    reload() {
      state = parseShelf(load('estante', {}));
    },
    backup: () => ({ order: state.order, mine: state.mine }),
    // Traz a arrumação de um backup sem trocar entre lista e estante.
    restore(saved) {
      const { order, mine } = parseShelf(saved);
      keep({ order, mine });
    },
    // list: 'watched', 'wishlist' ou null (outra aba). ids: o que passou pelos filtros.
    // Devolve true quando a estante está no lugar da lista.
    render(list, ids) {
      const on = Boolean(list) && state.view === 'shelf';
      toggle.hidden = !list;
      for (const b of toggle.querySelectorAll('button')) {
        b.classList.toggle('on', b.dataset.view === state.view);
        b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
      }
      root.hidden = !on;
      if (on) {
        width = root.clientWidth;
        paint(list, ids);
      } else root.replaceChildren();
      changed?.(on);
      return on;
    },
  };
}
