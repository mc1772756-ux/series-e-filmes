// Como um título aparece na lista.
import { PLATFORMS, bestRatings, isNew, isMovie, countryName } from '../lib.js';
import { coverUrl } from '../offline.js';
import { dismiss } from './acoes.js';
import { el } from './base.js';
import { gone } from './catalogo.js';
import { watched, wishlist, tab } from './estado.js';
import { openDetail } from './ficha.js';
import { diary } from './partes.js';

export function poster(show) {
  const box = el(
    'div',
    { className: 'poster', ariaHidden: 'true' },
    el('span', { textContent: show.title.slice(0, 1) }),
  );
  if (show.poster) {
    const img = el('img', {
      alt: '',
      loading: 'lazy',
      crossOrigin: 'anonymous',
    });
    img.onerror = () => img.remove();
    img.src = coverUrl(show.poster);
    box.append(img);
  }
  return box;
}
export function platformText(show) {
  if (gone(show)) return 'Não está mais nas plataformas';
  return [
    ...(show.platforms ?? []).map((p) => PLATFORMS[p] ?? p),
    ...(show.unconfirmed ?? []).map(
      (p) => `${PLATFORMS[p] ?? p} (não confirmado no Brasil)`,
    ),
  ].join(' · ');
}
export function ratingsText(show, w) {
  const { imdb, rt } = bestRatings(show, w);
  return [imdb && `IMDb ${imdb}`, rt && `Rotten Tomatoes ${rt}`]
    .filter(Boolean)
    .join(' · ');
}
export function card(show, reasons = []) {
  const w = watched[show.id];
  const button = el(
    'button',
    { type: 'button' },
    poster(show),
    el(
      'div',
      {},
      el('strong', { textContent: show.title }),
      isNew(show) && el('em', { textContent: ' Novo' }),
      el('small', {
        textContent: [
          isMovie(show) && 'Filme',
          show.year,
          countryName(show.country),
        ]
          .filter(Boolean)
          .join(' · '),
      }),
      el('small', { className: 'platforms', textContent: platformText(show) }),
      ratingsText(show, w) &&
        el('small', { textContent: ratingsText(show, w) }),
      diary.summary(show.id) &&
        el('small', { className: 'mine', textContent: diary.summary(show.id) }),
      ...reasons.map((textContent) =>
        el('small', { className: 'why', textContent }),
      ),
      wishlist[show.id] &&
        el('small', { className: 'mine', textContent: '★ Quero ver' }),
      w &&
        el('small', {
          className: 'mine',
          textContent: [
            '✓ Assistido',
            w.score !== null &&
              w.score !== undefined &&
              `minha nota ${String(w.score).replace('.', ',')}`,
          ]
            .filter(Boolean)
            .join(' · '),
        }),
    ),
  );
  button.onclick = () => openDetail(show);
  if (tab !== 'foryou') return el('li', {}, button);
  const skip = el('button', {
    type: 'button',
    className: 'dismiss',
    textContent: 'Não me interessa',
  });
  skip.setAttribute('aria-label', `Não me interessa: ${show.title}`);
  skip.dataset.sound = 'none';
  skip.onclick = () => dismiss(show);
  return el('li', { className: 'suggestion' }, button, skip);
}
