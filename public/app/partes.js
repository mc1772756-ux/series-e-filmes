// Telas criadas uma vez: diário, estante, cartões, mapa e cidade.
import { createCards } from '../cartoes.js';
import { createCity } from '../cidade.js';
import { createMedals } from '../conquistas.js';
import { createDiary } from '../diary.js';
import { createPair } from '../dupla.js';
import { createShelf } from '../estante.js';
import {
  genreLabel,
  isMovie,
  countryName,
  categoriesOf,
  byMode,
} from '../lib.js';
import { createLists } from '../listas.js';
import { createMap } from '../mapa.js';
import { recommend } from '../recommend.js';
import { aplicarTema, porGenero, temaDe } from '../temas.js';
import { cardList, pending, cardAction, cardUndo } from './acoes.js';
import { el, load, save, $ } from './base.js';
import { loadDetails, details } from './busca-descricao.js';
import { poster, platformText } from './cartao.js';
import { allShows, gone, catalog } from './catalogo.js';
import { wishlist, watched, dismissed, prefs, starting } from './estado.js';
import { openDetail, plainDialog } from './ficha.js';
import { keep } from './sincronizar.js';
import { play } from './sons.js';
import { render } from './tela.js';

export let diary;
export let shelf;
export let cards;
export let openMap;
export let openCity;
export let medalsScreen;
export let pair;
export let themeLists;

// A janela do título serve a estas telas também: sai o visual do título.
function showPlain(dialog) {
  plainDialog(dialog);
  aplicarTema(dialog, null);
  if (!dialog.open) dialog.showModal();
  // Sem isto o foco cai no primeiro botão e a janela pode abrir rolada.
  const title = dialog.querySelector('h2');
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
  dialog.scrollTop = 0;
}

// O catálogo só muda de vez em quando: o índice é refeito junto.
let indexed = { list: null, map: new Map() };
function showsById() {
  const list = allShows();
  if (list !== indexed.list)
    indexed = { list, map: new Map(list.map((s) => [s.id, s])) };
  return indexed.map;
}

export function ligarPartes() {
  diary = createDiary({
    el,
    load,
    save,
    play,
    poster,
    shows: allShows,
    note: (show) => (gone(show) ? platformText(show) : ''),
    open: (show) => openDetail(show),
    changed: () => render(),
  });
  shelf = createShelf({
    el,
    load,
    save,
    genreLabel,
    items: (list) => {
      const byId = new Map(allShows().map((s) => [s.id, s]));
      return Object.entries(list === 'wishlist' ? wishlist : watched).map(
        ([id, w]) => ({
          id,
          show: byId.get(id) ?? { ...w.show, id },
          score: w.score,
          at: w.at ?? w.addedAt,
        }),
      );
    },
    open: (show) => openDetail(show),
    summary: (id) => diary.summary(id),
    synopsis: async (id) => {
      await loadDetails();
      return details?.[id]?.o;
    },
    // A estante tem a própria ordem.
    changed: (on) => {
      $('#list').hidden = on;
      if (on) {
        $('#order').hidden = true;
        $('#more').hidden = true;
      }
    },
    redraw: () => render(),
  });
  cards = createCards({
    dialog: $('#cards'),
    el,
    list: cardList,
    pending,
    act: cardAction,
    undo: cardUndo,
    open: (show) => openDetail(show),
    info: (show) =>
      [
        isMovie(show) && 'Filme',
        show.year,
        countryName(show.country),
        [...categoriesOf(show)].slice(0, 2).map(genreLabel).join(', '),
      ]
        .filter(Boolean)
        .join(' · '),
    theme: (element, show) =>
      aplicarTema(element, show && porGenero() ? temaDe(show) : null),
    changed: () => render(),
  });
  medalsScreen = createMedals({
    el,
    load,
    save,
    dialog: $('#detail'),
    data: () => ({ watched, diary: diary.get(), shows: showsById() }),
    show: showPlain,
  });
  themeLists = createLists({
    el,
    load,
    save,
    dialog: $('#detail'),
    shows: allShows,
    poster,
    open: (show) => openDetail(show),
    show: showPlain,
    keep,
  });
  // Conquista ganha com uma janela aberta é avisada quando ela fecha.
  document.addEventListener('close', () => medalsScreen.later(), true);
  openMap = createMap(
    () => ({ shows: allShows(), watched, wishlist }),
    (show) => openDetail(show),
  );
  openCity = createCity(
    () => ({ shows: allShows(), watched, diary: diary.get() }),
    (show) => openDetail(show),
  );
  pair = createPair({
    dialog: $('#pair'),
    el,
    poster,
    open: (show) => openDetail(show),
    data: () => ({
      ready: !starting || catalog.shows.length > 0,
      version: JSON.stringify([
        catalog.version,
        starting,
        Object.entries(watched).map(([id, w]) => [id, w.score]),
        Object.keys(wishlist),
        Object.keys(dismissed),
        Object.keys(diary.get()),
      ]),
      byId: new Map(allShows().map((s) => [s.id, s])),
      watched,
      wishlist,
      dismissed,
      diary: diary.get(),
    }),
    // Sugestões para um gosto, só no que dá para assistir nos meus streamings.
    ranked: (seen, wished, followed) =>
      byMode(
        recommend(
          allShows(),
          seen,
          wished,
          prefs.streamings,
          followed,
          dismissed,
        ).map((r) => r.show),
        prefs.doramaOnly,
      ).map((s) => s.id),
  });
  $('#pair-open').onclick = () => pair.open();
}
