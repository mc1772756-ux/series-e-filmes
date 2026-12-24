// Modo webtoon: a Pipoca, personagem original do app, e o que ela fala.
const INK = '#17111c';
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const line = (d, width = 3.5) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round"/>`;

const FACES = {
  happy:
    dot(38, 66, 4.5) +
    dot(62, 66, 4.5) +
    `<path d="M40 77q10 13 20 0z" fill="${INK}"/>`,
  love:
    [38, 62]
      .map(
        (x) =>
          `<path d="M${x} 72c-12-7-9-16-3-14q3 1 3 4q0-3 3-4c6-2 9 7-3 14z" fill="#e0245e"/>`,
      )
      .join('') + `<path d="M38 77q12 18 24 0z" fill="${INK}"/>`,
  think:
    line('M32 66h12') +
    dot(62, 64, 4.5) +
    line('M55 55l14-4', 3) +
    line('M42 81q8-4 16 1'),
  sad:
    dot(38, 68, 4) +
    dot(62, 68, 4) +
    `<path d="M36 74q-7 11 0 13q7-2 0-13zM66 74q-7 11 0 13q7-2 0-13z" fill="#6fb1ff" stroke="${INK}" stroke-width="1.5"/>` +
    line('M41 85q9-10 18 0'),
};

export function pipocaSVG(mood) {
  const corn = [
    [26, 36, 13],
    [42, 24, 15],
    [62, 26, 14],
    [76, 37, 12],
    [52, 38, 14],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 112" aria-hidden="true">` +
    `<g stroke="${INK}" stroke-width="3" fill="#fff3c4">${corn}</g>` +
    `<path d="M18 44h64l-9 62H27z" fill="#fff" stroke="${INK}" stroke-width="3.5"/>` +
    `<path d="M22 46l6 58h8l-3-58zM67 46l-3 58h8l6-58z" style="fill: var(--accent)"/>` +
    `${FACES[mood] ?? FACES.happy}</svg>`
  );
}

// Humor e fala para a nota dada (0 a 10).
export function reaction(score) {
  if (typeof score !== 'number')
    return { mood: 'happy', text: 'E aí, que nota você dá?' };
  if (score >= 9) return { mood: 'love', text: 'AMEI também! 💕' };
  if (score >= 7) return { mood: 'happy', text: 'Boa escolha!' };
  if (score >= 5) return { mood: 'think', text: 'Hmm… deu pro gasto?' };
  return { mood: 'sad', text: 'Ah, que pena…' };
}

// Fala do topo de cada aba.
export function tabLine(tab, { news = 0, watched = 0, wished = 0 } = {}) {
  if (tab === 'foryou') return 'Separei estas pra você!';
  if (tab === 'wishlist')
    return wished ? 'Qual vai ser o próximo?' : 'Sua lista está esperando.';
  if (tab === 'watched')
    return watched ? `Você já viu ${watched}!` : 'Nada por aqui ainda.';
  if (tab === 'diary')
    return news
      ? `Tem episódio novo em ${news === 1 ? '1 série' : `${news} séries`}!`
      : 'Onde você parou?';
  if (tab === 'settings') return 'Deixe do seu jeito!';
  return 'O que vamos ver hoje?';
}

// Desenho + balão, montados dentro de um elemento .guide.
export function paintGuide(box, { mood, text }) {
  const svg = new DOMParser().parseFromString(
    pipocaSVG(mood),
    'image/svg+xml',
  ).documentElement;
  const balloon = document.createElement('p');
  balloon.className = 'balloon';
  balloon.textContent = text;
  box.replaceChildren(document.importNode(svg, true), balloon);
}
