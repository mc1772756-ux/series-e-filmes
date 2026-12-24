// Pinta a cidade num canvas. O chão e as casas são desenhados uma vez; só os
// moradores, a chuva e as luzes das obras mudam a cada quadro.
import {
  CENTERS,
  PLAZA,
  RIVER,
  distance,
  height,
  radius,
  random,
} from './cidade-mapa.js';

// Medidas do desenho, antes de ampliar para o tamanho da tela.
export const WIDTH = 500;
export const HEIGHT = 390;
const K = 14.6;
const OX = WIDTH / 2;
const OY = HEIGHT / 2 + 14;

// Parede, telhado (nulo = laje) e cor da placa de cada bairro.
export const LOOK = {
  terror: ['#8d839c', '#6e1b2c', '#e0475f'],
  fantasia: ['#cfc3f0', '#4a9c86', '#9b7df0'],
  historico: ['#d9b48a', '#2f6b62', '#e8a23c'],
  hospital: ['#eef4f6', null, '#8fd3ee'],
  misterio: ['#a9b8dd', '#3d4c78', '#7b9bff'],
  romance: ['#f4c3cf', '#b5506e', '#ff7aa8'],
  centro: ['#d8d0e0', null, '#c9bcd6'],
  escola: ['#e9c08c', '#9a4636', '#e8a86a'],
  comedia: ['#ffd9a8', '#e08b2e', '#ffb04d'],
  ficcao: ['#cfeaf0', null, '#5fe0e0'],
  acao: ['#e6b49a', '#83402f', '#ff8a5c'],
};
const PEOPLE = ['#e23b4e', '#3f7de0', '#f2a93b', '#8a4fd1', '#2fa36b'];

export const project = (u, v, z = height(u, v)) => [
  OX + (u - v) * K,
  OY + (u + v) * K * 0.5 - z,
];

const channels = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Ferramentas de um contexto: à noite todas as cores esfriam.
function brush(g, night) {
  const mix = (hex, k = 1, warm = 0) => {
    const tint = night ? [0.42, 0.45, 0.68] : [1.03, 1, 0.95];
    const [r, gr, b] = channels(hex).map((x, i) =>
      Math.round(Math.min(255, x * k * tint[i] + (i ? 0 : warm))),
    );
    return `rgb(${r},${gr},${b})`;
  };
  const poly = (points, fill, edge) => {
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (!edge) return;
    g.strokeStyle = edge;
    g.lineWidth = 0.8;
    g.stroke();
  };
  const oval = (x, y, a, b, fill) => {
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, 7);
    g.fillStyle = fill;
    g.fill();
  };
  const dot = (x, y, r, fill) => oval(x, y, r, r, fill);
  const line = (a, b, color, width = 1) => {
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };
  const path = (points, width, color) => {
    g.beginPath();
    points.forEach(([u, v], i) => {
      const p = project(u, v);
      i ? g.lineTo(...p) : g.moveTo(...p);
    });
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = g.lineJoin = 'round';
    g.stroke();
  };
  return { mix, poly, oval, dot, line, path };
}

// Céu, mar, ilha, relevo e rio.
function land(g, b, night) {
  const sky = g.createLinearGradient(0, 0, 0, HEIGHT);
  const colors = night
    ? ['#0d0b20', '#221c45', '#16294a']
    : ['#ffe3c4', '#bfe3f1', '#5fb1c9'];
  colors.forEach((c, i) => sky.addColorStop([0, 0.28, 1][i], c));
  g.fillStyle = sky;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  if (night) {
    b.dot(452, 36, 13, '#f3eecb');
    b.dot(458, 32, 11, '#100d26');
  } else {
    const sun = g.createRadialGradient(452, 36, 0, 452, 36, 60);
    sun.addColorStop(0, '#fff6c8');
    sun.addColorStop(0.25, '#ffe08a');
    sun.addColorStop(1, '#ffe08a00');
    g.fillStyle = sun;
    g.fillRect(390, 0, 110, 100);
  }
  const coast = (z, grow) =>
    Array.from({ length: 120 }, (_, i) => {
      const t = (i / 120) * 6.283;
      const r = radius(t) * grow;
      return project(Math.cos(t) * r, Math.sin(t) * r, z);
    });
  b.poly(coast(-22, 1.07), night ? '#7fa0ff14' : '#ffffff55');
  b.poly(coast(-18, 1.02), b.mix('#7a5f4c'));
  b.poly(coast(-9, 1.01), b.mix('#a98a68'));
  b.poly(coast(0, 1), b.mix('#e3cf9c'));
  b.poly(coast(0, 0.94), b.mix('#86b665'));
  // Cada pedaço de chão é claro ou escuro conforme a encosta.
  const S = 0.34;
  for (let s = -23; s < 23; s += S)
    for (let u = -11.5; u < 11.5; u += S) {
      const v = s - u;
      const cu = u + S / 2;
      const cv = v + S / 2;
      if (Math.hypot(cu, cv) > radius(Math.atan2(cv, cu)) * 0.92) continue;
      const z = height(cu, cv);
      const slope =
        (height(cu - 0.3, cv) - height(cu + 0.3, cv)) * 0.5 +
        (height(cu, cv - 0.3) - height(cu, cv + 0.3)) * 0.2;
      const noise =
        Math.sin(cu * 1.7 + cv * 0.9) * 0.03 +
        Math.sin(cu * 0.6 - cv * 2.1) * 0.035;
      if (z < 0.6 && Math.abs(slope) < 0.4 && Math.abs(noise) < 0.025) continue;
      const shade = Math.max(-0.22, Math.min(0.22, slope * 0.07));
      const color = b.mix('#86b665', 1 + noise - shade + z * 0.0022);
      b.poly(
        [
          project(u, v),
          project(u + S, v),
          project(u + S, v + S),
          project(u, v + S),
        ],
        color,
        color,
      );
    }
  b.path(RIVER, 22, b.mix('#d9c795'));
  b.path(RIVER, 15, b.mix('#4ea3c9', night ? 1.1 : 1));
  b.path(RIVER.slice(3, -3), 3, night ? '#9db8ff55' : '#d8f3ff99');
}

function streets(b, roads) {
  for (const r of roads) b.path(r.points, 9, b.mix('#cdbb95'));
  for (const r of roads) b.path(r.points, 6, b.mix('#8d8783'));
  // Pontes onde a rua cruza o rio.
  for (const r of roads) {
    const over = r.points.filter(([u, v]) => distance(u, v, RIVER) < 0.6);
    if (over.length < 2) continue;
    b.path(over, 9, b.mix('#7a5a40'));
    b.path(over, 6, b.mix('#c99a6c'));
  }
  b.oval(...project(...PLAZA), 27, 13.5, b.mix('#d8c6a2'));
}

// Prédio virado para o ângulo da rua. Telhado nulo vira laje.
function building(b, night, lights, seed, at, color, roof, z) {
  const { u, v, ang, w, d, h } = at;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const corners = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ].map(([x, y]) => [u + x * c - y * s, v + x * s + y * c]);
  const window = random(seed);
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4];
    const nx = q[1] - p[1];
    const ny = p[0] - q[0];
    if (nx + ny <= 0) return;
    const lit = 0.66 + 0.3 * Math.max(0, ny / Math.hypot(nx, ny));
    b.poly(
      [
        project(...p, z),
        project(...q, z),
        project(...q, z + h),
        project(...p, z + h),
      ],
      b.mix(color, lit),
    );
    const across = Math.max(
      1,
      Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.42),
    );
    const along = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let f = 4; f + 4 < h; f += 8)
      for (let j = 0; j < across; j++) {
        const one = project(...along((j + 0.28) / across), z + f);
        const two = project(...along((j + 0.72) / across), z + f);
        const on = night && window() < 0.6;
        b.poly(
          [one, two, [two[0], two[1] - 4.4], [one[0], one[1] - 4.4]],
          on ? '#ffd27a' : night ? '#181432' : '#54728f',
        );
        if (on && window() < 0.14) lights.push([...one, 11, '255,190,100']);
      }
  });
  const top = corners.map((p) => project(...p, z + h));
  if (!roof) {
    b.poly(top, b.mix(color, 1.1));
    const inner = corners.map(([x, y]) =>
      project(u + (x - u) * 0.6, v + (y - v) * 0.6, z + h),
    );
    b.poly(inner, b.mix(color, 0.9));
    return;
  }
  const long = w >= d;
  const middle = (i, j) => [
    (corners[i][0] + corners[j][0]) / 2,
    (corners[i][1] + corners[j][1]) / 2,
  ];
  const rise = h < 20 ? 7 : 9;
  const A = project(...(long ? middle(0, 3) : middle(0, 1)), z + h + rise);
  const B = project(...(long ? middle(1, 2) : middle(3, 2)), z + h + rise);
  const ends = long
    ? [
        [top[0], A, top[3]],
        [top[1], B, top[2]],
      ]
    : [
        [top[0], A, top[1]],
        [top[3], B, top[2]],
      ];
  const sides = long
    ? [
        [top[0], top[1], B, A],
        [top[3], top[2], B, A],
      ]
    : [
        [top[0], top[3], B, A],
        [top[1], top[2], B, A],
      ];
  ends.forEach((t, i) => b.poly(t, b.mix(color, i ? 0.8 : 0.6)));
  sides.forEach((q, i) =>
    b.poly(q, b.mix(roof, i ? 1.08 : 0.78), b.mix(roof, 0.6)),
  );
}

function tree(b, night, u, v, s, color) {
  const [x, y] = project(u, v);
  b.oval(x + 6 * s, y + 1, 8 * s, 3 * s, night ? '#0004' : '#22332233');
  b.line([x, y], [x, y - 7 * s], b.mix('#6b4a3a'), 2);
  if (color === 'pine') {
    for (let i = 0; i < 3; i++)
      b.poly(
        [
          [x - (6 - i * 1.4) * s, y - (5 + i * 4) * s],
          [x, y - (14 + i * 4) * s],
          [x + (6 - i * 1.4) * s, y - (5 + i * 4) * s],
        ],
        b.mix('#2f6e4e', 0.9 + i * 0.12),
      );
    return;
  }
  b.dot(x, y - 10 * s, 5.4 * s, b.mix(color, 0.86));
  b.dot(x - 3 * s, y - 8 * s, 3.8 * s, b.mix(color, 0.74));
  b.dot(x + 2.6 * s, y - 11 * s, 4 * s, b.mix(color, 1.02));
  b.dot(x - s, y - 13 * s, 3 * s, b.mix(color, 1.16));
}

// Bosques que dão lugar às casas e ruas conforme a cidade cresce.
function woods(b, night, map, add) {
  const next = random(911);
  const taken = [...map.houses, ...map.specials, ...map.sites];
  const free = (u, v) =>
    Math.hypot(u, v) < radius(Math.atan2(v, u)) * 0.9 &&
    distance(u, v, RIVER) > 0.75 &&
    !map.roads.some((r) => distance(u, v, r.points) < 0.4) &&
    !taken.some((p) => Math.hypot(p.u - u, p.v - v) < 0.8) &&
    Math.hypot(u - PLAZA[0], v - PLAZA[1]) > 1.1;
  for (let c = 0; c < 95; c++) {
    const cu = next() * 21 - 10.5;
    const cv = next() * 21 - 10.5;
    const pine = height(cu, cv) > 8;
    const pink = next() < 0.12;
    const count = 2 + Math.floor(next() * 6);
    const color = pine
      ? 'pine'
      : pink
        ? '#ef9fbc'
        : ['#4f9e5c', '#6aae54', '#3f8a62'][count % 3];
    for (let i = 0; i < count; i++) {
      const u = cu + (next() - 0.5) * 1.7;
      const v = cv + (next() - 0.5) * 1.7;
      const s = 0.6 + next() * 0.55;
      if (free(u, v)) add(u, v, () => tree(b, night, u, v, s, color));
    }
  }
}

function ferris(b, night, lights, u, v) {
  const [x, y] = project(u, v, height(u, v) + 40);
  b.line([x, y], [x - 14, y + 40], b.mix('#f2eee8'), 2.5);
  b.line([x, y], [x + 14, y + 40], b.mix('#f2eee8'), 2.5);
  for (let i = 0; i < 10; i++) {
    const t = i * 0.628;
    const p = [x + 27 * Math.cos(t), y + 27 * Math.sin(t)];
    const next = t + 0.628;
    b.line([x, y], p, b.mix('#ffcf5a', 1, 30));
    b.line(
      p,
      [x + 27 * Math.cos(next), y + 27 * Math.sin(next)],
      b.mix('#ffcf5a', 1, 30),
      2.5,
    );
    const color = ['#ff5c8d', '#6fd3ff', '#ffb04d', '#9be06a'][i % 4];
    b.dot(...p, 3.6, b.mix(color, 1.1, 30));
    if (night) lights.push([...p, 9, '255,200,140']);
  }
}

// O prédio especial de cada bairro completo.
function special(b, night, lights, at) {
  const { u, v, district } = at;
  const z = height(u, v);
  const [wall, roof] = LOOK[district];
  const block = (w, d, h, color, top, up = 0, ang = 0.3) =>
    building(
      b,
      night,
      lights,
      977 + up,
      { u, v, ang, w, d, h },
      color,
      top,
      z + up,
    );
  if (district === 'comedia') return ferris(b, night, lights, u, v);
  if (district === 'historico') {
    block(0.8, 0.7, 18, '#c96a50', '#2f6b62');
    block(0.55, 0.48, 16, '#c96a50', '#2f6b62', 22);
    block(0.32, 0.28, 13, '#c96a50', '#2f6b62', 42);
  } else if (district === 'misterio') {
    block(0.5, 0.45, 54, wall, null);
    block(0.16, 0.16, 14, '#eef0f8', null, 54);
    const [x, y] = project(u, v, z + 72);
    b.dot(x - 4, y, 2.8, '#ff4d4d');
    b.dot(x + 4, y, 2.8, '#4d8dff');
    lights.push([x, y, 20, '120,140,255']);
  } else if (district === 'romance') {
    block(0.6, 0.55, 34, wall, roof);
    const [x, y] = project(u, v, z + 62);
    const g = b.context;
    g.fillStyle = b.mix('#ff4f86', 1, 40);
    g.beginPath();
    g.moveTo(x, y + 9);
    g.bezierCurveTo(x - 17, y - 4, x - 6, y - 15, x, y - 5);
    g.bezierCurveTo(x + 6, y - 15, x + 17, y - 4, x, y + 9);
    g.fill();
    if (night) lights.push([x, y, 30, '255,90,140']);
  } else {
    block(0.45, 0.45, 52, wall, roof ?? '#2c6d82');
    if (district === 'terror') {
      block(0.2, 0.2, 68, wall, roof);
    } else if (district === 'hospital') {
      const [x, y] = project(u, v, z + 68);
      b.context.fillStyle = '#e23b4e';
      b.context.fillRect(x - 3, y - 9, 6, 18);
      b.context.fillRect(x - 9, y - 3, 18, 6);
    } else {
      const [x, y] = project(u, v, z + 66);
      b.line([x, y + 8], [x, y - 14], '#e8edf5', 1.5);
      b.poly(
        [
          [x, y - 14],
          [x + 15, y - 9],
          [x, y - 4],
        ],
        b.mix('#ffb04d', 1.1, 30),
      );
    }
  }
}

// Fio de lanternas entre dois postes: uma por título com nota 9 ou mais.
function lanterns(b, night, lights, u, v, count) {
  const [x, y] = project(u, v);
  for (const side of [-28, 28])
    b.line([x + side, y], [x + side, y - 24], '#776', 1.4);
  b.line([x - 28, y - 23], [x + 28, y - 23], '#ffffff88');
  for (let i = 0; i < count; i++) {
    const lx = x - 22 + i * 7.3;
    b.oval(lx, y - 19, 2.6, 3.4, i % 2 ? '#ff5c8d' : '#ff9d5c');
    if (night) lights.push([lx, y - 19, 8, '255,120,120']);
  }
}

// Canteiros dos bairros que já não têm onde construir.
function garden(b, u, v, flowers) {
  const next = random(5 + Math.round(u * 31 + v * 57));
  for (let i = 0; i < flowers; i++) {
    const a = next() * 6.283;
    const d = 0.3 + next() * 2.4;
    const [x, y] = project(u + Math.cos(a) * d, v + Math.sin(a) * d);
    b.dot(x, y, 1.6, ['#ff5c8d', '#ffd24a', '#ffffff', '#b07cff'][i % 4]);
  }
}

function lamp(b, night, lights, u, v) {
  const [x, y] = project(u, v);
  b.line([x, y], [x, y - 12], '#667', 1.4);
  b.dot(x, y - 13, 1.8, night ? '#ffe9a0' : '#dde');
  if (!night) return;
  lights.push([x, y - 11, 19, '255,200,110']);
  b.oval(x, y, 11, 4.5, '#ffd07722');
}

// Desenha tudo que não se mexe. Devolve onde há prédios, para os moradores.
export function paintStill(g, city, map, night) {
  const b = brush(g, night);
  b.context = g;
  const lights = [];
  const boxes = [];
  land(g, b, night);
  streets(b, map.roads);
  for (const g2 of map.gardens) garden(b, ...CENTERS[g2.district], g2.flowers);

  const things = [];
  const add = (u, v, draw) => things.push({ depth: u + v, draw });
  add(...PLAZA, () => {
    const [x, y] = project(...PLAZA);
    b.oval(x, y, 13, 6.5, b.mix('#e9e4da'));
    b.oval(x, y - 1, 10, 4.8, b.mix('#5bb6dd', 1.1));
    b.line([x, y - 1], [x, y - 11], night ? '#cfe' : '#fff', 2);
    b.dot(x, y - 12, 3, '#e6f8ffcc');
  });
  map.houses.forEach((house) =>
    add(house.u, house.v, () => {
      const [wall, roof] = LOOK[house.district];
      const h = house.h + house.floors * 8;
      const z = height(house.u, house.v);
      const [x, y] = project(house.u, house.v, z);
      boxes.push({ x, y, w: 9, h: h + 12, depth: house.u + house.v });
      b.oval(x + 9, y + 1, 14, 5.5, night ? '#0004' : '#22331f33');
      const tone =
        '#' +
        channels(wall)
          .map((c) => Math.round(Math.min(255, c * house.tone)))
          .map((c) => c.toString(16).padStart(2, '0'))
          .join('');
      building(b, night, lights, house.seed, { ...house, h }, tone, roof, z);
      if (house.district === 'hospital' && house.first) {
        const [cx, cy] = project(house.u, house.v, z + h + 9);
        g.fillStyle = '#e23b4e';
        g.fillRect(cx - 1.8, cy - 5.5, 3.6, 11);
        g.fillRect(cx - 5.5, cy - 1.8, 11, 3.6);
      }
    }),
  );
  for (const at of map.specials)
    add(at.u, at.v, () => {
      const [x, y] = project(at.u, at.v);
      boxes.push({ x, y, w: 22, h: 68, depth: at.u + at.v });
      special(b, night, lights, at);
    });
  // Obra: um andaime onde a série em andamento vai virar casa.
  for (const { u, v } of map.sites)
    add(u, v, () => {
      const [x, y] = project(u, v);
      const wood = b.mix('#c9a36a', 1.1);
      for (const dx of [-7, 0, 7])
        b.line([x + dx, y], [x + dx, y - 17], wood, 1.5);
      for (const dy of [6, 12, 17])
        b.line([x - 8, y - dy], [x + 8, y - dy], wood, 1.5);
    });
  woods(b, night, map, add);
  for (const road of map.roads)
    for (let i = 5; i < road.points.length; i += 11) {
      const [u, v] = road.points[i];
      add(u + 0.35, v, () => lamp(b, night, lights, u + 0.35, v));
    }
  for (const d of city.districts) {
    const count = Math.min(7, d.lanterns);
    if (!count) continue;
    const [u, v] = CENTERS[d.id];
    add(u, v, () => lanterns(b, night, lights, u, v, count));
  }
  things.sort((a, z) => a.depth - z.depth).forEach((t) => t.draw());

  if (night) {
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, color] of lights) {
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(${color},.24)`);
      glow.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    g.globalCompositeOperation = 'source-over';
  } else {
    const warm = g.createLinearGradient(WIDTH, 0, 0, HEIGHT);
    warm.addColorStop(0, '#ffd28a33');
    warm.addColorStop(0.6, '#ffd28a00');
    g.fillStyle = warm;
    g.fillRect(0, 0, WIDTH, HEIGHT);
  }
  return boxes;
}

// Moradores: cada um vai e volta numa rua. Crescem com a cidade, até 40.
export function residents(total, roads) {
  if (!total || !roads.length) return [];
  // Semente fixa: um título novo traz um morador sem embaralhar os outros.
  const next = random(3);
  return Array.from(
    { length: Math.min(40, 2 + Math.ceil(total / 3)) },
    (_, i) => ({
      road: roads[Math.floor(next() * roads.length)].points,
      start: next() * 2,
      speed: 0.025 + next() * 0.03,
      side: (next() - 0.5) * 0.45,
      color: PEOPLE[i % PEOPLE.length],
    }),
  );
}

// O que se mexe, por cima da imagem parada. seconds fixo = tudo parado.
export function paintMoving(g, map, people, night, seconds, boxes = []) {
  const b = brush(g, night);
  for (const p of people) {
    const t = (p.start + seconds * p.speed) % 2;
    const at = (t > 1 ? 2 - t : t) * (p.road.length - 1);
    const i = Math.min(p.road.length - 2, Math.floor(at));
    const f = at - i;
    const u = p.road[i][0] + (p.road[i + 1][0] - p.road[i][0]) * f + p.side;
    const v = p.road[i][1] + (p.road[i + 1][1] - p.road[i][1]) * f;
    const [x, y] = project(u, v);
    // Quem está atrás de um prédio não aparece por cima do telhado.
    const hidden = boxes.some(
      (o) =>
        o.depth > u + v &&
        Math.abs(x - o.x) < o.w &&
        y - 5 < o.y &&
        y - 5 > o.y - o.h,
    );
    if (hidden) continue;
    b.oval(x + 2, y, 3, 1.2, '#0004');
    b.line([x, y - 3], [x, y - 6], b.mix(p.color, 1, night ? 30 : 0), 3.4);
    b.line([x - 0.8, y], [x - 0.8, y - 2], '#2a2233');
    b.line([x + 0.8, y], [x + 0.8, y - 2], '#2a2233');
    b.dot(x, y - 9, 1.9, b.mix('#f1c7a5', 1, night ? 30 : 0));
    if (night) {
      g.beginPath();
      g.arc(x, y - 11, 5, Math.PI, 0);
      g.fillStyle = b.mix(p.color, 1.25, 30);
      g.fill();
    }
  }
  for (const { u, v } of map.sites) {
    const [x, y] = project(u, v);
    if (Math.floor(seconds * 1.5) % 2 === 0) b.dot(x, y - 21, 3, '#ffd977');
  }
  if (!night) return;
  const next = random(41);
  g.beginPath();
  for (let i = 0; i < 160; i++) {
    const x = next() * (WIDTH + 40);
    const len = 8 + next() * 8;
    const y = (next() * HEIGHT + seconds * (220 + len * 12)) % HEIGHT;
    g.moveTo(x, y);
    g.lineTo(x - len * 0.3, y + len);
  }
  g.strokeStyle = '#bcd0ff4d';
  g.lineWidth = 0.8;
  g.stroke();
}
