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

// Placas que se sobrepõem sobem ou descem o mínimo, sem sair do mapa.
function spread(signs, stage) {
  const limit = stage.getBoundingClientRect();
  const placed = [];
  for (const sign of signs) sign.style.marginTop = '0px';
  for (const sign of [...signs].sort((a, b) => a.offsetTop - b.offsetTop)) {
    const box = sign.getBoundingClientRect();
    const free = (shift) =>
      box.top + shift >= limit.top &&
      box.bottom + shift <= limit.bottom &&
      !placed.some(
        (o) =>
          box.left < o.right &&
          box.right > o.left &&
          box.top + shift < o.bottom &&
          box.bottom + shift > o.top,
      );
    let shift = 0;
    for (let step = 1; step < 120 && !free(shift); step++)
      shift = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 4;
    sign.style.marginTop = `${free(shift) ? shift : 0}px`;
    placed.push(sign.getBoundingClientRect());
  }
}

// state() devolve { shows, watched, diary }; openShow abre os detalhes do título.
export function createCity(state, openShow) {
  const dialog = el('dialog', { id: 'city' });
  dialog.setAttribute('aria-label', 'Cidade das Histórias');
  document.body.append(dialog);
  let frame = 0;
  dialog.addEventListener('close', () => cancelAnimationFrame(frame));

  return function open() {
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
      `Mapa da cidade com ${map.houses.length} construções`,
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
        sign.setAttribute('aria-label', counted(d));
        sign.style.left = `${(x / WIDTH) * 100}%`;
        sign.style.top = `${((y + 8) / HEIGHT) * 100}%`;
        sign.style.borderColor = LOOK[d.id][2];
        return sign;
      });
    const stage = el('div', { className: 'city-stage' }, canvas, ...signs);
    const view = el('div', { className: 'city-view' }, stage);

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
      paintStill(under, city, map, night);
      const g = canvas.getContext('2d');
      const draw = (seconds) => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(base, 0, 0);
        g.setTransform(scale, 0, 0, scale, 0, 0);
        paintMoving(g, map, people, night, seconds);
      };
      draw(0);
      if (!still()) {
        let last = 0;
        const tick = (now) => {
          if (!dialog.open) return;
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
  };
}
