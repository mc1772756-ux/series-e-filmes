// Título em tela cheia: capa em camadas, cores do pôster e a pergunta da nota.
import { altoContraste, movimentoReduzido } from './acessibilidade.js';
import { parseScore } from './lib.js';
import { coverUrl } from './offline.js';
import { mainColor, shades, tiltFrom } from './cinema-lib.js';

const BIG = 'https://image.tmdb.org/t/p/w500';
const colors = new Map();

function readColor(path) {
  if (!colors.has(path)) {
    colors.set(
      path,
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          [canvas.width, canvas.height] = [32, 48];
          const context = canvas.getContext('2d', { willReadFrequently: true });
          context.drawImage(img, 0, 0, 32, 48);
          try {
            resolve(mainColor(context.getImageData(0, 0, 32, 48).data));
          } catch {
            resolve(null);
          } // servidor não deixou ler: fica a cor do tema
        };
        // Sem internet não guarda a falha: tenta de novo na próxima vez.
        img.onerror = () => {
          colors.delete(path);
          resolve(null);
        };
        img.src = coverUrl(path);
      }),
    );
  }
  return colors.get(path);
}

// Pinta o elemento com a cor do pôster. Sem pôster ou sem cor, vale a do tema.
export async function paintFromPoster(element, path) {
  element.dataset.poster = path ?? '';
  element.style.removeProperty('--accent');
  element.style.removeProperty('--tint');
  if (!path || altoContraste()) return;
  const found = await readColor(path);
  // Outro título pode ter sido aberto enquanto a capa baixava.
  if (!found || element.dataset.poster !== path) return;
  const { accent, tint } = shades(
    found,
    document.documentElement.dataset.mode === 'light',
  );
  // "important" porque os temas por gênero também marcam a cor assim.
  element.style.setProperty('--accent', accent, 'important');
  element.style.setProperty('--tint', tint);
}

// Camadas da capa: fundo desfocado atrás, pôster inteiro na frente.
export function hero(el, show, ...children) {
  const initial = () =>
    el('span', { className: 'initial', textContent: show.title.slice(0, 1) });
  const layer = (className) => {
    const img = el('img', { alt: '', className, crossOrigin: 'anonymous' });
    // Sem internet a capa grande falta: vale a pequena, guardada no aparelho; sem ela, a inicial.
    img.onerror = () => {
      img.onerror = () => {
        if (className === 'front') img.replaceWith(initial());
        else img.remove();
      };
      img.src = coverUrl(show.poster);
    };
    img.src = BIG + show.poster;
    return img;
  };
  return el(
    'div',
    { className: 'hero' },
    el(
      'div',
      { className: 'art' },
      show.poster ? layer('back') : null,
      show.poster ? layer('front') : initial(),
    ),
    el('div', { className: 'over' }, ...children),
  );
}

// "Já vi": pede a nota, com opção de pular. done(nota) devolve false se não salvou.
export function askScore(el, show, done, cancel) {
  const input = el('input', {
    inputMode: 'decimal',
    placeholder: '0 a 10',
    ariaLabel: 'Sua nota, de 0 a 10',
  });
  const status = el('p', { className: 'status', role: 'status' });
  const button = (textContent, onclick) => {
    const b = el('button', { type: 'button', textContent, onclick });
    b.dataset.sound = 'none';
    return b;
  };
  const finish = (value) => {
    if (done(value) === false) {
      status.textContent = 'Não foi salvo.';
      return;
    }
    box.remove();
  };
  const save = () => {
    const value = parseScore(input.value);
    if (value === undefined)
      status.textContent = 'A nota deve ser um número de 0 a 10.';
    else finish(value);
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') save();
  };
  const box = el(
    'div',
    { className: 'ask', role: 'group' },
    el('strong', { textContent: `Que nota você dá para ${show.title}?` }),
    input,
    status,
    button('Salvar nota', save),
    button('Pular a nota', () => finish(null)),
    button('Cancelar', () => {
      box.remove();
      cancel?.();
    }),
  );
  box.setAttribute('aria-label', 'Sua nota');
  return box;
}

// A capa acompanha a inclinação do celular. O CSS move cada camada a partir de --tx e --ty.
let wanted = false;
let listening = false;
let rest = null;

function onTilt(event) {
  if (typeof event.beta !== 'number' || typeof event.gamma !== 'number') return;
  const now = { beta: event.beta, gamma: event.gamma };
  rest ??= now;
  const { x, y } = tiltFrom(rest, now);
  // O descanso segue devagar o jeito de segurar o aparelho.
  rest = {
    beta: rest.beta + (now.beta - rest.beta) * 0.01,
    gamma: rest.gamma + (now.gamma - rest.gamma) * 0.01,
  };
  const style = document.documentElement.style;
  style.setProperty('--tx', x.toFixed(3));
  style.setProperty('--ty', y.toFixed(3));
}

// Chamar a partir de um toque: o iPhone só pergunta pela permissão assim.
export async function startMotion() {
  if (
    !wanted ||
    listening ||
    movimentoReduzido() ||
    !window.DeviceOrientationEvent
  )
    return;
  listening = true;
  const ask = window.DeviceOrientationEvent.requestPermission;
  if (ask) {
    let answer = null;
    try {
      answer = await ask.call(window.DeviceOrientationEvent);
    } catch {
      /* sem toque: tenta no próximo */
    }
    if (answer !== 'granted') {
      listening = false;
      return;
    }
  }
  if (!wanted) {
    listening = false;
    return;
  }
  window.addEventListener('deviceorientation', onTilt);
}

export function setMotion(on) {
  wanted = on;
  if (on) return;
  window.removeEventListener('deviceorientation', onTilt);
  listening = false;
  rest = null;
  document.documentElement.style.removeProperty('--tx');
  document.documentElement.style.removeProperty('--ty');
}
