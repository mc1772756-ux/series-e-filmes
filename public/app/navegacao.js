// Abas, filtros, botões da tela inicial e instalação.
import { cleanDismissed, parsePrefs, installSteps } from '../lib.js';
import { openMarathon } from '../marathon.js';
import { openRetro } from '../retro-view.js';
import { showPrefs } from './ajustes.js';
import { applyLook, applyName } from './aparencia.js';
import { $, load, el, PAGE, save } from './base.js';
import { describe } from './busca-descricao.js';
import { forget, allShows } from './catalogo.js';
import { openEditor } from './editor.js';
import {
  trocarWatched,
  trocarCustom,
  trocarWishlist,
  trocarDismissed,
  trocarPrefs,
  trocarTab,
  tab,
  trocarLimit,
  watched,
  prefs,
  limit,
} from './estado.js';
import {
  openCity,
  diary,
  shelf,
  medalsScreen,
  themeLists,
} from './partes.js';
import { addCast } from './elenco.js';
import { changed, render, GROUPS } from './tela.js';

let installPrompt = null;
// Última seção aberta em cada aba com seções.
const last = { inicio: 'all', minha: 'wishlist' };
const installed = () =>
  matchMedia('(display-mode: standalone)').matches ||
  navigator.standalone === true;

export function ligarNavegacao() {
  $('#install').hidden = installed();
  // O Chrome avisa quando dá para instalar direto; o Safari não tem esse aviso.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    $('#install').hidden = true;
  });
  $('#install').onclick = async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null; // cada aviso só pode ser usado uma vez
      await prompt.prompt();
      return;
    }
    const dialog = $('#detail');
    dialog.replaceChildren(
      el('h2', { textContent: 'Instalar no celular' }),
      el(
        'ol',
        {},
        ...installSteps(navigator.userAgent, navigator.maxTouchPoints).map(
          (t) => el('li', { textContent: t }),
        ),
      ),
      el('button', {
        type: 'button',
        textContent: 'Fechar',
        onclick: () => dialog.close(),
      }),
    );
    dialog.showModal();
  };
  for (const button of document.querySelectorAll(
    '[data-tab], nav [data-group]',
  )) {
    button.onclick = () => {
      const { group, tab: wanted } = button.dataset;
      trocarTab(wanted ?? last[group]);
      const [current] =
        Object.entries(GROUPS).find(([, tabs]) => tabs.includes(tab)) ?? [];
      if (current) last[current] = tab;
      trocarLimit(PAGE);
      changed();
      addCast();
      if (button.closest('nav')) window.scrollTo(0, 0);
    };
  }
  $('#filters-open').onclick = () => {
    const panel = $('#filters-panel');
    panel.hidden = !panel.hidden;
    $('#filters-open').setAttribute('aria-expanded', String(!panel.hidden));
  };
  for (const id of [
    'query',
    'type',
    'platform',
    'genre',
    'country',
    'year',
    'order',
  ]) {
    $('#' + id).addEventListener('input', () => {
      if (id === 'query' && $('#by-description').checked) return describe();
      trocarLimit(PAGE);
      render();
    });
  }
  $('#more').onclick = () => {
    trocarLimit(limit + PAGE);
    render();
  };
  $('#add').onclick = () => openEditor(null);
  $('#city-open').onclick = openCity;
  $('#medals-open').onclick = () => medalsScreen.open();
  $('#themes-open').onclick = () => themeLists.open();
  $('#retro').onclick = () =>
    openRetro({
      dialog: $('#detail'),
      el,
      watched,
      diary: load('diary', {}),
      shows: allShows(),
    });
  $('#marathon').onclick = () =>
    openMarathon({
      dialog: $('#detail'),
      el,
      load,
      save,
      shows: allShows(),
      streamings: prefs.streamings,
    });
  // Com o app aberto em duas abas, uma não pode salvar por cima do que a outra salvou.
  window.addEventListener('storage', (event) => {
    if (!event.key?.startsWith('doramas.')) return;
    trocarWatched(load('watched', {}));
    trocarCustom(load('custom', {}));
    trocarWishlist(load('wishlist', {}));
    trocarDismissed(cleanDismissed(load('dismissed', {})));
    trocarPrefs(parsePrefs(load('prefs', {})));
    diary.reload();
    shelf.reload();
    // Só as listas: outra mudança apagaria o que está sendo digitado.
    if (event.key === 'doramas.lists') themeLists.reload();
    if (event.key === 'doramas.prefs') {
      applyLook();
      applyName();
      showPrefs();
    }
    forget();
    changed();
  });
}
