// Temas por gênero e estação: qual vale agora e como aplicar.
import { altoContraste } from './acessibilidade.js';
import { categoriesOf } from './lib.js';
import { SCENES } from './temas-cenas.js';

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
  // No alto contraste não há desenho nem cores de tema.
  if (!SCENES[id] || altoContraste()) {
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
