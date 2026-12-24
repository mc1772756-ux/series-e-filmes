// Rede de segurança da abertura. Na troca de versão com internet lenta, o
// service worker antigo pode entregar um arquivo velho junto com módulos
// novos, e o app não chega a abrir. Reabre, dando cada vez mais tempo para o
// download terminar.
const KEY = 'reaberturas';
const WAITS = [5000, 15000, 40000];
const tries = () => Number(sessionStorage.getItem(KEY) ?? 0);
let waiting = false;

addEventListener(
  'error',
  (event) => {
    // Capa que não carrega não conta: só erro de código, antes de o app abrir.
    const code =
      event instanceof ErrorEvent || event.target?.tagName === 'SCRIPT';
    if (!code || document.documentElement.dataset.ready || waiting) return;
    let wait;
    try {
      wait = WAITS[tries()];
      if (!wait) return;
      sessionStorage.setItem(KEY, tries() + 1);
    } catch {
      return; // Sem onde contar, reabrir poderia não parar nunca.
    }
    waiting = true;
    setTimeout(() => location.reload(), wait);
  },
  true,
);

addEventListener('load', () => {
  if (!document.documentElement.dataset.ready) return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nada a limpar */
  }
});
