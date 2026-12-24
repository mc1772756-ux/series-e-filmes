// Guia dos doramas: o botão perto da frase do dia e a janela com as curiosidades.
import { readDataJson } from '../dados.js';
import { guideGroups, sourceHost } from '../lib/guia.js';
import { $, el } from './base.js';
import { prefs, tab } from './estado.js';

const FILE = 'guia.json';
// Fora de "Só doramas" o arquivo não precisa ser baixado.
export const spareGuide = (name) => name === FILE && !prefs.doramaOnly;

let fetched = false;
// Guarda o arquivo assim que o botão aparece, para abrir também sem internet.
async function keepGuide() {
  if (fetched) return;
  fetched = true;
  fetched = Boolean(await readDataJson(FILE));
}

export function paintGuideButton() {
  const button = $('#guide-open');
  button.hidden =
    tab !== 'all' || !prefs.doramaOnly || Boolean($('#query').value.trim());
  if (!button.hidden) keepGuide();
}

function source(item, url) {
  const host = sourceHost(url);
  if (!host) return null;
  const link = el('a', {
    href: url,
    textContent: `Fonte: ${host}`,
    target: '_blank',
    rel: 'noopener',
  });
  link.setAttribute(
    'aria-label',
    `Fonte de ${item.titulo}: ${host}, abre em outra aba`,
  );
  return link;
}

function entry(item) {
  return el(
    'article',
    {},
    el('h3', { textContent: item.titulo }),
    item.coreano
      ? el('p', {
          className: 'kguide-korean',
          textContent: item.coreano,
          lang: 'ko',
        })
      : null,
    item.coreano && item.leitura
      ? el('p', {
          className: 'small',
          textContent: `Leitura: ${item.leitura}`,
        })
      : null,
    el('p', { textContent: item.texto }),
    el(
      'p',
      { className: 'kguide-sources small' },
      ...(Array.isArray(item.fontes) ? item.fontes : []).map((url) =>
        source(item, url),
      ),
    ),
  );
}

async function openGuide() {
  const dialog = $('#detail');
  const close = el('button', {
    type: 'button',
    textContent: '✕',
    ariaLabel: 'Fechar',
    onclick: () => dialog.close(),
  });
  const status = el('p', {
    className: 'status',
    role: 'status',
    textContent: 'Abrindo o guia…',
  });
  const box = el('div', { className: 'kguide' }, status);
  const bar = el(
    'div',
    { className: 'retro-bar' },
    el('h2', { textContent: 'Guia dos doramas' }),
    close,
  );
  dialog.replaceChildren(bar, box);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const groups = guideGroups(await readDataJson(FILE));
  // Fechou ou abriu outra janela enquanto carregava.
  if (!box.isConnected) return;
  if (!groups.length) {
    status.textContent =
      'Não foi possível abrir o guia. Conecte à internet e tente de novo.';
    return;
  }
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  status.textContent = `${total} curiosidades sobre a Coreia, sem spoiler. Toque em um assunto.`;
  box.append(
    ...groups.map((g) =>
      el(
        'details',
        {},
        el('summary', { textContent: `${g.name} (${g.items.length})` }),
        ...g.items.map(entry),
      ),
    ),
  );
}

export function ligarGuia() {
  $('#guide-open').onclick = openGuide;
}
