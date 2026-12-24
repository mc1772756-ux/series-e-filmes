// Caixas de filtro do catálogo.
import {
  byMode,
  isMovie,
  PLATFORMS,
  categoriesOf,
  genreLabel,
  countryName,
} from '../lib.js';
import { $, el } from './base.js';
import { allShows } from './catalogo.js';
import { tab, prefs } from './estado.js';
import { tagOptions } from './etiquetas.js';

function fillSelect(select, label, entries) {
  const value = select.value;
  select.replaceChildren(
    new Option(label, ''),
    ...entries.map(([v, t]) => new Option(t, v)),
  );
  select.value = entries.some(([v]) => String(v) === value) ? value : '';
}
let filled = null;
export function fillFilters() {
  const discovering = tab === 'all' || tab === 'foryou';
  const mine = discovering && prefs.streamings.length > 0;
  const only = discovering && prefs.doramaOnly;
  const key = [mine, only, ...prefs.streamings].join('|');
  if (key === filled) return;
  filled = key;
  const shows = byMode(allShows(), only);
  const genres = [...new Set(shows.flatMap((s) => [...categoriesOf(s)]))].sort(
    (a, b) => genreLabel(a).localeCompare(genreLabel(b), 'pt-BR'),
  );
  const countries = [...new Set(shows.map((s) => s.country).filter(Boolean))]
    .map((c) => [c, countryName(c)])
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const years = [...new Set(shows.map((s) => s.year).filter(Boolean))].sort(
    (a, b) => b - a,
  );
  // Sem nenhum filme na lista, o filtro de tipo não teria o que separar.
  $('#type').hidden = !shows.some(isMovie);
  if ($('#type').hidden) $('#type').value = '';
  fillSelect(
    $('#platform'),
    mine ? 'Meus streamings' : 'Todas as plataformas',
    Object.entries(PLATFORMS).filter(
      ([id]) => !mine || prefs.streamings.includes(id),
    ),
  );
  fillSelect(
    $('#genre'),
    'Todos os gêneros',
    genres.map((g) => [g, genreLabel(g)]),
  );
  fillSelect($('#country'), 'Todos os países', countries);
  fillSelect(
    $('#year'),
    'Todos os anos',
    years.map((y) => [y, String(y)]),
  );
  const groups = tagOptions(shows);
  $('#tag').hidden = !groups.length;
  $('#tag').replaceChildren(
    new Option('Clima e tema', ''),
    ...groups.map(({ label, tags }) =>
      el('optgroup', { label }, ...tags.map((t) => new Option(t.name, t.id))),
    ),
  );
}

// Outros módulos só trocam filled por aqui.
export function trocarFilled(valor) {
  filled = valor;
}
