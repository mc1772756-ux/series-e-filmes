// Ajustes da pessoa: instalação, cores, sons e preferências.
import { PLATFORMS } from './titulos.js';

// Aparência escolhida em Ajustes; a primeira, o app como sempre foi, é o padrão.
export const LOOKS = ['normal', 'genero', 'estacoes', 'ambos', 'webtoon'];

export const EFFECTS = ['auto', 'completo', 'leve'];

export const TEXT_SIZES = ['normal', 'grande', 'maior'];

// Passo a passo para quando o navegador não abre a instalação sozinho.
export function installSteps(userAgent, touchPoints = 0) {
  // O iPad se apresenta como Mac; só o toque o diferencia.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && touchPoints > 1);
  if (ios) {
    return [
      'Abra este endereço no Safari.',
      'Toque no botão Compartilhar (quadrado com seta para cima).',
      'Escolha "Adicionar à Tela de Início".',
      'Toque em "Adicionar".',
    ];
  }
  return [
    'Abra este endereço no Chrome.',
    'Toque no menu ⋮ no canto da tela.',
    'Escolha "Instalar app" ou "Adicionar à tela inicial".',
    'Confirme em "Instalar".',
  ];
}

// Dez cores base: [tom para o modo escuro, tom para o modo claro].
export const COLORS = {
  Rosa: ['#ff7aa8', '#b8275f'],
  Vermelho: ['#ff7b72', '#b3261e'],
  Laranja: ['#ffa257', '#9a4a00'],
  Amarelo: ['#f2cc4d', '#765a00'],
  Verde: ['#6fd68a', '#1b6e37'],
  Turquesa: ['#4fd6c8', '#006b62'],
  Azul: ['#6fb1ff', '#1a5fb4'],
  Anil: ['#9fa8ff', '#3f46b8'],
  Roxo: ['#c79bff', '#6f35b0'],
  Cinza: ['#c3c7cf', '#4a505c'],
};

// Sons de bolha: cada uma é um tom curto que desliza de uma frequência (Hz) a outra.
// at e length são em segundos.
export const BUBBLES = {
  tap: [{ from: 380, to: 760, at: 0, length: 0.07 }],
  nav: [{ from: 520, to: 880, at: 0, length: 0.06 }],
  save: [
    { from: 420, to: 820, at: 0, length: 0.08 },
    { from: 620, to: 1240, at: 0.07, length: 0.1 },
  ],
  remove: [
    { from: 640, to: 320, at: 0, length: 0.09 },
    { from: 420, to: 200, at: 0.08, length: 0.12 },
  ],
};

// Estilos visuais; o primeiro é o padrão.
export const STYLES = ['cartoes', 'vitrine', 'romantico'];

export function parsePrefs(saved) {
  const p = saved && typeof saved === 'object' ? saved : {};
  return {
    style: STYLES.includes(p.style) ? p.style : STYLES[0],
    mode: p.mode === 'light' ? 'light' : 'dark',
    color: Object.prototype.hasOwnProperty.call(COLORS, p.color)
      ? p.color
      : 'Rosa',
    sound: p.sound !== false,
    motion: p.motion !== false,
    notices: p.notices !== false,
    doramaOnly: p.doramaOnly === true,
    look: LOOKS.includes(p.look) ? p.look : LOOKS[0],
    effects: EFFECTS.includes(p.effects) ? p.effects : EFFECTS[0],
    textSize: TEXT_SIZES.includes(p.textSize) ? p.textSize : TEXT_SIZES[0],
    contrast: p.contrast === true,
    calm: p.calm === true,
    buttons: p.buttons === true,
    streamings: Array.isArray(p.streamings)
      ? p.streamings.filter((s) =>
          Object.prototype.hasOwnProperty.call(PLATFORMS, s),
        )
      : [],
  };
}
