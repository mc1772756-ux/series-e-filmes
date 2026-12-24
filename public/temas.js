// Visual por gênero e por estação. Contrato em docs/temas.md.
import { categoriesOf } from './lib.js';

// A ordem decide o tema de um título com várias categorias.
const PRIORITY = [
  ['terror', ['Terror']],
  ['historico', ['História']],
  ['fantasia', ['Fantasia']],
  ['ficcao', ['Ficção científica', 'Sci-Fi & Fantasy']],
  ['misterio', ['Mistério', 'Crime', 'Thriller', 'Vingança']],
  [
    'acao',
    [
      'Ação',
      'Aventura',
      'Action & Adventure',
      'Faroeste',
      'Guerra',
      'War & Politics',
    ],
  ],
  ['comedia', ['Comédia', 'Animação', 'Família', 'Kids', 'Culinária']],
  ['romance', ['Romance']],
];
export const TEMAS = PRIORITY.map(([id]) => id);

export const temaDoGenero = (genero) =>
  PRIORITY.find(([, list]) => list.includes(genero))?.[0] ?? null;

export function temaDe(show) {
  const mine = categoriesOf(show);
  return (
    PRIORITY.find(([, list]) => list.some((g) => mine.has(g)))?.[0] ?? null
  );
}

// Estações do hemisfério sul, pelo mês.
export function estacaoDe(date = new Date()) {
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return 'outono';
  if (month >= 6 && month <= 8) return 'inverno';
  if (month >= 9 && month <= 11) return 'primavera';
  return 'verao';
}
// Dia e noite pelo relógio de Brasília, onde quer que o aparelho esteja.
const brasilia = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  hour: 'numeric',
  hourCycle: 'h23',
});
export const noite = (date = new Date()) => {
  const hour = Number(brasilia.format(date));
  return hour >= 18 || hour < 6;
};

// A aparência de Ajustes pede fundo por gênero? E por estação? Telas com tema de título consultam antes.
export const porGenero = (
  aparencia = document.documentElement.dataset.aparencia,
) => aparencia === 'genero' || aparencia === 'ambos';
export const porEstacao = (
  aparencia = document.documentElement.dataset.aparencia,
) => aparencia === 'estacoes' || aparencia === 'ambos';

// Desenhos próprios. "chao" acompanha a largura da tela (600x200); "ceu" fica no canto (300x300).
// 'sil' e 'sil2' são as cores das silhuetas, definidas por tema e modo em temas.css.
const paint = (fill) =>
  fill.startsWith('sil') ? `class="${fill}"` : `fill="${fill}"`;
const path = (d, fill, extra = '') =>
  `<path d="${d}" ${paint(fill)} ${extra}/>`;
const circle = (x, y, r, fill, extra = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const windows = (list, fill) =>
  list.map(([x, y]) => path(`M${x} ${y}a4 4 0 0 1 8 0v10h-8z`, fill)).join('');
const blossom = (x, y, colors) =>
  [
    [0, 0],
    [13, 5],
    [-12, 8],
    [5, -11],
    [-6, -8],
    [17, -7],
    [-2, 13],
  ]
    .map(([dx, dy], i) => circle(x + dx, y + dy, 7, colors[i % colors.length]))
    .join('');
const branch = (colors) =>
  path(
    'M310 30Q225 55 190 125M250 58q-4 30-40 42M222 88q-30-10-52-4',
    'none',
    'stroke="#4a2430" stroke-width="6" stroke-linecap="round"',
  ) +
  [
    [190, 122],
    [208, 100],
    [172, 84],
    [232, 68],
    [265, 52],
  ]
    .map(([x, y]) => blossom(x, y, colors))
    .join('');
const lanterns = (color) =>
  [
    [150, 60],
    [200, 100],
    [255, 50],
  ]
    .map(
      ([x, y]) =>
        `<path d="M${x} 0V${y}" stroke="#6b4a40"/><ellipse cx="${x}" cy="${y + 15}" rx="12" ry="16" fill="${color}"/>` +
        `<path d="M${x - 6} ${y - 1}h12M${x - 6} ${y + 31}h12" stroke="#f2c14e" stroke-width="4"/>`,
    )
    .join('');
const roof = (x, y, w) =>
  path(
    `M${x - 18} ${y - 6}q28 10 40-16h${w - 44}q12 26 40 16q-14 24-34 22H${x + 16}q-20 2-34-22zM${x + 18} ${y + 16}h${w - 36}V200H${x + 18}z`,
    'sil',
  );
const pine = (x, y, k) =>
  path(
    'M0-90L24-45H10L32-8H18L40 30H-40L-18-8H-32L-10-45H-24z',
    'sil',
    `transform="translate(${x} ${y}) scale(${k})"`,
  );
const skyline = () =>
  [
    [0, 90],
    [45, 130],
    [95, 70],
    [140, 110],
    [190, 150],
    [235, 80],
    [285, 120],
    [335, 95],
    [380, 140],
    [430, 75],
    [475, 115],
    [525, 90],
    [565, 125],
  ]
    .map(
      ([x, h], i) =>
        `<rect x="${x}" y="${200 - h}" width="42" height="${h}" class="sil"/>` +
        (i % 2
          ? `<path d="M${x + 9} ${214 - h}h5v8h-5zM${x + 25} ${240 - h}h5v8h-5zM${x + 12} ${262 - h}h5v8h-5z" fill="#e8c46a"/>`
          : ''),
    )
    .join('');

const SCENES = {
  terror: {
    topo: path(
      'M0 0H600V8C570 10 572 30 564 30S560 10 530 10C500 10 500 20 492 20S486 8 440 8C420 8 420 36 412 36S405 8 350 9C300 10 300 24 292 24S286 9 220 9C190 9 192 32 184 32S176 8 120 10C100 10 98 22 90 22S84 8 40 10C30 10 30 26 23 26S14 9 0 8Z',
      '#8f0a14',
    ),
    ceu:
      circle(215, 120, 46, '#b3101c') +
      [
        [70, 150, 1],
        [120, 110, 0.7],
        [160, 195, 0.8],
      ]
        .map(([x, y, k]) =>
          path(
            'M0 0q8-10 18-4l4-7 4 7q10-6 18 4q-9-3-13 3q-5-5-9 2q-4-7-9-2q-4-6-13-3z',
            '#5a1420',
            `transform="translate(${x} ${y}) scale(${k})"`,
          ),
        )
        .join(''),
    chao:
      path(
        'M0 200v-50l160-12v-48h10v-9h9v9h9v-9h9v9h10v40h40V70h-7l27-52 27 52h-7v60h26v-28h11v12h13v-12h13v12h11v30h26V52h-6l22-48 22 48h-6v86l201 14v48z',
        'sil',
      ) +
      windows(
        [
          [176, 108],
          [260, 90],
          [260, 122],
          [404, 76],
          [404, 112],
          [330, 130],
        ],
        '#ffb13b',
      ),
    particulas: 'pisca',
    cor: '#f3c9c9',
  },
  comedia: {
    ceu:
      circle(225, 90, 36, '#ffd84d') +
      [
        [60, 110, 1],
        [150, 190, 0.7],
      ]
        .map(
          ([x, y, k]) =>
            `<g transform="translate(${x} ${y}) scale(${k})" fill="#cfe8ff">${circle(0, 0, 18, '#cfe8ff')}${circle(22, -8, 23, '#cfe8ff')}${circle(48, 0, 17, '#cfe8ff')}<rect width="48" height="18"/></g>`,
        )
        .join(''),
    chao:
      path('M0 150q150-60 300-18t300-30v98H0z', 'sil2') +
      path('M0 180q180-45 340-5t260-15v40H0z', 'sil'),
    particulas: 'cai',
    cor: '#ff8fab',
    cor2: '#4fc3f7',
  },
  romance: {
    ceu: branch(['#ffc1d6', '#ff9fc0', '#ffe0ea']),
    chao: path('M0 170q150-45 300-10t300-25v65H0z', 'sil'),
    particulas: 'cai',
    cor: '#ffb3cc',
  },
  fantasia: {
    ceu:
      path(
        'M0 170Q90 70 170 150T300 90',
        'none',
        'stroke="#3fd8ab" stroke-width="26" opacity=".45"',
      ) +
      path(
        'M0 215Q110 130 190 195T300 160',
        'none',
        'stroke="#a77bff" stroke-width="20" opacity=".45"',
      ) +
      path('M226 40a34 34 0 1 0 34 52a28 28 0 0 1-34-52z', '#fdf3c0'),
    chao: path(
      'M0 200v-60l110-100 80 75 100-105 120 120 70-60 120 105v25z',
      'sil',
    ),
    particulas: 'pisca',
    cor: '#ffe58a',
  },
  ficcao: {
    ceu:
      circle(215, 110, 38, '#5a45c4') +
      '<ellipse cx="215" cy="110" rx="62" ry="13" fill="none" stroke="#37c8e0" stroke-width="3" transform="rotate(-18 215 110)"/>',
    chao:
      path(
        [60, 82, 112, 150, 198].map((y) => `M0 ${y}H600`).join(''),
        'none',
        'stroke="#d946b8" opacity=".45"',
      ) +
      path(
        Array.from(
          { length: 17 },
          (_, i) => `M300 60L${(i - 8) * 90 + 300} 200`,
        ).join(''),
        'none',
        'stroke="#1fb6d6" opacity=".45"',
      ),
    particulas: 'pisca',
    cor: '#9fe8ff',
  },
  misterio: {
    ceu: circle(220, 100, 30, '#c3ccd6'),
    chao: skyline(),
    particulas: 'chuva',
    cor: '#8fb0d0',
  },
  acao: {
    ceu: path(
      'M40 250L300 70M90 290L300 150M10 190L250 30',
      'none',
      'stroke="#ff9d4d" stroke-width="4" opacity=".5"',
    ),
    chao:
      circle(300, 190, 95, '#f5a623', 'opacity=".35"') +
      path('M0 200v-50l90-85 70 60 95-110 100 125 70-70 175 110v20z', 'sil'),
    particulas: 'sobe',
    cor: '#ffc14d',
  },
  historico: {
    ceu: circle(215, 130, 44, '#f6dfae', 'opacity=".8"') + lanterns('#e0453a'),
    chao:
      path('M0 160l90-75 75 45 100-95 90 80 90-45 155 85v45H0z', 'sil2') +
      roof(130, 140, 150) +
      roof(330, 122, 150) +
      windows(
        [
          [170, 168],
          [230, 168],
          [375, 150],
          [430, 150],
        ],
        '#ffbc62',
      ),
    particulas: 'pisca',
    cor: '#ffdfa0',
  },
  primavera: {
    ceu: branch(['#ffb3cc', '#ffd1e0', '#ff9dbd']),
    chao: path('M0 175q150-50 300-12t300-22v59H0z', 'sil'),
    particulas: 'cai',
    cor: '#ff9dbd',
  },
  verao: {
    ceu: '',
    chao:
      skyline() +
      path('M330 110l-5-75 5-20 5 20-5 75', 'sil') +
      path('M170 160a40 34 0 0 1 80 0z', '#e8b92f') +
      path('M210 158v30q0 8-8 6', 'none', 'stroke="#555" stroke-width="3"'),
    particulas: 'chuva',
    cor: '#7fa8cc',
  },
  outono: {
    ceu: lanterns('#ff6a3d') + branch(['#d9481f', '#f08a24', '#ffb23e']),
    chao: path('M0 165q150-45 300-8t300-25v68H0z', 'sil'),
    particulas: 'cai',
    cor: '#f0932b',
  },
  inverno: {
    ceu: '',
    chao:
      pine(180, 148, 1) +
      pine(420, 140, 1.2) +
      pine(60, 165, 0.8) +
      pine(550, 160, 0.9) +
      path('M0 170q150-55 300-12t300-28v70H0z', 'sil2'),
    particulas: 'neve',
    cor: '#dbe9ff',
  },
};
const PARTICLES = 16;

function scene(id, night) {
  const s = SCENES[id];
  const box = document.createElement('div');
  box.className = `cenario ${s.particulas}${night ? ' noite' : ''}`;
  box.setAttribute('aria-hidden', 'true');
  const svg = (name, view, ratio, body) =>
    body
      ? `<svg class="${name}" viewBox="${view}" preserveAspectRatio="${ratio}">${body}</svg>`
      : '';
  // Só texto fixo deste arquivo, nada vindo de fora.
  box.innerHTML =
    svg('topo', '0 0 600 40', 'xMidYMin slice', s.topo) +
    svg('ceu', '0 0 300 300', 'xMaxYMin meet', s.ceu) +
    // Chão repetido lado a lado: enche a tela larga sem cortar o alto dos desenhos.
    `<div class="chao">${svg('', '0 0 600 200', 'xMidYMax meet', s.chao).repeat(5)}</div>`;
  for (let i = 0; i < PARTICLES; i++) {
    const dot = document.createElement('i');
    // Posições espalhadas e sempre iguais, sem sorteio.
    dot.style.cssText = `left:${(i * 61.8) % 100}%;top:calc(var(--alto, 100vh) * ${((i * 38.2 + 7) % 92) / 100});animation-delay:-${(i * 1.7) % 11}s`;
    dot.style.setProperty('--cor', i % 3 === 0 && s.cor2 ? s.cor2 : s.cor);
    box.append(dot);
  }
  return box;
}

const watched = new WeakSet();
function measure(element) {
  if (watched.has(element) || !globalThis.ResizeObserver) return;
  watched.add(element);
  const root = element === document.documentElement;
  const target = root ? document.querySelector('header') : element;
  if (target)
    new ResizeObserver(() =>
      element.style.setProperty(
        root ? '--topo' : '--alto',
        `${root ? target.offsetHeight : target.clientHeight}px`,
      ),
    ).observe(target);
}

// Põe o tema num elemento (ou no app todo, com document.documentElement). id null remove.
export function aplicarTema(
  element,
  id,
  { cenario = true, date = new Date() } = {},
) {
  const root = document.documentElement;
  const host = element === root ? document.body : element;
  const old = host.querySelector(':scope > .cenario');
  if (!SCENES[id]) {
    delete element.dataset.tema;
    old?.remove();
    return;
  }
  element.dataset.tema = id;
  measure(element);
  const night =
    ['primavera', 'verao', 'outono', 'inverno'].includes(id) && noite(date);
  const key = `${id}|${night}`;
  if (!cenario) old?.remove();
  else if (old?.dataset.key !== key) {
    const next = scene(id, night);
    next.dataset.key = key;
    old?.remove();
    host.prepend(next);
  }
}
