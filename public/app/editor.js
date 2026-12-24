// Janela para corrigir ou adicionar um título.
import {
  isMovie,
  COUNTRIES,
  genreLabel,
  PLATFORMS,
  countryName,
  genreKey,
  correctionFor,
} from '../lib.js';
import { aplicarTema } from '../temas.js';
import { $, el, field, save } from './base.js';
import { allShows, catalog, forget } from './catalogo.js';
import { prefs, custom, watched, wishlist, dismissed } from './estado.js';
import { plainDialog, openDetail } from './ficha.js';
import { diary } from './partes.js';
import { play } from './sons.js';
import { changed } from './tela.js';

export function openEditor(show) {
  const dialog = $('#detail');
  plainDialog(dialog);
  aplicarTema(dialog, null);
  const title = el('input', { value: show?.title ?? '', required: true });
  const year = el('input', {
    type: 'number',
    min: 1950,
    max: 2100,
    value: show?.year ?? '',
  });
  const type = el(
    'select',
    {},
    new Option('Série', 'tv'),
    new Option('Filme', 'movie'),
  );
  type.value = show && isMovie(show) ? 'movie' : 'tv';
  const current = show?.country ?? (prefs.doramaOnly ? 'KR' : 'US');
  const codes = new Set([
    ...Object.keys(COUNTRIES),
    current,
    ...(prefs.doramaOnly
      ? []
      : [
          'US',
          'BR',
          ...allShows()
            .map((s) => s.country)
            .filter(Boolean),
        ]),
  ]);
  const country = el(
    'select',
    {},
    ...[...codes]
      .map((c) => [countryName(c), c])
      .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
      .map(([t, v]) => new Option(t, v)),
  );
  country.value = current;
  const genres = el('input', {
    value: (show?.genres ?? []).map(genreLabel).join(', '),
    placeholder: 'Drama, Comédia',
  });
  const boxes = Object.entries(PLATFORMS).map(([value, name]) =>
    el(
      'label',
      { className: 'check' },
      el('input', {
        type: 'checkbox',
        value,
        checked: show?.platforms?.includes(value) ?? false,
      }),
      name,
    ),
  );
  const imdbId = el('input', {
    value: show?.imdbId ?? '',
    placeholder: 'tt1234567',
  });

  const submit = el('button', { type: 'submit', textContent: 'Salvar' });
  submit.dataset.sound = 'none';

  const form = el(
    'form',
    {},
    el('h2', { textContent: show ? 'Corrigir dados' : 'Adicionar título' }),
    field('Nome', title),
    // No modo só doramas um filme sumiria da lista logo depois de salvo.
    !prefs.doramaOnly && field('Tipo', type),
    field('Ano', year),
    field('País', country),
    field('Gêneros (separados por vírgula)', genres),
    el('fieldset', {}, el('legend', { textContent: 'Plataformas' }), ...boxes),
    field('Código do IMDb (opcional)', imdbId),
    submit,
    show &&
      custom[show.id] &&
      catalog.shows.some((s) => s.id === show.id) &&
      el('button', {
        type: 'button',
        textContent: 'Desfazer minhas correções',
        onclick: () => {
          delete custom[show.id];
          save('custom', custom);
          forget();
          changed();
          dialog.close();
        },
      }),
    show?.id.startsWith('manual-') &&
      el('button', {
        type: 'button',
        textContent: 'Excluir título',
        className: 'delete-show',
        onclick: () => {
          if (
            !confirm('Excluir este título, a sua nota e os episódios marcados?')
          )
            return;
          delete custom[show.id];
          delete watched[show.id];
          delete wishlist[show.id];
          delete dismissed[show.id];
          const saved = [
            save('dismissed', dismissed),
            save('wishlist', wishlist),
            save('custom', custom),
            save('watched', watched),
            diary.remove(show.id),
          ];
          if (saved.every(Boolean)) play('remove');
          forget();
          changed();
          dialog.close();
        },
      }),
    // Quem veio da janela da série volta para ela.
    el('button', {
      type: 'button',
      textContent: 'Cancelar',
      onclick: () => (show ? openDetail(show) : dialog.close()),
    }),
  );
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!title.value.trim()) return;
    const id = show?.id ?? `manual-${Date.now()}`;
    const platforms = boxes
      .map((b) => b.firstChild)
      .filter((i) => i.checked)
      .map((i) => i.value);
    const edited = {
      title: title.value.trim(),
      year: Number(year.value) || null,
      country: country.value,
      genres: genres.value
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .map(genreKey),
      platforms,
      unconfirmed: (show?.unconfirmed ?? []).filter(
        (p) => !platforms.includes(p),
      ),
      imdbId: imdbId.value.trim() || null,
    };
    // Série é o padrão: o tipo só é guardado quando diz algo.
    if (type.value === 'movie' || show?.type) edited.type = type.value;
    const original = catalog.shows.find((s) => s.id === id);
    let saved = true;
    // Série que saiu do catálogo: a correção fica só na cópia das assistidas,
    // para não encobrir os dados novos se ela voltar.
    if (original || id.startsWith('manual-')) {
      const change = correctionFor(original, edited);
      if (Object.keys(change).length) custom[id] = change;
      else delete custom[id];
      saved = save('custom', custom);
    }
    if (watched[id]) {
      watched[id].show = { ...watched[id].show, ...edited };
      saved = save('watched', watched) && saved;
    }
    if (wishlist[id]) {
      wishlist[id].show = { ...wishlist[id].show, ...edited };
      saved = save('wishlist', wishlist) && saved;
    }
    saved = diary.edit(id, edited) && saved;
    if (saved) play('save');
    forget();
    changed();
    dialog.close();
  };
  const erase = form.querySelector('.delete-show');
  if (erase) erase.dataset.sound = 'none';
  dialog.replaceChildren(form);
  if (!dialog.open) dialog.showModal();
}
