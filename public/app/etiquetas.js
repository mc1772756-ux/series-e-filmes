// Etiquetas de clima e tema: dados, escolha no filtro e botões da ficha.
import { readDataJson } from '../dados.js';
import { isDorama } from '../lib.js';
import { hasTags, readNames, tagGroups, tagsOf } from '../lib/etiquetas.js';
import { $, el, PAGE } from './base.js';
import { prefs, trocarLimit, watched, wishlist } from './estado.js';
import { trocarFilled } from './filtros.js';
import { diary } from './partes.js';
import { changed, render } from './tela.js';

let names = new Map();
let lists = {};
let chosen = [];

// Em "Só doramas" as etiquetas do resto só interessam a quem salvou algo de fora.
function onlyDoramas() {
  if (!prefs.doramaOnly) return false;
  const saved = [watched, wishlist, diary.get()].flatMap(Object.values);
  return !saved.some((entry) => entry?.show && !isDorama(entry.show));
}
// Arquivos que este aparelho não precisa baixar.
export const spareFile = (name) =>
  /^etiquetas\/(series|filmes)\.json$/.test(name) && onlyDoramas();

// Lê o que falta; com `again`, relê tudo (os arquivos mudaram).
export async function loadTags(again = false) {
  const wanted = ['catalog', 'series', 'filmes'].filter(
    (name) => !spareFile(`etiquetas/${name}.json`),
  );
  const missing = wanted.filter((name) => again || !lists[name]);
  if (!missing.length && names.size) return;
  const [rows, ...files] = await Promise.all(
    ['nomes', ...missing].map((name) => readDataJson(`etiquetas/${name}.json`)),
  );
  const read = readNames(rows);
  if (read.size) names = read;
  // Sem internet nem cópia: nada a redesenhar.
  if (!read.size && !files.some(Boolean)) return;
  const next = { ...lists };
  for (const [i, name] of missing.entries())
    if (files[i]) next[name] = files[i];
  lists = next;
  trocarFilled(null);
  changed();
}

export const tagOptions = (shows) => tagGroups(shows, lists, names);
export const tagFilter = () =>
  chosen.length ? hasTags(chosen, lists, names) : null;

function choose(ids) {
  chosen = ids;
  trocarLimit(PAGE);
  render();
}
// Etiquetas escolhidas, abaixo dos filtros; tocar em uma a tira.
export function paintChosen() {
  const tags = [...names.values()].filter((tag) => chosen.includes(tag.id));
  $('#tags').hidden = !tags.length;
  $('#tags').replaceChildren(
    ...tags.map((tag) => {
      const button = el('button', {
        type: 'button',
        textContent: `${tag.name} ✕`,
        onclick: () => {
          choose(chosen.filter((id) => id !== tag.id));
          $('#tag').focus();
        },
      });
      button.setAttribute('aria-label', `Tirar o filtro ${tag.name}`);
      return button;
    }),
  );
}
// Do título para o catálogo inteiro com aquela etiqueta, sem os outros filtros.
function showTag(id) {
  for (const dialog of document.querySelectorAll('dialog[open]'))
    dialog.close();
  for (const input of ['query', 'type', 'platform', 'genre', 'country', 'year'])
    $('#' + input).value = '';
  chosen = [id];
  $('nav button[data-tab=all]').click();
}
export async function fillTags(box, show) {
  const paint = () =>
    box.replaceChildren(
      ...tagsOf(show, lists, names).map((tag) => {
        const button = el('button', {
          type: 'button',
          textContent: tag.name,
          onclick: () => showTag(tag.id),
        });
        button.setAttribute('aria-label', `Ver mais com ${tag.name}`);
        return button;
      }),
    );
  paint();
  await loadTags();
  paint();
}

export function ligarEtiquetas() {
  $('#tag').addEventListener('input', () => {
    const { value } = $('#tag');
    $('#tag').value = '';
    if (value && !chosen.includes(value)) choose([...chosen, value]);
  });
}
