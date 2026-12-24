// Cidade das Histórias: um mapa único em miniatura, desenhado aqui mesmo (funciona sem internet).
import { buildCity, nextStep } from './cidade-lib.js';

const SVG = 'http://www.w3.org/2000/svg';
const HW = 105; // meia largura e meia altura de um quarteirão
const HH = 96;
const LIT = '#ffd977';
const SKY = '#1b1433';
const OFF = '#1d1830';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(
    ...children.filter((c) => c !== null && c !== undefined && c !== false),
  );
  return node;
}
function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

const poly = (points, fill, extra) =>
  svg('polygon', {
    points: points.map((p) => p.join(',')).join(' '),
    fill,
    ...extra,
  });
const rect = (x, y, width, height, fill, extra) =>
  svg('rect', { x, y, width, height, fill, ...extra });
const circle = (cx, cy, r, fill, extra) =>
  svg('circle', { cx, cy, r, fill, ...extra });
const path = (d, fill, extra) => svg('path', { d, fill, ...extra });
function text(x, y, value, attrs) {
  const node = svg('text', { x, y, 'text-anchor': 'middle', ...attrs });
  node.textContent = value;
  return node;
}

// Prédio isométrico. windows recebe cada janela criada, para acender depois.
function box(x, y, w, h, [top, left, right], windows) {
  const d = w / 2;
  const nodes = [
    poly(
      [
        [x - w, y - d],
        [x, y],
        [x, y - h],
        [x - w, y - d - h],
      ],
      left,
    ),
    poly(
      [
        [x, y],
        [x + w, y - d],
        [x + w, y - d - h],
        [x, y - h],
      ],
      right,
    ),
    poly(
      [
        [x - w, y - d - h],
        [x, y - h],
        [x + w, y - d - h],
        [x, y - 2 * d - h],
      ],
      top,
    ),
  ];
  for (let j = 0; j < Math.floor((h - 6) / 13); j++) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const u = 0.18 + i * 0.42;
        const at = (t, v) => [x + side * w * (1 - t), y - d * (1 - t) - v];
        const v = 7 + j * 13;
        const pane = poly(
          [at(u, v), at(u + 0.24, v), at(u + 0.24, v + 8), at(u, v + 8)],
          OFF,
        );
        windows.push(pane);
        nodes.push(pane);
      }
    }
  }
  return nodes;
}
const roof = (x, y, w, h, rise, [a, b]) => {
  const tip = [x, y - w / 2 - h - rise];
  return [
    poly([[x - w, y - w / 2 - h], [x, y - h], tip], a),
    poly([[x, y - h], [x + w, y - w / 2 - h], tip], b),
  ];
};
const tree = (x, y, c) => [
  rect(x - 2, y - 10, 4, 10, '#6b4a3a'),
  circle(x, y - 16, 9, c),
  circle(x - 6, y - 12, 6, c),
  circle(x + 6, y - 12, 6, c),
];
// Lâmpadas que contam como janelas nos prédios com poucas paredes.
const bulbs = (points, windows) =>
  points.map(([x, y]) => {
    const bulb = circle(x, y, 3, OFF, { stroke: '#00000055' });
    windows.push(bulb);
    return bulb;
  });
const lamp = (x, y) => [
  rect(x - 1, y - 18, 2, 18, '#887a9c'),
  circle(x, y - 20, 8, '#ffd97733'),
  circle(x, y - 20, 3, LIT),
];

// Cores do chão e da casa extra, e o prédio principal de cada bairro.
const LOOK = {
  terror: {
    ground: '#2a2036',
    house: ['#544a62', '#30283b', '#41374f'],
    roof: ['#5a0f1d', '#7a1426'],
    label: '#e0475f',
    main: (x, y, w) => [
      circle(x + 46, y - 70, 14, '#f3eecb'),
      circle(x + 52, y - 74, 12, SKY),
      ...[-30, 30].flatMap((dx) => [
        ...box(x + dx, y - 2, 13, 50, LOOK.terror.house, w),
        ...roof(x + dx, y - 2, 13, 50, 24, LOOK.terror.roof),
      ]),
      ...box(x, y + 12, 24, 36, LOOK.terror.house, w),
      path(`M${x - 6} ${y + 9}v-13l6-5v19z`, '#8c1024'),
    ],
  },
  fantasia: {
    ground: '#33465f',
    house: ['#a99be8', '#5f44b0', '#7d5fd3'],
    roof: ['#3f9d86', '#54c2a5'],
    label: '#9b7df0',
    main: (x, y, w) => [
      ...box(x, y + 8, 16, 46, LOOK.fantasia.house, w),
      ...roof(x, y + 8, 16, 46, 32, ['#5f44b0', '#7d5fd3']),
      ...tree(x - 34, y + 4, '#3fbf9b'),
      ...tree(x + 34, y + 8, '#54a8e0'),
      ...[-22, 24, 8, -40].map((dx, i) =>
        circle(x + dx, y - 50 + i * 9, 2, '#fff3a8'),
      ),
    ],
  },
  historico: {
    ground: '#5e4b33',
    house: ['#e8c98f', '#8c2f2a', '#b23f34'],
    roof: ['#1f5c55', '#2b7a70'],
    label: '#e8a23c',
    main: (x, y, w) => [
      ...box(x, y + 16, 36, 22, LOOK.historico.house, w),
      ...roof(x, y + 16, 44, 18, 16, LOOK.historico.roof),
      ...box(x, y - 14, 22, 20, LOOK.historico.house, w),
      ...roof(x, y - 14, 29, 18, 16, LOOK.historico.roof),
    ],
  },
  hospital: {
    ground: '#32505f',
    house: ['#f4fbff', '#b9ced9', '#dcebf2'],
    roof: ['#8fb3c6', '#a9cbdc'],
    label: '#8fd3ee',
    main: (x, y, w) => [
      ...box(x, y + 12, 28, 52, LOOK.hospital.house, w),
      circle(x, y - 62, 11, '#fff'),
      rect(x - 2.5, y - 69, 5, 14, '#e23b4e'),
      rect(x - 7, y - 64.5, 14, 5, '#e23b4e'),
    ],
  },
  misterio: {
    ground: '#2b385a',
    house: ['#9fb4e8', '#46588c', '#5e72ad'],
    roof: ['#32406b', '#42538a'],
    label: '#7b9bff',
    main: (x, y, w) => [
      ...box(x, y + 12, 32, 40, LOOK.misterio.house, w),
      circle(x - 9, y - 46, 4, '#ff4d4d'),
      circle(x - 9, y - 46, 10, '#ff4d4d44'),
      circle(x + 9, y - 46, 4, '#4d8dff'),
      circle(x + 9, y - 46, 10, '#4d8dff44'),
    ],
  },
  centro: {
    ground: '#4a4258',
    house: ['#e6dff0', '#8d80a6', '#a99cc4'],
    roof: ['#6b5d86', '#83749f'],
    label: '#c9bcd6',
    main: (x, y, w) => [
      ...box(x - 12, y + 6, 18, 56, LOOK.centro.house, w),
      ...box(x + 16, y + 16, 18, 36, LOOK.centro.house, w),
    ],
  },
  romance: {
    ground: '#66405f',
    house: ['#ffc2d6', '#d9678f', '#f08cae'],
    roof: ['#a8385f', '#c24d76'],
    label: '#ff7aa8',
    main: (x, y, w) => [
      ...box(x, y + 12, 30, 36, LOOK.romance.house, w),
      ...roof(x, y + 12, 30, 36, 20, LOOK.romance.roof),
      path(`M${x} ${y - 46}c-12-8-8-19 0-12 8-7 12 4 0 12z`, '#ff5c8d'),
      ...tree(x + 40, y + 6, '#ff9ec4'),
      ...tree(x - 40, y + 4, '#ffb6d2'),
    ],
  },
  escola: {
    ground: '#506342',
    house: ['#f7d9a8', '#b9743f', '#d68f52'],
    roof: ['#8a3a2e', '#a84a39'],
    label: '#e8a86a',
    main: (x, y, w) => [
      ...box(x, y + 18, 40, 24, LOOK.escola.house, w),
      ...box(x, y - 6, 11, 36, LOOK.escola.house, w),
      ...roof(x, y - 6, 11, 36, 15, LOOK.escola.roof),
      circle(x, y - 44, 5, '#fff'),
    ],
  },
  comedia: {
    ground: '#44735a',
    house: ['#ffe9a8', '#e5603f', '#ff8f6b'],
    roof: ['#d9a92e', '#ffe27a'],
    label: '#ffb04d',
    main: (x, y, w) => [
      poly(
        [
          [x - 44, y - 4],
          [x, y - 58],
          [x + 44, y - 4],
          [x, y + 16],
        ],
        '#ff8f6b',
      ),
      poly(
        [
          [x, y - 58],
          [x + 44, y - 4],
          [x, y + 16],
        ],
        '#e5603f',
      ),
      ...[-10, 8].map((dx) => {
        const pane = poly(
          [
            [x + dx, y + 2],
            [x + dx + 5, y - 14],
            [x + dx + 9, y + 4],
          ],
          OFF,
        );
        w.push(pane);
        return pane;
      }),
      ...[
        [34, -40, '#6fd3ff'],
        [46, -30, '#ffe27a'],
      ].flatMap(([dx, dy, c]) => [
        path(`M${x + dx} ${y + dy}l-3 24`, 'none', { stroke: '#ddd' }),
        circle(x + dx, y + dy, 7, c),
      ]),
      ...bulbs(
        [-33, -22, -11, 0, 11, 22, 33].map((dx) => [
          x + dx,
          y - 4 + (33 - Math.abs(dx)) * 0.45,
        ]),
        w,
      ),
    ],
  },
  ficcao: {
    ground: '#1f3f52',
    house: ['#c9f4ff', '#3f8fa8', '#59b0c9'],
    roof: ['#2c6d82', '#3f8fa8'],
    label: '#5fe0e0',
    main: (x, y, w) => [
      ...box(x - 18, y + 14, 24, 26, LOOK.ficcao.house, w),
      path(`M${x + 8} ${y + 8}v-50q10-22 20 0v50z`, '#e8edf5'),
      circle(x + 18, y - 36, 5, '#3f8fa8'),
      path(
        `M${x + 8} ${y - 6}l-10 18 10-4zM${x + 28} ${y - 6}l10 18-10-4z`,
        '#e23b4e',
      ),
      ...bulbs(
        [-32, -20, -8, 4, 40].map((dx) => [x + dx, y + 22]),
        w,
      ),
      ...bulbs(
        [
          [x + 18, y - 22],
          [x + 18, y - 10],
        ],
        w,
      ),
    ],
  },
  acao: {
    ground: '#5a3a35',
    house: ['#ffc9a8', '#a04a32', '#c4603f'],
    roof: ['#7a3424', '#96422e'],
    label: '#ff8a5c',
    main: (x, y, w) => [
      ...box(x, y + 14, 38, 26, LOOK.acao.house, w),
      ...[-30, 30].flatMap((dx) => [
        rect(x + dx - 1, y - 52, 2, 34, '#ddd'),
        poly(
          [
            [x + dx + 1, y - 52],
            [x + dx + 17, y - 46],
            [x + dx + 1, y - 40],
          ],
          '#ffb04d',
        ),
      ]),
      ...bulbs(
        [-30, -18, -6, 6, 18, 30].map((dx) => [
          x + dx,
          y + 24 - Math.abs(dx) * 0.4,
        ]),
        w,
      ),
    ],
  },
};

// Onde ficam as casas que nascem com o crescimento, em relação ao centro do quarteirão.
const SPOTS = [
  [-40, 26],
  [40, 26],
  [-68, 10],
  [68, 10],
];

// Fileiras alternadas de 2 e 1 quarteirões: os losangos se encaixam e formam uma ilha só.
function positions(count) {
  const out = [];
  for (let row = 0; out.length < count; row++) {
    for (const x of row % 2 ? [210] : [105, 315]) out.push([x, 110 + row * HH]);
  }
  return out.slice(0, count);
}

const diamond = (x, y) => [
  [x - HW, y],
  [x, y - HH],
  [x + HW, y],
  [x, y + HH],
];

function drawDistrict(district, x, y, open) {
  const look = LOOK[district.id];
  const count = district.seen.length;
  const extras = [
    district.watching.length && `${district.watching.length} em andamento`,
    district.lanterns && `${district.lanterns} com nota 9 ou mais`,
  ].filter(Boolean);
  const group = svg('g', {
    class: 'district',
    role: 'button',
    tabindex: 0,
    'data-id': district.id,
    'aria-label': [
      `${district.name}: ${count} ${count === 1 ? 'assistido' : 'assistidos'}`,
      ...extras,
    ].join(', '),
  });
  group.append(
    poly(diamond(x, y), count ? look.ground : '#342e42', {
      stroke: '#8d80a6',
      'stroke-width': 3,
      'stroke-linejoin': 'round',
    }),
  );

  const windows = [];
  const back = [];
  const front = [];
  SPOTS.slice(0, district.houses).forEach(([dx, dy], i) => {
    (dy < 15 ? back : front).push(
      ...box(x + dx, y + dy, 13, 20 + (i % 2) * 8, look.house, windows),
      ...roof(x + dx, y + dy, 13, 20 + (i % 2) * 8, 10, look.roof),
    );
  });
  const main = [];
  const mainWindows = [];
  if (count) main.push(...look.main(x, y, mainWindows));
  else
    main.push(
      rect(x - 2, y - 14, 4, 26, '#8a6a4a'),
      rect(x - 35, y - 30, 70, 20, '#c9a36a', { rx: 3 }),
      text(x, y - 16, 'terreno livre', {
        'font-size': 12,
        fill: '#2a1a10',
        'font-weight': 700,
      }),
    );
  group.append(...back, ...main, ...front);

  // Uma janela por título assistido, começando pelo prédio principal.
  // No castelo, o prédio da frente foi desenhado por último: acende primeiro.
  if (district.id === 'terror') mainWindows.reverse();
  const all = [...mainWindows, ...windows];
  all.slice(0, count).forEach((pane) => pane.setAttribute('fill', LIT));
  // Série em andamento: a próxima janela pisca.
  if (district.watching.length) {
    const pane = all[count] ?? all.at(-1);
    if (pane) {
      pane.setAttribute('fill', LIT);
      pane.setAttribute('class', 'blink');
    } else group.append(circle(x, y - 40, 6, LIT, { class: 'blink' }));
  }
  if (district.lanterns) {
    group.append(
      path(`M${x - 62} ${y - 24}Q${x} ${y + 4} ${x + 62} ${y - 24}`, 'none', {
        stroke: '#ffffff55',
      }),
    );
    const n = Math.min(7, district.lanterns);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      group.append(
        circle(
          x - 62 + 124 * t,
          y - 24 + 56 * t * (1 - t) + 5,
          4.5,
          i % 2 ? '#ff5c8d' : '#ff9d5c',
        ),
      );
    }
  }
  if (count >= 5) group.append(...lamp(x + 84, y + 4), ...lamp(x - 84, y + 4));

  group.onclick = () => open(district.id);
  group.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open(district.id);
    }
  };
  return group;
}

// As placas vão por cima de tudo, para nenhum prédio esconder um nome.
function sign(district, x, y, open) {
  const label = district.seen.length
    ? `${district.name} · ${district.seen.length}`
    : district.name;
  const width = label.length * 7.6 + 14;
  const group = svg(
    'g',
    { class: 'sign', 'aria-hidden': 'true', 'data-id': district.id },
    rect(x - width / 2, y + 33, width, 23, '#140f1ce6', {
      rx: 11,
      stroke: LOOK[district.id].label,
      'stroke-width': 1.5,
    }),
    text(x, y + 49.5, label, {
      'font-size': 13.5,
      fill: '#fff',
      'font-weight': 700,
    }),
  );
  group.onclick = () => open(district.id);
  return group;
}

export function drawCity(city, open) {
  const spots = positions(city.districts.length);
  const height = spots.at(-1)[1] + HH + 24;
  const map = svg('svg', {
    viewBox: `0 0 420 ${height}`,
    class: 'city-map',
    role: 'group',
    'aria-label': 'Mapa da cidade',
  });
  map.append(rect(0, 0, 420, height, SKY));
  for (let i = 0; i < 60; i++)
    map.append(
      circle(
        (i * 137) % 420,
        ((i * 71) % 90) + 4,
        (i % 3) * 0.5 + 0.4,
        '#ffffff99',
      ),
    );
  // Parques nas laterais fecham as fileiras de um quarteirão só, e a borda dá espessura à ilha.
  const parks = [1, 3, 5].flatMap((row) => [
    [0, 110 + row * HH],
    [420, 110 + row * HH],
  ]);
  for (const [x, y] of [...spots, ...parks])
    map.append(poly(diamond(x, y + 14), '#241c33'));
  for (const [x, y] of parks) {
    map.append(
      poly(diamond(x, y), '#2f5744', { stroke: '#8d80a6', 'stroke-width': 3 }),
    );
    for (const dx of [-34, -14, 16, 36])
      map.append(
        ...tree(
          x + dx,
          y + (Math.abs(dx) % 20),
          dx % 4 ? '#57b98a' : '#3f9d6e',
        ),
      );
  }
  city.districts.forEach((d, i) =>
    map.append(drawDistrict(d, ...spots[i], open)),
  );
  city.districts.forEach((d, i) => map.append(sign(d, ...spots[i], open)));
  return map;
}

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
