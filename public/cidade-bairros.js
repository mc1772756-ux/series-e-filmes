// A aparência de cada bairro (um por gênero).
import {
  circle,
  SKY,
  box,
  path,
  roof,
  tree,
  rect,
  poly,
  bulbs,
  OFF,
} from './cidade-svg.js';

// Cores do chão e da casa extra, e o prédio principal de cada bairro.
export const LOOK = {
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
