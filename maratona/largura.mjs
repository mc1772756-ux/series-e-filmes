// Procura fichas que rolam para o lado em tela estreita com letras grandes.
import { devices } from './scenarios.mjs';
export { devices };

async function scan({ query, count }) {
  const t = __t;
  const found = [];
  const check = (when) => {
    const d = t.dialog();
    if (!d.open || d.scrollWidth <= d.clientWidth + 1) return;
    const edge = d.getBoundingClientRect().right;
    const wide = [...d.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > edge + 1);
    found.push(`${when} ${d.querySelector('h2')?.textContent}: ${d.scrollWidth}>${d.clientWidth} `
      + wide.slice(0, 4).map((e) => `${e.tagName}.${e.className}«${e.textContent.trim().slice(0, 30)}»`).join(' '));
  };
  await t.search(query);
  const total = Math.min(count, t.$$('#list li').length);
  for (let i = 0; i < total && found.length < 3; i++) {
    await t.open(i);
    await t.sleep(80);
    check('abrir');
    t.button('Marcar como assistid', t.dialog())?.click();
    await t.sleep(80);
    check('assistido');
    t.dialog().querySelectorAll('summary').forEach((s) => s.click());
    await t.sleep(80);
    check('detalhes');
    t.dialog().querySelector('.episodes button')?.click();
    await t.sleep(80);
    check('diário');
    await t.close();
  }
  return found;
}

const run = (device, textSize, query) => ({
  name: `largura ${device} ${textSize} "${query}"`,
  device,
  seed: { 'doramas.prefs': { textSize, style: 'vitrine', buttons: true } },
  noCheck: true,
  async run(ctx) {
    const found = await ctx.run(scan, { query, count: 40 });
    found.forEach((f) => console.log(`${device} ${textSize}: ${f}`));
  },
});

export const scenarios = ['dobravel', 'se1', 'se'].flatMap((d) => ['maior', 'grande']
  .flatMap((s) => ['O Espetáculo', 'Esquadrão', 'a'].map((q) => run(d, s, q))));
