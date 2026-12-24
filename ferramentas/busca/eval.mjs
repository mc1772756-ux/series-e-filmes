import fs from 'node:fs';
const REPO = process.env.REPO ?? new URL('../..', import.meta.url).pathname;
const { buildIndex, searchText, searchVectors, fuse, MODEL, DTYPE, DIMS } =
  await import(REPO + '/public/busca.js');
const R = REPO + '/public/data/';
const j = (f) => JSON.parse(fs.readFileSync(R + f));
const sin = {};
for (const f of fs.readdirSync(R + 'sinopses'))
  Object.assign(sin, j('sinopses/' + f));
const details = Object.fromEntries(
  Object.entries(sin).map(([k, o]) => [k, { o }]),
);
const shows = ['catalog', 'series', 'filmes'].flatMap((n) =>
  j(n + '.json').shows.map((s) => ({
    type: 'tv',
    dorama: n === 'catalog',
    ...s,
  })),
);
const byId = new Map(shows.map((s) => [s.id, s]));
const ids = [];
const bufs = [];
for (const f of fs
  .readdirSync(R + 'vetores')
  .filter((f) => f.endsWith('.json'))) {
  ids.push(...j('vetores/' + f).ids);
  bufs.push(fs.readFileSync(R + 'vetores/' + f.replace('json', 'bin')));
}
const vec = new Int8Array(Buffer.concat(bufs).buffer.slice(0));
const sets = { dev: [0, 1, 2], final: [3] }[process.env.SET ?? 'dev'];
const Q = sets.flatMap((b) =>
  JSON.parse(fs.readFileSync(new URL(`frases${b}.json`, import.meta.url))),
);
const cacheF = 'qvec.json';
const cache = fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF)) : {};
const missing = Q.filter((q) => !cache[q.q]);
if (missing.length) {
  const { pipeline, env } = await import('@huggingface/transformers');
  const ex = await pipeline('feature-extraction', MODEL, { dtype: DTYPE });
  for (const q of missing) {
    cache[q.q] = Array.from(
      (await ex(`query: ${q.q}`, { pooling: 'mean', normalize: true })).data,
    );
  }
  fs.writeFileSync(cacheF, JSON.stringify(cache));
}
let t = performance.now();
// Etiquetas, se esta versão do catálogo as tiver (a busca antiga as ignora).
const read = (name) => (fs.existsSync(R + name) ? j(name) : null);
const [rows, ...letters] = ['nomes', 'catalog', 'series', 'filmes'].map((n) =>
  read(`etiquetas/${n}.json`),
);
const names = new Map((rows ?? []).map(([l, , name]) => [l, name]));
const tagsOf = (show) => {
  const [, movie, number] = /^tmdb-(m?)(\d+)$/.exec(show.id);
  const [catalog, series, filmes] = letters;
  const found = movie
    ? filmes?.[number]
    : (catalog?.[number] ?? series?.[number]);
  return [...(found ?? '')].map((l) => names.get(l)).filter(Boolean);
};
const index = buildIndex(shows, details, tagsOf);
const tb = performance.now() - t;
const stats = {};
const misses = [];
let ts = 0;
const add = (k, r) => {
  const s = (stats[k] ??= { n: 0, top1: 0, top10: 0, top30: 0, mrr: 0 });
  s.n++;
  if (r === 1) s.top1++;
  if (r && r <= 10) s.top10++;
  if (r && r <= 30) s.top30++;
  if (r && r <= 30) s.mrr += 1 / r;
};
for (const { id, q } of Q) {
  const show = byId.get(id);
  if (!show) continue;
  t = performance.now();
  const text = searchText(index, q);
  ts += performance.now() - t;
  const meaning = searchVectors(ids, vec, cache[q]);
  for (const [mode, ok] of [
    ['tudo', () => true],
    ...(show.dorama ? [['soDorama', (s) => byId.get(s.id)?.dorama]] : []),
  ]) {
    const a = text.filter(ok),
      m = meaning.filter((r) => byId.has(r.id) && ok(r));
    const rank = (l) => l.findIndex((r) => r.id === id) + 1;
    add(mode + ' texto', rank(a));
    add(mode + ' ia+texto', rank(fuse(a, m, 300)));
    add(mode + ' soIA', rank(m));
    const rf = rank(fuse(a, m, 300));
    if (mode === 'tudo' && !(rf && rf <= 10))
      misses.push({
        id,
        q,
        texto: rank(a),
        ia: rank(m),
        title: show.title,
        sin: sin[id],
      });
  }
}
for (const [k, s] of Object.entries(stats))
  console.log(
    k.padEnd(18),
    'n',
    s.n,
    'top1',
    ((100 * s.top1) / s.n).toFixed(1),
    'top10',
    ((100 * s.top10) / s.n).toFixed(1),
    'top30',
    ((100 * s.top30) / s.n).toFixed(1),
    'mrr',
    (s.mrr / s.n).toFixed(3),
  );
console.log('indice ms', tb | 0, 'busca texto ms', (ts / Q.length).toFixed(1));
fs.writeFileSync('erros.json', JSON.stringify(misses, null, 1));
