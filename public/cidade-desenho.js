// Monta a Cidade das Histórias: posição dos bairros e placas.
import { LOOK } from './cidade-bairros.js';
import {
  HH,
  HW,
  svg,
  poly,
  rect,
  text,
  lamp,
  box,
  roof,
  LIT,
  circle,
  path,
  SKY,
  tree,
} from './cidade-svg.js';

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

