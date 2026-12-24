import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  mergeCatalog,
  filterShows,
  sortShows,
  isNew,
  parseScore,
  ratingsFromOmdb,
  omdbError,
  parseBackup,
  cleanDismissed,
  correctionFor,
  installSteps,
  COLORS,
  BUBBLES,
  parsePrefs,
  byStreaming,
  spotifyLinks,
  bestRatings,
  genreLabel,
  genreKey,
  cleanSaved,
} from '../public/lib.js';

const shows = [
  {
    id: 'a',
    title: 'Pousando no Amor',
    englishTitle: 'Crash Landing on You',
    year: 2019,
    country: 'KR',
    genres: ['Drama'],
    platforms: ['netflix'],
    unconfirmed: [],
  },
  {
    id: 'b',
    title: 'Até o Fim',
    year: 2023,
    country: 'CN',
    genres: ['Comédia'],
    platforms: [],
    unconfirmed: ['viki'],
  },
];
const ids = (list) => list.map((s) => s.id);

test('pesquisa ignora acentos e aceita o título em inglês', () => {
  assert.deepEqual(ids(filterShows(shows, { query: 'ate o fim' })), ['b']);
  assert.deepEqual(ids(filterShows(shows, { query: 'crash' })), ['a']);
});

test('filtros combinam e o ano do select chega como texto', () => {
  assert.deepEqual(
    ids(
      filterShows(shows, {
        platform: 'viki',
        country: 'CN',
        year: '2023',
        genre: 'Comédia',
      }),
    ),
    ['b'],
  );
  assert.deepEqual(
    ids(filterShows(shows, { platform: 'netflix', year: '2023' })),
    [],
  );
});

test('correções do aparelho valem sobre o catálogo e séries novas entram', () => {
  const merged = mergeCatalog(shows, {
    a: { year: 2020 },
    'manual-1': { title: 'Manual' },
    saiu: { title: 'Fantasma' },
  });
  assert.equal(merged.length, 3);
  assert.equal(merged.find((s) => s.id === 'a').year, 2020);
  assert.equal(merged.find((s) => s.id === 'a').title, 'Pousando no Amor');
  assert.deepEqual(merged.find((s) => s.id === 'manual-1').platforms, []);
  assert.equal(shows[0].year, 2019);
});

test('ordem, novidades e nota', () => {
  assert.deepEqual(ids(sortShows(shows)), ['b', 'a']);
  assert.deepEqual(ids(sortShows(shows, 'title')), ['b', 'a']);
  assert.equal(
    isNew({ firstSeen: '2026-12-20' }, new Date('2026-12-23')),
    true,
  );
  assert.equal(isNew({ firstSeen: null }), false);
  assert.equal(parseScore('8,5'), 8.5);
  assert.equal(parseScore(''), null);
  assert.equal(parseScore('11'), undefined);
});

test('notas do OMDb e Rotten só quando existir', () => {
  assert.deepEqual(ratingsFromOmdb({ imdbRating: '8.7', Ratings: [] }), {
    imdb: '8.7',
    rt: null,
  });
  assert.deepEqual(
    ratingsFromOmdb({
      imdbRating: 'N/A',
      Ratings: [{ Source: 'Rotten Tomatoes', Value: '90%' }],
    }),
    { imdb: null, rt: '90%' },
  );
});

test('backup inválido é recusado', () => {
  for (const bad of [
    'x',
    '{}',
    '{"watched":{"a":1},"custom":{}}',
    '{"watched":{"a":{}},"custom":{}}',
  ]) {
    assert.throws(() => parseBackup(bad), /backup válido/);
  }
  assert.deepEqual(parseBackup('{"watched":{},"custom":{}}'), {
    watched: {},
    custom: {},
    wishlist: {},
    dismissed: {},
    lists: {},
  });
});

test('backup com campos de tipo errado é recusado', () => {
  for (const data of [
    { watched: {}, custom: { a: { platforms: 'netflix' } } },
    { watched: {}, custom: { 'manual-1': {} } },
    { watched: { a: { score: 'abc', show: { title: 'x' } } }, custom: {} },
  ])
    assert.throws(() => parseBackup(JSON.stringify(data)), /backup válido/);
});

test('correção guarda só o que mudou', () => {
  const original = { title: 'A', platforms: ['netflix'], imdbId: null };
  assert.deepEqual(
    correctionFor(original, {
      title: 'B',
      platforms: ['netflix'],
      unconfirmed: [],
      imdbId: null,
    }),
    { title: 'B' },
  );
});

test('passo a passo certo para iPhone, iPad e Android', () => {
  assert.match(
    installSteps('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')[0],
    /Safari/,
  );
  assert.match(installSteps('Mozilla/5.0 (Macintosh)', 5)[0], /Safari/);
  assert.match(installSteps('Mozilla/5.0 (Linux; Android 15)', 5)[0], /Chrome/);
});

test('preferências inválidas voltam ao padrão e há dez cores', () => {
  assert.equal(Object.keys(COLORS).length, 10);
  assert.deepEqual(
    parsePrefs({
      color: 'toString',
      mode: 'x',
      streamings: ['netflix', 'hbo'],
    }),
    {
      style: 'cartoes',
      mode: 'dark',
      color: 'Rosa',
      sound: true,
      motion: true,
      notices: true,
      doramaOnly: false,
      look: 'normal',
      effects: 'auto',
      textSize: 'normal',
      contrast: false,
      calm: false,
      buttons: false,
      streamings: ['netflix'],
    },
  );
});

test('estilo visual salvo é mantido', () => {
  for (const style of ['cartoes', 'vitrine', 'romantico'])
    assert.equal(parsePrefs({ style }).style, style);
});

test('filtra pelos streamings assinados', () => {
  assert.deepEqual(ids(byStreaming(shows, [])), ['a', 'b']);
  assert.deepEqual(ids(byStreaming(shows, ['netflix', 'prime'])), ['a']);
  assert.deepEqual(
    ids(byStreaming([{ id: 'm', platforms: [], unconfirmed: [] }], ['prime'])),
    ['m'],
  );
});

test('backup com lista quero ver inválida é recusado', () => {
  assert.throws(
    () => parseBackup('{"watched":{},"custom":{},"wishlist":{"a":{}}}'),
    /backup válido/,
  );
});

test('links do Spotify usam o título em inglês e escapam o texto', () => {
  const links = spotifyLinks({
    title: 'Pousando no Amor',
    englishTitle: 'Crash Landing on You',
  });
  assert.equal(
    links.soundtrack,
    'https://open.spotify.com/search/Crash%20Landing%20on%20You%20OST/albums',
  );
  assert.equal(
    spotifyLinks({ title: 'A/B?' }).playlists,
    'https://open.spotify.com/search/A%2FB%3F/playlists',
  );
});

test('vale a nota mais recente', () => {
  const show = { imdb: '8.0', rt: null, ratingsAt: '2026-12-10' };
  assert.deepEqual(
    bestRatings(show, { imdb: '7.0', rt: '90%', ratedAt: '2026-12-01' }),
    { imdb: '8.0', rt: '90%' },
  );
  assert.equal(
    bestRatings(show, { imdb: '8.5', ratedAt: '2026-12-20' }).imdb,
    '8.5',
  );
  assert.equal(bestRatings({}, { imdb: '7.0' }).imdb, '7.0');
});

test('sons: salvar sobe, remover desce e todos são curtos', () => {
  assert.deepEqual(Object.keys(BUBBLES), ['tap', 'nav', 'save', 'remove']);
  assert.ok(BUBBLES.save.every((b) => b.to > b.from));
  assert.ok(BUBBLES.remove.every((b) => b.to < b.from));
  assert.ok(
    Object.values(BUBBLES)
      .flat()
      .every(
        (b) =>
          b.from > 0 &&
          b.to > 0 &&
          b.at >= 0 &&
          b.length > 0.01 &&
          b.at + b.length < 0.3,
      ),
  );
});

test('gêneros sem tradução no TMDB aparecem em português e voltam ao salvar', () => {
  assert.equal(genreLabel('Action & Adventure'), 'Ação e aventura');
  assert.equal(genreKey(genreLabel('Sci-Fi & Fantasy')), 'Sci-Fi & Fantasy');
  assert.equal(genreLabel('constructor'), 'constructor');
});

test('erros do OMDb aparecem em português', () => {
  assert.match(omdbError('Invalid API key!'), /recusou a chave/);
  assert.match(omdbError('Request limit reached!'), /limite diário/);
  assert.equal(omdbError(500), 'O OMDb não respondeu: 500');
});

test('backup guarda o "Não me interessa" e aceita backups sem ele', () => {
  const base = { watched: {}, custom: {} };
  assert.deepEqual(parseBackup(JSON.stringify(base)).dismissed, {});
  const dismissed = { 'tmdb-1': { title: 'A' } };
  assert.deepEqual(
    parseBackup(JSON.stringify({ ...base, dismissed })).dismissed,
    dismissed,
  );
  // Dado estragado é ignorado ou ganha o código como nome, sem recusar o resto do backup.
  for (const bad of [null, [], 'texto', { x: null }]) {
    assert.deepEqual(
      parseBackup(JSON.stringify({ ...base, dismissed: bad })).dismissed,
      {},
    );
  }
  assert.deepEqual(cleanDismissed({ x: {}, y: { title: 5 } }), {
    x: { title: 'x' },
    y: { title: 'y' },
  });
});

test('cleanSaved tira o que não dá para mostrar e completa o resto', () => {
  assert.deepEqual(cleanSaved('watched', 'oi'), {});
  assert.deepEqual(cleanSaved('wishlist', { a: null, b: {} }), {
    b: { show: { title: 'b' } },
  });
  assert.deepEqual(
    cleanSaved('custom', { 'manual-1': { year: 2000 }, c: { title: 5 } }),
    { 'manual-1': { year: 2000, title: 'Sem nome' }, c: {} },
  );
  assert.deepEqual(cleanSaved('diary', { d: { show: { title: 'D' } } }), {
    d: { show: { title: 'D' }, episodes: {} },
  });
  const good = { e: { score: 8, show: { title: 'E', genres: ['Drama'] } } };
  assert.deepEqual(cleanSaved('watched', good), good);
});

// O service worker reconhece a página do app por este trecho (ver sw.js).
test('index.html tem o trecho que o service worker procura', () => {
  assert.ok(
    readFileSync(
      new URL('../public/index.html', import.meta.url),
      'utf8',
    ).includes('src="app.js"'),
  );
});
