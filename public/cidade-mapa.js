// Geografia da cidade, sem tela: ilha, morros, rio, ruas e terrenos.
// Tudo é sorteado com sementes fixas, para nada mudar de lugar quando a
// cidade cresce.

export const random = (seed) => () =>
  (seed = (seed * 16807) % 2147483647) / 2147483647;

// Contorno irregular da ilha: distância do centro em cada direção.
export const radius = (t) =>
  11 +
  0.9 * Math.sin(3 * t + 1) +
  0.6 * Math.sin(5 * t + 4) +
  0.35 * Math.sin(9 * t);

const inland = (u, v) => radius(Math.atan2(v, u)) - Math.hypot(u, v);

const HILLS = [
  [-6, -5, 4.2, 44],
  [-2, -8, 3.2, 30],
  [7, -4, 3, 22],
];

export const height = (u, v) =>
  HILLS.reduce(
    (z, [a, b, r, h]) =>
      z + h * Math.exp((-((u - a) ** 2 + (v - b) ** 2) / (r * r)) * 1.6),
    0,
  ) * Math.max(0, Math.min(1, inland(u, v) / 2.2));

export const RIVER = Array.from({ length: 90 }, (_, i) => {
  const t = i / 89;
  return [
    -2.2 + 2.3 * Math.sin(t * 6.6) + 0.7 * Math.sin(t * 15),
    -11.5 + 23 * t,
  ];
}).filter(([u, v]) => inland(u, v) > -0.2);

export const PLAZA = [2.2, 1.2];

export const CENTERS = {
  romance: [1.6, 1.6],
  comedia: [-5.2, 3.2],
  misterio: [1.2, -4.6],
  historico: [5.6, -2.2],
  terror: [-5.6, -3],
  fantasia: [1, 6.6],
  escola: [6.2, 3],
  hospital: [-6.4, 0.4],
  centro: [2.6, -0.8],
  ficcao: [-4.6, 5.4],
  acao: [4.6, 5.4],
};

// Rua curva de a até b, puxada pelo ponto c.
const curve = (a, c, b) =>
  Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    return [0, 1].map(
      (k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k],
    );
  });

const RING = [
  'terror misterio',
  'misterio historico',
  'historico escola',
  'escola acao',
  'acao fantasia',
  'fantasia ficcao',
  'ficcao comedia',
  'comedia hospital',
  'hospital terror',
];

// Cada rua sabe de quais bairros depende para existir.
export const ROADS = [
  ...Object.entries(CENTERS).map(([id, c], i) => {
    const dx = c[0] - PLAZA[0];
    const dy = c[1] - PLAZA[1];
    const s = i % 2 ? 0.28 : -0.28;
    const bend = [
      (c[0] + PLAZA[0]) / 2 - dy * s,
      (c[1] + PLAZA[1]) / 2 + dx * s,
    ];
    return { ids: [id], points: curve(PLAZA, bend, c) };
  }),
  ...RING.map((pair) => {
    const ids = pair.split(' ');
    const [a, b] = ids.map((id) => CENTERS[id]);
    const bend = [(a[0] + b[0]) * 0.57, (a[1] + b[1]) * 0.57];
    return { ids, points: curve(a, bend, b) };
  }),
];

export const distance = (u, v, points) =>
  points.reduce((m, p) => Math.min(m, Math.hypot(u - p[0], v - p[1])), 99);

export const LOTS_PER_DISTRICT = 18;

// Os terrenos de cada bairro. O primeiro fica guardado para o prédio especial.
export const LOTS = (() => {
  const out = {};
  const taken = [];
  Object.entries(CENTERS).forEach(([id, center], index) => {
    const next = random(31 + index * 97);
    const road = ROADS[index].points;
    const lots = [];
    for (let n = 0; n < 3000 && lots.length < LOTS_PER_DISTRICT; n++) {
      const a = next() * 6.283;
      const d = 0.35 + Math.sqrt(next()) * (1 + n / 500);
      const u = center[0] + Math.cos(a) * d * 1.25;
      const v = center[1] + Math.sin(a) * d * 1.25;
      // O prédio especial é maior e pede mais folga.
      const room = lots.length ? 0.76 : 1.2;
      if (
        inland(u, v) < 1 ||
        distance(u, v, RIVER) < 0.95 ||
        ROADS.some((r) => distance(u, v, r.points) < 0.5) ||
        taken.some(
          (p) => Math.hypot(p.u - u, p.v - v) < Math.max(room, p.room),
        ) ||
        Math.hypot(u - PLAZA[0], v - PLAZA[1]) < 1.2
      )
        continue;
      let near = 0;
      road.forEach((q, i) => {
        if (
          Math.hypot(q[0] - u, q[1] - v) <
          Math.hypot(road[near][0] - u, road[near][1] - v)
        )
          near = i;
      });
      const q = road[near];
      const q2 = road[near ? near - 1 : 1];
      const lot = {
        u,
        v,
        room,
        ang: Math.atan2(q2[1] - q[1], q2[0] - q[0]) + (next() - 0.5) * 0.35,
        w: 0.25 + next() * 0.18,
        d: 0.21 + next() * 0.12,
        h: 10 + next() * 9,
        tone: 0.9 + next() * 0.2,
      };
      taken.push(lot);
      lots.push(lot);
    }
    out[id] = lots;
  });
  return out;
})();

export const MAX_FLOORS = 6;

// O que aparece no mapa: cada título visto ergue uma casa; sem terreno livre,
// vira mais um andar.
export function plan(city, special) {
  const houses = [];
  const specials = [];
  const sites = [];
  const open = new Set();
  for (const district of city.districts) {
    const count = district.seen.length;
    if (!count && !district.watching.length) continue;
    open.add(district.id);
    const [reserved, ...lots] = LOTS[district.id];
    const built = Math.min(count, lots.length);
    for (let i = 0; i < built; i++) {
      const floors = Math.min(
        MAX_FLOORS - 1,
        Math.floor((count - 1 - i) / lots.length),
      );
      houses.push({ ...lots[i], district: district.id, floors, first: !i });
    }
    if (count >= special) specials.push({ ...reserved, district: district.id });
    if (district.watching.length)
      sites.push({ ...(lots[built] ?? reserved), district: district.id });
  }
  const roads = ROADS.filter((r) => r.ids.every((id) => open.has(id)));
  return { houses, specials, sites, roads, open };
}
