// Carrega o catálogo e busca o que mudou.
import { loadCredits, syncData } from '../dados.js';
import { isDorama } from '../lib.js';
import { keepCovers, pruneCovers } from '../offline.js';
import { addCredits } from '../recommend.js';
import { $, load, save } from './base.js';
import {
  detailsFor,
  loadDetails,
  trocarDetails,
  trocarDetailsFor,
} from './busca-descricao.js';
import { paintSpace } from './capas.js';
import {
  allShows,
  creditsFor,
  catalog,
  trocarCreditsFor,
  trocarCredits,
  credits,
  forget,
  loadList,
  assemble,
  lists,
  trocarRevision,
  LISTS,
  known,
  revision,
} from './catalogo.js';
import {
  watched,
  wishlist,
  tab,
  custom,
  starting,
  trocarStarting,
} from './estado.js';
import { loadTags, spareFile } from './etiquetas.js';
import { diary } from './partes.js';
import { spareGuide } from './guia.js';
import { rememberAbout } from './sobre.js';
import { render, changed } from './tela.js';

// Capas das listas: guardadas sem limite, em segundo plano.
export function keep(posters) {
  if (window.caches) keepCovers(posters).catch(() => {});
}
export const listPosters = () => {
  const current = new Map(allShows().map((s) => [s.id, s.poster]));
  return [watched, wishlist, diary.get()].flatMap((saved) =>
    Object.entries(saved).map(
      ([id, entry]) => current.get(id) ?? entry?.show?.poster,
    ),
  );
};
// O elenco dos doramas e dos títulos salvos alimenta o Para você: só é lido quando a aba é aberta.
export async function addCast() {
  if (tab !== 'foryou') return;
  if (creditsFor !== catalog.version) {
    trocarCreditsFor(catalog.version);
    const saved = new Set(
      [watched, wishlist, diary.get()].flatMap(Object.keys),
    );
    trocarCredits(
      await loadCredits(
        catalog.shows
          .filter((s) => isDorama(s) || saved.has(s.id))
          .map((s) => s.id),
      ),
    );
    addCredits(catalog.shows, credits);
    // As cópias com correções precisam receber o elenco também.
    if (Object.keys(custom).length) forget();
  }
  render();
}
async function showLists(files) {
  await Promise.all(files.filter((file) => !lists[file]).map(loadList));
  if (!assemble()) return;
  if (catalog.version !== detailsFor) {
    trocarDetails(null);
    trocarDetailsFor(catalog.version);
  }
  if ($('#by-description').checked) await loadDetails();
  changed();
}
// Baixa só o que mudou (na primeira vez, tudo) e apaga o que saiu.
async function update() {
  const status = $('#data-status');
  const result = await syncData({
    spare: (name) => spareFile(name) || spareGuide(name),
    onProgress: (n, total) => {
      status.textContent = `Guardando os dados: ${n} de ${total}…`;
    },
  }).catch(() => null);
  if (!result)
    status.textContent =
      'Não foi possível procurar atualizações agora. O que já foi guardado continua funcionando.';
  else if (result.failed)
    status.textContent =
      'Parte dos dados não foi guardada. Confira o espaço e a internet; o app tenta de novo.';
  else status.textContent = 'Dados guardados para uso sem internet.';
  if (result?.updated) {
    trocarRevision(revision + 1);
    await Promise.all(LISTS.map(loadList));
    await diary.loadData();
    await showLists(LISTS);
    await loadTags(true);
    await addCast();
  }
  paintSpace();
}
async function refresh() {
  const episodes = diary.loadData();
  // Os doramas chegam primeiro e já aparecem; as listas grandes vêm depois.
  await showLists(LISTS.slice(0, 1));
  await episodes;
  changed();
  await showLists(LISTS);
  if (starting) {
    trocarStarting(false);
    changed();
  }
  await loadTags();
  await addCast();
  keep(listPosters());
  await rememberAbout();
  await update();
  await clean();
}
let loading = null;
export function loadCatalog() {
  loading ??= refresh().finally(() => {
    loading = null;
    if (starting) {
      trocarStarting(false);
      changed();
    }
  });
}
// Uma vez por catálogo novo: apaga as capas do que saiu das plataformas e não está nas suas listas.
async function clean() {
  if (!known || !window.caches || load('cleaned', '') === catalog.version)
    return;
  try {
    await pruneCovers([
      ...catalog.shows.map((s) => s.poster),
      ...listPosters(),
    ]);
    save('cleaned', catalog.version);
  } catch {
    /* tenta de novo na próxima abertura */
  }
}
