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
  romance: [-0.8, 2.3],
  comedia: [-7.1, 0.9],
  misterio: [3.6, -6.4],
  historico: [7.8, -3.5],
  terror: [-3, -3.4],
  fantasia: [1.2, 7.2],
  escola: [6.5, 1.2],
  hospital: [-7, -0.7],
  centro: [4.7, -3.4],
  ficcao: [-6.8, 5.9],
  acao: [3.4, 4.7],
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

const near = (u, v, p) => (u - p[0]) ** 2 + (v - p[1]) ** 2;

export const distance = (u, v, points) => {
  let best = 1e4;
  for (const p of points) best = Math.min(best, near(u, v, p));
  return Math.sqrt(best);
};

const wet = (points) =>
  points.filter(([u, v]) => distance(u, v, RIVER) < 0.55).length;

// Das três curvas possíveis, a que molha menos: a rua cruza o rio, não o segue.
function dryest(a, b, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return [bend, 0, -bend, bend * 2, -bend * 2]
    .map((s) =>
      curve(a, [(a[0] + b[0]) / 2 - dy * s, (a[1] + b[1]) / 2 + dx * s], b),
    )
    .reduce((best, c) => (wet(c) < wet(best) ? c : best));
}

// Cada rua sabe de quais bairros depende para existir.
export const ROADS = [
  ...Object.entries(CENTERS).map(([id, c], i) => ({
    ids: [id],
    points: dryest(PLAZA, c, i % 2 ? 0.28 : -0.28),
  })),
  ...RING.map((pair) => {
    const ids = pair.split(' ');
    const [a, b] = ids.map((id) => CENTERS[id]);
    return { ids, points: dryest(a, b, 0.14) };
  }),
];

// Por bairro: um terreno do prédio especial, um da obra e os das casas.
export const LOTS_PER_DISTRICT = 19;
const REACH = 3.4;

let lots = null;

// Os terrenos, sorteados uma vez, só quando a cidade é aberta. Um bairro pega um
// de cada vez, e só onde o centro dele é o mais próximo.
export function districtLots() {
  if (lots) return lots;
  const ids = Object.keys(CENTERS);
  const next = ids.map((_, i) => random(31 + i * 97));
  const out = Object.fromEntries(ids.map((id) => [id, []]));
  const taken = [];
  const onRoad = (u, v) =>
    ROADS.some((r) => r.points.some((p) => near(u, v, p) < 0.2));
  const place = (id, i) => {
    const center = CENTERS[id];
    const list = out[id];
    const road = ROADS[i].points;
    // O prédio especial é maior e pede mais folga.
    const room = list.length ? 0.72 : 1.1;
    for (let n = 0; n < 700; n++) {
      const a = next[i]() * 6.283;
      const spread = Math.min(REACH, 1.2 + n / 150);
      const d = Math.min(REACH, 0.3 + Math.sqrt(next[i]()) * spread);
      const u = center[0] + Math.cos(a) * d;
      const v = center[1] + Math.sin(a) * d;
      const mine = near(u, v, center);
      if (
        inland(u, v) < 0.9 ||
        ids.some((other) => near(u, v, CENTERS[other]) < mine) ||
        near(u, v, PLAZA) < 1.2 ||
        taken.some(
          (p) => near(u, v, [p.u, p.v]) < Math.max(room, p.room) ** 2,
        ) ||
        distance(u, v, RIVER) < 0.85 ||
        onRoad(u, v)
      )
        continue;
      let k = 0;
      road.forEach((q, j) => {
        if (near(u, v, q) < near(u, v, road[k])) k = j;
      });
      const q = road[k];
      const q2 = road[k ? k - 1 : 1];
      const lot = {
        u,
        v,
        room,
        seed: 101 + i * 50 + list.length,
        ang: Math.atan2(q2[1] - q[1], q2[0] - q[0]) + (next[i]() - 0.5) * 0.35,
        w: 0.23 + next[i]() * 0.16,
        d: 0.2 + next[i]() * 0.11,
        h: 10 + next[i]() * 9,
        tone: 0.9 + next[i]() * 0.2,
      };
      taken.push(lot);
      list.push(lot);
      return;
    }
  };
  for (let turn = 0; turn < LOTS_PER_DISTRICT; turn++)
    ids.forEach((id, i) => {
      if (out[id].length === turn) place(id, i);
    });
  lots = out;
  return lots;
}

export const MAX_FLOORS = 6;
export const MAX_FLOWERS = 120;

// O que aparece no mapa: cada título visto ergue uma casa; sem terreno livre,
// vira mais um andar.
export function plan(city, special) {
  const houses = [];
  const specials = [];
  const sites = [];
  const gardens = [];
  const open = new Set();
  for (const district of city.districts) {
    const count = district.seen.length;
    if (!count && !district.watching.length) continue;
    open.add(district.id);
    const [reserved, site, ...free] = districtLots()[district.id];
    const built = Math.min(count, free.length);
    for (let i = 0; i < built; i++) {
      const floors = Math.min(
        MAX_FLOORS - 1,
        Math.floor((count - 1 - i) / free.length),
      );
      houses.push({ ...free[i], district: district.id, floors, first: !i });
    }
    // Com todos os andares prontos, cada título novo planta um canteiro.
    const extra = count - free.length * MAX_FLOORS;
    if (extra > 0)
      gardens.push({
        district: district.id,
        flowers: Math.min(MAX_FLOWERS, extra),
      });
    if (count >= special) specials.push({ ...reserved, district: district.id });
    if (district.watching.length)
      sites.push({ ...site, district: district.id });
  }
  const roads = ROADS.filter((r) => r.ids.every((id) => open.has(id)));
  return { houses, specials, sites, gardens, roads, open };
}
