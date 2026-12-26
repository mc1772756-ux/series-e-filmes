// Telas "O que ver agora" e roleta do "Quero ver".
import { movimentoReduzido } from '../acessibilidade.js';
import {
  COMPANIES,
  MOODS,
  TIMES,
  draw,
  pick,
  spinSteps,
} from '../escolha-lib.js';
import { startMotion } from '../cinema.js';
import { byMode, countryName, isMovie } from '../lib.js';
import { hasTaste } from '../recommend.js';
import { $, el, load, save } from './base.js';
import { poster, platformText } from './cartao.js';
import { suggestions, visible, savedList, allShows } from './catalogo.js';
import { dismissed, prefs, watched, wishlist } from './estado.js';
import { loadTags, tagIds, tagLabels } from './etiquetas.js';
import { openDetail } from './ficha.js';
import { diary, cards, pair } from './partes.js';
import { play } from './sons.js';

// Cada janela aberta invalida as esperas da anterior.
let turn = 0;

function frame(title, ...content) {
  const dialog = $('#picker');
  dialog.replaceChildren(
    el('button', {
      type: 'button',
      className: 'close',
      textContent: '✕',
      ariaLabel: 'Fechar',
      onclick: () => dialog.close(),
    }),
    el('h2', { textContent: title }),
    ...content.filter(Boolean),
  );
  dialog.setAttribute('aria-label', title);
  if (!dialog.open) dialog.showModal();
  return dialog;
}

const about = (show) =>
  [
    isMovie(show) ? 'Filme' : 'Série',
    show.year,
    countryName(show.country),
    platformText(show),
  ]
    .filter(Boolean)
    .join(' · ');

function row(show, reason) {
  return el(
    'button',
    { type: 'button', onclick: () => openDetail(show) },
    poster(show),
    el(
      'div',
      {},
      el('strong', { textContent: show.title }),
      el('small', { textContent: about(show) }),
      reason && el('small', { className: 'why', textContent: reason }),
    ),
  );
}

function choices(name, legend, options, value) {
  return el(
    'fieldset',
    { className: 'pills' },
    el('legend', { textContent: legend }),
    ...Object.entries(options).map(([id, label]) =>
      el(
        'label',
        {},
        el('input', { type: 'radio', name, value: id, checked: id === value }),
        el('span', { textContent: label }),
      ),
    ),
  );
}

// Os outros jeitos de escolher ficam juntos, dentro de "O que ver agora".
function otherWays() {
  const way = (id, textContent, action) =>
    el('button', {
      id,
      type: 'button',
      textContent,
      onclick: () => {
        $('#picker').close();
        action();
      },
    });
  const ways = [
    allShows().length > 0 &&
      way('cards-open', 'Ver em cartões', () => {
        startMotion(); // o iPhone só libera o sensor a partir de um toque
        cards.open();
      }),
    Object.keys(wishlist).length > 0 &&
      way('roulette-open', 'Roleta do “Quero ver”', openRoulette),
    way('pair-open', 'Sessão a dois', () => pair.open()),
  ];
  return el(
    'div',
    { className: 'ways' },
    el('h3', { textContent: 'Outros jeitos de escolher' }),
    ...ways.filter(Boolean),
  );
}

export function openPicker() {
  turn++;
  const saved = load('picker', {});
  const known = (list, value, fallback) =>
    Object.hasOwn(list, value ?? '') ? value : fallback;
  const moods = Object.fromEntries(
    Object.entries(MOODS).map(([id, m]) => [id, m.name]),
  );
  const results = el('div', { className: 'picks', role: 'status' });
  const go = el('button', {
    type: 'submit',
    className: 'main',
    textContent: 'Ver 3 opções',
  });
  // Fica depois dos resultados, preso no rodapé: sempre à mão.
  go.setAttribute('form', 'pick-form');
  const form = el(
    'form',
    { id: 'pick-form' },
    choices(
      'mood',
      'Qual é o humor?',
      moods,
      known(MOODS, saved.mood, 'tanto'),
    ),
    choices(
      'time',
      'Quanto tempo livre?',
      TIMES,
      known(TIMES, saved.time, 'hora'),
    ),
    choices(
      'company',
      'Com quem você está?',
      COMPANIES,
      known(COMPANIES, saved.company, 'so'),
    ),
  );
  // Já mostrados: "outras 3" não repete até acabarem.
  let shown = new Set();
  form.onchange = () => {
    // Uma busca em andamento era da resposta antiga: é descartada.
    turn++;
    go.disabled = false;
    shown = new Set();
    results.replaceChildren();
    go.textContent = 'Ver 3 opções';
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const answer = Object.fromEntries(new FormData(form));
    save('picker', answer);
    const mine = turn;
    go.disabled = true;
    results.replaceChildren(el('p', { textContent: 'Procurando…' }));
    await loadTags();
    // Deixa o aviso aparecer antes da conta, que demora em celular fraco.
    await new Promise((r) => setTimeout(r, 30));
    if (mine !== turn) return;
    const started = diary.get();
    const liked = hasTaste(watched, wishlist, started)
      ? suggestions().map((r) => r.show.id)
      : [];
    const search = () =>
      pick({
        ...answer,
        shows: visible(),
        tagsOf: tagIds,
        labelsOf: tagLabels,
        skip: (s) =>
          shown.has(s.id) ||
          Boolean(watched[s.id] || started[s.id]) ||
          Object.hasOwn(dismissed, s.id),
        wishlist,
        liked,
      });
    let found = search();
    if (!found.length && shown.size) {
      shown = new Set();
      found = search();
    }
    for (const { show } of found) shown.add(show.id);
    go.disabled = false;
    go.textContent = found.length ? 'Outras 3' : 'Ver 3 opções';
    results.replaceChildren(
      found.length
        ? el(
            'ul',
            {},
            ...found.map(({ show, reason }) => el('li', {}, row(show, reason))),
          )
        : el('p', {
            textContent: 'Nada combina com tudo isso. Mude o humor ou o tempo.',
          }),
    );
    results.scrollIntoView({ block: 'nearest' });
    if (found.length) play('tap');
  };
  frame(
    'O que ver agora',
    prefs.doramaOnly &&
      el('p', { className: 'small', textContent: 'Só doramas está ligado.' }),
    form,
    results,
    go,
    otherWays(),
  );
}

export const wishShows = () => byMode(savedList(wishlist), prefs.doramaOnly);

let previous = null;
export function openRoulette() {
  const list = wishShows();
  if (!list.length) {
    turn++;
    frame(
      'Roleta',
      el('p', {
        textContent: prefs.doramaOnly
          ? 'Não há doramas no seu “Quero ver”.'
          : 'Seu “Quero ver” está vazio.',
      }),
    );
    return;
  }
  const stage = el('div', { className: 'reel', ariaHidden: 'true' });
  const status = el('p', { className: 'status', role: 'status' });
  const result = el('div', { className: 'picks' });
  const again = el('button', {
    type: 'button',
    className: 'main',
    textContent: 'Sortear de novo',
  });
  again.dataset.sound = 'none';
  const show = (s) =>
    stage.replaceChildren(poster(s), el('strong', { textContent: s.title }));
  const spin = async () => {
    const mine = ++turn;
    const winner = draw(list, previous);
    previous = winner.id;
    again.disabled = true;
    result.replaceChildren();
    status.textContent = 'Sorteando…';
    stage.hidden = false;
    if (list.length > 1 && !movimentoReduzido()) {
      for (const step of spinSteps(list, winner)) {
        show(step.show);
        await new Promise((r) => setTimeout(r, step.wait));
        if (mine !== turn || !$('#picker').open) return;
      }
    }
    stage.hidden = true;
    // O nome já está no cartão: repetido, só para o leitor de tela.
    status.replaceChildren(
      'Saiu',
      el('span', {
        className: 'only-reader',
        textContent: `: ${winner.title}`,
      }),
    );
    result.replaceChildren(el('ul', {}, el('li', {}, row(winner))));
    again.disabled = false;
    play('save');
  };
  again.onclick = spin;
  frame(
    'Roleta',
    el('p', {
      className: 'small',
      textContent: `Entre ${list.length} do seu “Quero ver”.`,
    }),
    stage,
    status,
    result,
    again,
  );
  spin();
}

export function ligarEscolha() {
  $('#pick-open').onclick = openPicker;
  // O aviso chega depois: se a janela já reabriu, o sorteio novo continua.
  $('#picker').addEventListener('close', () => {
    if (!$('#picker').open) turn++;
  });
}
