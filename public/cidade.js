// Janela da Cidade das Histórias.
import { el } from './app/base.js';
import {
  HEIGHT,
  LOOK,
  WIDTH,
  paintMoving,
  paintStill,
  project,
  residents,
} from './cidade-desenho.js';
import { SPECIAL, buildCity, nextStep } from './cidade-lib.js';
import { CENTERS, plan } from './cidade-mapa.js';
import { noite } from './temas.js';

// Opção do app (Ajustes) ou do aparelho; efeitos em "leve" também param tudo.
const still = () => {
  const { calmo, efeitos } = document.documentElement.dataset;
  return (
    calmo !== undefined ||
    efeitos === 'leve' ||
    efeitos === 'desligado' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
};

const counted = (d) =>
  [
    `${d.name}: ${d.seen.length} ${d.seen.length === 1 ? 'assistido' : 'assistidos'}`,
    d.watching.length && `${d.watching.length} em andamento`,
    d.lanterns && `${d.lanterns} com nota 9 ou mais`,
    d.seen.length >= SPECIAL && 'com prédio especial',
  ]
    .filter(Boolean)
    .join(', ');

// Para onde uma placa pode andar sem se afastar do bairro, do mais perto ao
// mais longe.
const NUDGES = [];
for (let x = -48; x <= 48; x += 8)
  for (let y = -44; y <= 44; y += 4) NUDGES.push([x, y]);
NUDGES.sort(
  (a, b) => Math.hypot(a[0], a[1] * 1.5) - Math.hypot(b[0], b[1] * 1.5),
);

function spread(signs, stage) {
  const limit = stage.getBoundingClientRect();
  const placed = [];
  for (const sign of signs) sign.style.margin = '0';
  for (const sign of [...signs].sort((a, b) => a.offsetTop - b.offsetTop)) {
    const box = sign.getBoundingClientRect();
    const overlap = ([x, y]) =>
      placed.reduce(
        (sum, o) =>
          sum +
          Math.max(
            0,
            Math.min(box.right + x, o.right) - Math.max(box.left + x, o.left),
          ) *
            Math.max(
              0,
              Math.min(box.bottom + y, o.bottom) - Math.max(box.top + y, o.top),
            ),
        0,
      );
    const inside = NUDGES.filter(
      ([x, y]) =>
        box.left + x >= limit.left &&
        box.right + x <= limit.right &&
        box.top + y >= limit.top &&
        box.bottom + y <= limit.bottom,
    );
    let best = inside[0] ?? [0, 0];
    for (const nudge of inside) {
      if (overlap(nudge) < overlap(best)) best = nudge;
      if (!overlap(best)) break;
    }
    sign.style.margin = `${best[1]}px 0 0 ${best[0]}px`;
    placed.push(sign.getBoundingClientRect());
  }
}

// state() devolve { shows, watched, diary }; openShow abre os detalhes do título.
export function createCity(state, openShow) {
  const dialog = el('dialog', { id: 'city' });
  dialog.setAttribute('aria-label', 'Cidade das Histórias');
  document.body.append(dialog);
  let frame = 0;
  let watcher = null;
  let repaint = null;
  const stop = () => {
    cancelAnimationFrame(frame);
    watcher?.disconnect();
  };
  // O aviso de fechar chega atrasado: se já reabriu, não para a cidade nova.
  dialog.addEventListener('close', () => !dialog.open && stop());
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
    'change',
    () => dialog.open && repaint(),
  );

  return function open() {
    stop();
    const { shows, watched, diary } = state();
    const city = buildCity(shows, watched, diary);
    const map = plan(city, SPECIAL);
    const people = residents(city.total, map.roads);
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
      // Listas grandes entram aos poucos, para não travar celular fraco.
      const all = [
        ...d.watching.map((s) => [s, '▶ Assistindo: ']),
        ...d.seen.map((s) => [s, '']),
      ];
      const list = el('ul', {});
      const more = el('button', {
        type: 'button',
        textContent: 'Mostrar mais',
      });
      let shown = 0;
      more.onclick = () => {
        list.append(...all.slice(shown, shown + 50).map((x) => item(...x)));
        shown += 50;
        more.hidden = shown >= all.length;
      };
      more.onclick();
      panel.replaceChildren(
        title,
        el('p', { className: 'small', textContent: nextStep(d) }),
        list,
        more,
      );
      title.focus({ preventScroll: true });
      panel.scrollIntoView({ block: 'nearest' });
    };

    const canvas = el('canvas', { className: 'city-canvas' });
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
      'aria-label',
      `Mapa da cidade: ${map.houses.length} construções e ${map.specials.length} prédios especiais`,
    );
    const signs = city.districts
      .filter((d) => map.open.has(d.id))
      .map((d) => {
        const [x, y] = project(...CENTERS[d.id]);
        const sign = el('button', {
          type: 'button',
          className: 'city-sign',
          textContent: d.seen.length
            ? `${d.short} · ${d.seen.length}`
            : d.short,
          onclick: () => show(d.id),
        });
        sign.dataset.id = d.id;
        // O nome lido começa pelo que está escrito, para o comando de voz.
        sign.setAttribute('aria-label', `${d.short}. ${counted(d)}`);
        sign.style.left = `${(x / WIDTH) * 100}%`;
        sign.style.top = `${((y + 8) / HEIGHT) * 100}%`;
        sign.style.borderColor = LOOK[d.id][2];
        return sign;
      });
    const stage = el('div', { className: 'city-stage' }, canvas, ...signs);
    const view = el('div', { className: 'city-view' }, stage);

    canvas.onclick = (event) => {
      const box = canvas.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * WIDTH;
      const y = ((event.clientY - box.top) / box.height) * HEIGHT;
      const far = (id) => {
        const [cx, cy] = project(...CENTERS[id]);
        return Math.hypot(x - cx, y - cy);
      };
      const [near] = [...map.open].sort((a, b) => far(a) - far(b));
      if (near && far(near) < 50) show(near);
    };

    let night = noite();
    const base = document.createElement('canvas');
    const paint = () => {
      cancelAnimationFrame(frame);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      // Teto de tamanho: memória de celular fraco.
      const width = Math.min(1500, Math.round(stage.clientWidth * ratio));
      if (!width) return;
      const scale = width / WIDTH;
      for (const c of [canvas, base]) {
        c.width = width;
        c.height = Math.round(HEIGHT * scale);
      }
      const under = base.getContext('2d');
      under.setTransform(scale, 0, 0, scale, 0, 0);
      const boxes = paintStill(under, city, map, night);
      const g = canvas.getContext('2d');
      const draw = (seconds) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(base, 0, 0);
        g.setTransform(scale, 0, 0, scale, 0, 0);
        paintMoving(g, map, people, night, seconds, boxes);
      };
      draw(still() ? 0 : performance.now() / 1000);
      if (!still()) {
        let last = 0;
        const tick = (now) => {
          if (!dialog.open) return;
          if (still()) return draw(0);
          // Cerca de 20 quadros por segundo bastam e poupam bateria.
          if (now - last > 48) {
            last = now;
            draw(now / 1000);
          }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      }
      spread(signs, stage);
    };
    repaint = paint;

    const sky = el('button', { type: 'button' });
    const zoom = el('button', { type: 'button', textContent: '🔍 Ampliar' });
    const label = () => {
      sky.textContent = night ? '☀️ Ver de dia' : '🌧️ Ver de noite';
    };
    sky.onclick = () => {
      night = !night;
      label();
      paint();
    };
    zoom.onclick = () => {
      const big = stage.classList.toggle('big');
      zoom.textContent = big ? '🔍 Ver inteira' : '🔍 Ampliar';
      paint();
      view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
      view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
    };
    label();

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
        textContent: city.total
          ? `${city.total} ${city.total === 1 ? 'título assistido' : 'títulos assistidos'}. Toque no nome de um bairro.`
          : 'Marque um título como assistido e a primeira casa aparece aqui.',
      }),
      view,
      el('div', { className: 'city-tools' }, sky, zoom),
      panel,
    );
    dialog.showModal();
    dialog.scrollTop = 0;
    paint();
    // Girar o celular ou mudar a janela: pinta de novo na largura nova.
    let width = stage.clientWidth;
    let waiting = 0;
    watcher = new ResizeObserver(() => {
      clearTimeout(waiting);
      waiting = setTimeout(() => {
        if (!dialog.open || stage.clientWidth === width) return;
        width = stage.clientWidth;
        paint();
      }, 150);
    });
    watcher.observe(stage);
  };
}
