// Semente 3115: ficha de série no diário, iPhone SE com letras muito grandes.
import fs from 'node:fs';
import { devices } from './scenarios.mjs';
export { devices };

const ROOT = process.env.ROOT;
const shows = JSON.parse(fs.readFileSync(ROOT + '/data/catalog.json')).shows;
const episodes = JSON.parse(fs.readFileSync(ROOT + '/data/episodes.json')).shows;
const today = new Date().toISOString().slice(0, 10);
const airing = shows.filter((s) => episodes[s.id]?.upcoming?.some((u) => u.date >= today));
const named = shows.filter((s) => s.title.startsWith('O Espetáculo'));
const long = [...shows].sort((a, b) => b.title.length - a.title.length).slice(0, 15);
const titles = [...new Set([...named, ...airing.slice(0, 60), ...long].map((s) => s.title))];

async function scan(titles) {
  const t = __t;
  const found = [];
  const check = (when) => t.audit().filter((p) => p.startsWith('janela rola'))
    .forEach((p) => found.push(`${when} «${t.dialog().querySelector('h2')?.textContent}» ${p}`));
  const act = async (when, element) => {
    element?.click();
    await t.sleep(60);
    if (t.dialog().open) check(when);
  };
  for (const title of titles) {
    await t.search(title);
    const i = t.$$('#list li strong').findIndex((e) => e.textContent === title);
    if (i < 0) continue;
    await t.open(i);
    check('abrir');
    for (const summary of t.dialog().querySelectorAll('summary')) await act('listas', summary);
    for (const n of [6, 9, 19]) await act('episódio', t.dialog().querySelectorAll('.episodes button')[n]);
    await act('assistido', t.button('Marcar como assistid', t.dialog()));
    await act('parar', t.button('Parar de acompanhar', t.dialog()));
    const all = [...t.dialog().querySelectorAll('.episodes button')];
    await act('último', all[all.length - 1]);
    await act('futuro', all.find((b) => /ainda/.test(b.getAttribute('aria-label') || b.textContent)));
    await t.close();
    if (found.length > 3) break;
  }
  return found;
}

export const scenarios = ['se', 'se1'].map((device) => ({
  name: `fichas ${device}`,
  device,
  seed: {
    'doramas.prefs': { style: 'vitrine', textSize: 'maior', buttons: true, look: 'estacoes', calm: true },
  },
  noCheck: true,
  async run(ctx) {
    const found = await ctx.run(scan, titles);
    console.log(`${device}: ${titles.length} títulos, ${found.length} janelas largas`);
    found.slice(0, 4).forEach((f) => console.log(`${device} ${f}`));
  },
}));
