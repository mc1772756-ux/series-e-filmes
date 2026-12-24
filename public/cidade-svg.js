// Peças de desenho da cidade: casas, telhados, árvores e luzes.

const SVG = 'http://www.w3.org/2000/svg';

export const HW = 105; // meia largura e meia altura de um quarteirão

export const HH = 96;

export const LIT = '#ffd977';

export const SKY = '#1b1433';

export const OFF = '#1d1830';

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(
    ...children.filter((c) => c !== null && c !== undefined && c !== false),
  );
  return node;
}

export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

export const poly = (points, fill, extra) =>
  svg('polygon', {
    points: points.map((p) => p.join(',')).join(' '),
    fill,
    ...extra,
  });

export const rect = (x, y, width, height, fill, extra) =>
  svg('rect', { x, y, width, height, fill, ...extra });

export const circle = (cx, cy, r, fill, extra) =>
  svg('circle', { cx, cy, r, fill, ...extra });

export const path = (d, fill, extra) => svg('path', { d, fill, ...extra });

export function text(x, y, value, attrs) {
  const node = svg('text', { x, y, 'text-anchor': 'middle', ...attrs });
  node.textContent = value;
  return node;
}

// Prédio isométrico. windows recebe cada janela criada, para acender depois.
export function box(x, y, w, h, [top, left, right], windows) {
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

export const roof = (x, y, w, h, rise, [a, b]) => {
  const tip = [x, y - w / 2 - h - rise];
  return [
    poly([[x - w, y - w / 2 - h], [x, y - h], tip], a),
    poly([[x, y - h], [x + w, y - w / 2 - h], tip], b),
  ];
};

export const tree = (x, y, c) => [
  rect(x - 2, y - 10, 4, 10, '#6b4a3a'),
  circle(x, y - 16, 9, c),
  circle(x - 6, y - 12, 6, c),
  circle(x + 6, y - 12, 6, c),
];

// Lâmpadas que contam como janelas nos prédios com poucas paredes.
export const bulbs = (points, windows) =>
  points.map(([x, y]) => {
    const bulb = circle(x, y, 3, OFF, { stroke: '#00000055' });
    windows.push(bulb);
    return bulb;
  });

export const lamp = (x, y) => [
  rect(x - 1, y - 18, 2, 18, '#887a9c'),
  circle(x, y - 20, 8, '#ffd97733'),
  circle(x, y - 20, 3, LIT),
];
