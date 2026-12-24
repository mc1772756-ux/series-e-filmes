// Telas criadas uma vez: diário, estante, cartões, mapa e cidade.
import { createCards } from '../cartoes.js';
import { createCity } from '../cidade.js';
import { createDiary } from '../diary.js';
import { createShelf } from '../estante.js';
import { genreLabel, isMovie, countryName, categoriesOf } from '../lib.js';
import { createMap } from '../mapa.js';
import { aplicarTema, porGenero, temaDe } from '../temas.js';
import { cardList, pending, cardAction, cardUndo } from './acoes.js';
import { el, load, save, $ } from './base.js';
import { loadDetails, details } from './busca-descricao.js';
import { poster, platformText } from './cartao.js';
import { allShows, gone } from './catalogo.js';
import { wishlist, watched } from './estado.js';
import { openDetail } from './ficha.js';
import { play } from './sons.js';
import { render } from './tela.js';

export let diary;
export let shelf;
export let cards;
export let openMap;
export let openCity;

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
  openMap = createMap(
    () => ({ shows: allShows(), watched, wishlist }),
    (show) => openDetail(show),
  );
  openCity = createCity(
    () => ({ shows: allShows(), watched, diary: diary.get() }),
    (show) => openDetail(show),
  );
}
