// O que as opções de acessibilidade mudam e o foco de quem usa teclado ou leitor de tela.

const root = () => document.documentElement;

export const altoContraste = () => root().dataset.contraste !== undefined;

// Vale a opção do app ou a do próprio aparelho.
export const movimentoReduzido = () =>
  root().dataset.calmo !== undefined ||
  matchMedia('(prefers-reduced-motion: reduce)').matches;

// Cor base mais clara no escuro e mais escura no claro, para o alto contraste.
export function reforcar(cor, claro) {
  const [alvo, peso] = claro ? [0, 0.3] : [255, 0.45];
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const n = parseInt(cor.slice(i, i + 2), 16);
        return Math.round(n + (alvo - n) * peso)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

const controles = (box) => [
  ...box.querySelectorAll('button, a[href], input, select'),
];

// Redesenhar um bloco apaga o elemento com foco: devolve-o ao mesmo lugar.
export function manterFoco(box, redesenhar) {
  const at = controles(box).indexOf(document.activeElement);
  redesenhar();
  if (at < 0) return;
  const next = controles(box);
  next[Math.min(at, next.length - 1)]?.focus({ preventScroll: true });
}

export function ligarFoco() {
  // Fechou uma janela e a lista foi redesenhada: volta para o mesmo item.
  let last = null;
  document.addEventListener('focusin', (e) => {
    const box = e.target.closest?.('#list, #shelf, #diary-view');
    if (box) last = { box, at: controles(box).indexOf(e.target) };
  });
  document.addEventListener(
    'close',
    () =>
      setTimeout(() => {
        if (document.querySelector('dialog[open]') || !last) return;
        if (document.activeElement !== document.body) return;
        const next = controles(last.box);
        next[Math.min(last.at, next.length - 1)]?.focus({
          preventScroll: true,
        });
      }),
    true,
  );
  // A janela do título serve a várias telas: o nome dela é o do título mostrado.
  const detail = document.querySelector('#detail');
  new MutationObserver(() => {
    const heading = detail.querySelector('h2')?.textContent;
    if (heading) detail.setAttribute('aria-label', heading);
  }).observe(detail, { childList: true, subtree: true });
}
