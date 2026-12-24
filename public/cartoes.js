// Cartões de deslizar: direita "Quero ver", esquerda "Não me interessa", para cima "Já vi".
import { movimentoReduzido } from './acessibilidade.js';
import { swipeDirection, nearEdge } from './cinema-lib.js';
import { hero, askScore, paintFromPoster } from './cinema.js';

const LABELS = { right: 'Quero ver', left: 'Não me interessa', up: 'Já vi' };

export function createCards({
  dialog,
  el,
  list,
  pending,
  act,
  undo,
  open,
  info,
  theme,
  changed,
}) {
  let shows = [];
  let at = 0;
  let done = [];
  let title = '';

  const asking = () => Boolean(dialog.querySelector('.ask'));

  function move(card, x, y) {
    card.style.transform =
      x || y ? `translate(${x}px, ${y}px) rotate(${x / 18}deg)` : '';
    const way = swipeDirection(x, y);
    const stamp = card.querySelector('.stamp');
    stamp.textContent = way ? LABELS[way] : '';
    stamp.className = `stamp ${way ?? ''}`;
    stamp.hidden = !way;
  }

  function next(way, score) {
    const show = shows[at];
    if (!act(way, show, score)) return false;
    done.push({ show, way });
    at += 1;
    changed();
    paint(`${LABELS[way]}: ${show.title}`);
    return true;
  }

  function choose(way) {
    const show = shows[at];
    if (!show || asking() || dialog.classList.contains('busy')) return;
    const card = dialog.querySelector('.card');
    if (way === 'up') {
      move(card, 0, 0);
      dialog.append(askScore(el, show, (score) => next('up', score)));
      dialog.querySelector('.ask input').focus();
      return;
    }
    if (movimentoReduzido()) {
      next(way);
      return;
    }
    card.classList.add('leaving');
    move(card, way === 'right' ? innerWidth : -innerWidth, 0);
    // Um segundo toque durante a saída não vale para o cartão de baixo.
    dialog.classList.add('busy');
    setTimeout(() => {
      dialog.classList.remove('busy');
      if (!next(way)) paint();
    }, 220);
  }

  function back() {
    if (dialog.classList.contains('busy')) return;
    const last = done.pop();
    if (!last) return;
    undo(last.show);
    at -= 1;
    changed();
    paint(`Desfeito: ${last.show.title}`);
  }

  function drag(card) {
    let start = null;
    let dragged = false;
    // Abre no clique, o último evento do toque: antes disso ele cairia num botão da tela nova.
    card.onclick = () => {
      if (!dragged && !asking()) open(shows[at]);
    };
    card.onpointerdown = (e) => {
      if (
        start ||
        asking() ||
        (e.pointerType === 'touch' && nearEdge(e.clientX, innerWidth))
      )
        return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      dragged = false;
      card.setPointerCapture?.(e.pointerId);
    };
    card.onpointermove = (e) => {
      if (start?.id === e.pointerId)
        move(card, e.clientX - start.x, e.clientY - start.y);
    };
    card.onpointerup = (e) => {
      if (start?.id !== e.pointerId) return;
      const [x, y] = [e.clientX - start.x, e.clientY - start.y];
      start = null;
      dragged = Math.hypot(x, y) >= 8;
      const way = swipeDirection(x, y);
      if (way) return choose(way);
      move(card, 0, 0);
    };
    card.onpointercancel = () => {
      start = null;
      move(card, 0, 0);
    };
  }

  function button(textContent, label, onclick, className = '') {
    const b = el('button', { type: 'button', textContent, onclick, className });
    b.setAttribute('aria-label', label);
    b.dataset.sound = 'none';
    return b;
  }

  function paint(news = '') {
    const show = shows[at];
    const close = button('Fechar', 'Fechar os cartões', () => dialog.close());
    const head = el(
      'div',
      { className: 'head' },
      el(
        'div',
        {},
        el('strong', { textContent: title }),
        el('small', {
          textContent: show ? `${at + 1} de ${shows.length}` : '',
        }),
      ),
      close,
    );
    const said = el('p', {
      className: 'news',
      role: 'status',
      textContent: news,
    });
    const again = button('↶ Desfazer', 'Desfazer', back, 'undo');
    again.disabled = !done.length;
    if (!show) {
      dialog.replaceChildren(
        head,
        el('p', {
          className: 'end',
          textContent: shows.length
            ? 'Você viu todos os cartões.'
            : 'Nenhum título para mostrar com esses filtros.',
        }),
        said,
        again,
      );
      delete dialog.dataset.poster;
      theme(dialog, null);
      paintFromPoster(dialog, null);
      close.focus();
      return;
    }
    const card = el(
      'div',
      { className: 'card', tabIndex: 0 },
      hero(
        el,
        show,
        el('h2', { textContent: show.title }),
        el('small', { textContent: info(show) }),
      ),
      el('span', { className: 'stamp', hidden: true }),
    );
    card.setAttribute('role', 'group');
    card.setAttribute(
      'aria-label',
      `${show.title}. ${info(show)}. Setas: direita Quero ver, esquerda Não me interessa, para cima Já vi. Enter abre.`,
    );
    card.onkeydown = (e) => {
      if (e.repeat) return;
      const way = { ArrowRight: 'right', ArrowLeft: 'left', ArrowUp: 'up' }[
        e.key
      ];
      if (way) {
        e.preventDefault();
        choose(way);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        open(show);
      }
    };
    drag(card);
    const actions = el(
      'div',
      { className: 'actions' },
      button('✕', LABELS.left, () => choose('left'), 'no'),
      button('✓', LABELS.up, () => choose('up'), 'seen'),
      button('★', LABELS.right, () => choose('right'), 'yes'),
    );
    for (const b of actions.children)
      b.append(el('small', { textContent: b.getAttribute('aria-label') }));
    dialog.replaceChildren(
      head,
      el('div', { className: 'pile' }, card),
      actions,
      said,
      again,
    );
    // Para quem não toca no cartão: leitor de tela, teclado ou a opção de botões.
    const details = button(
      'Ver detalhes',
      `Ver detalhes de ${show.title}`,
      () => open(show),
      'so-leitor',
    );
    actions.after(details);
    theme(dialog, show);
    paintFromPoster(dialog, show.poster);
    card.focus({ preventScroll: true });
  }

  // Ao voltar da tela do título, o que já foi marcado lá sai do monte.
  function refresh() {
    if (!dialog.open || asking()) return;
    shows = shows.filter((s, i) => i < at || pending(s));
    paint();
  }

  return {
    refresh,
    open() {
      ({ shows, title } = list());
      at = 0;
      done = [];
      if (!dialog.open) dialog.showModal();
      paint();
    },
  };
}
