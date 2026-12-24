// Rede de segurança da abertura. Na troca de versão com internet lenta, o
// service worker antigo pode entregar um arquivo velho junto com módulos
// novos, e o app não chega a abrir. Mostra o aviso e reabre assim que a versão
// nova assume; se não der para saber, reabre dando cada vez mais tempo.
// Não importa nada: tem de funcionar quando os módulos do app falham.
const KEY = 'reaberturas';
const WAITS = [5000, 15000, 40000];
const tries = () => Number(sessionStorage.getItem(KEY) ?? 0);
const ready = () => document.documentElement.dataset.ready;
// A versão antiga não marca data-ready: filtro preenchido também é app aberto.
const opened = () => ready() || document.querySelector('#platform option');
const sw = navigator.serviceWorker;
// Sem versão anterior no comando, é a primeira visita, não uma atualização.
const before = sw?.controller;
let registration;
let changed = false; // a versão nova assumiu depois de a página abrir
let waiting = false;
let notice;

// Estilo aqui mesmo: o CSS pode ser o da versão antiga.
function show(
  text = `${before ? 'Atualizando' : 'Abrindo'}… O app abre sozinho.`,
) {
  if (opened()) return;
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'atualizando';
    notice.setAttribute('role', 'status');
    notice.style.cssText =
      'position:fixed;inset:0;z-index:99;display:flex;align-items:center;' +
      'justify-content:center;padding:2rem;text-align:center;' +
      'font:600 1.25rem/1.5 system-ui,sans-serif;' +
      'background:var(--bg,#121015);color:var(--text,#f4f1f6)';
    document.body.append(notice);
  }
  notice.textContent = text;
}
const observer = new MutationObserver(() => {
  if (!opened()) return;
  observer.disconnect();
  notice?.remove();
});
observer.observe(document.documentElement, {
  attributeFilter: ['data-ready'],
  childList: true,
  subtree: true,
});

try {
  if (tries()) show();
} catch {
  /* sem onde contar */
}

// Versão nova baixando: se o app demorar a abrir, explica a espera.
// Pergunta de novo em vez de ouvir 'updatefound', que no Safari às vezes falta.
function watch(left) {
  sw.getRegistration()
    .then((found) => {
      registration = found;
      if (opened()) return;
      // A troca pode terminar entre duas perguntas: aí vale o 'changed'.
      if (changed || found?.installing || found?.waiting) show();
      else if (left) setTimeout(watch, 2000, left - 1);
    })
    .catch(() => {});
}
if (before) setTimeout(watch, 1500, 30);

sw?.addEventListener('controllerchange', () => {
  if (!before) return;
  changed = true;
  if (waiting) location.reload();
  else show();
});

addEventListener(
  'error',
  (event) => {
    // Capa que não carrega não conta: só erro de código, antes de o app abrir.
    const code =
      event instanceof ErrorEvent || event.target?.tagName === 'SCRIPT';
    if (!code || ready() || waiting) return;
    let wait;
    try {
      wait = WAITS[tries()];
      if (!wait) {
        show('Não deu para abrir. Feche o app e abra de novo.');
        return;
      }
      sessionStorage.setItem(KEY, tries() + 1);
    } catch {
      return; // Sem onde contar, reabrir poderia não parar nunca.
    }
    waiting = true;
    show();
    // Com a versão nova ainda baixando, reabrir antes só atrasa a troca.
    if (registration?.installing || registration?.waiting) wait = WAITS.at(-1);
    setTimeout(() => location.reload(), changed ? 0 : wait);
  },
  true,
);

addEventListener('load', () => {
  if (!ready()) return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nada a limpar */
  }
});
