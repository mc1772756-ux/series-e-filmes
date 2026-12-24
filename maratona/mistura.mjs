// Repete a falha: tela em branco na primeira abertura depois de publicar, com internet ruim.
// SCEN=./mistura.mjs ROOT=<app novo> node harness.mjs   (OLD = app publicado)
import { devices } from './scenarios.mjs';
export { devices };

const ROOT = process.env.ROOT;
const OLD = process.env.OLD || '/home/user/sim/old';

const look = `async () => {
  await __t.sleep(15000);
  return { itens: document.querySelectorAll('#list li').length, erros: __t.errors.splice(0) };
}`;

function repro(device, mode) {
  return {
    name: `publicar com internet ${mode}`,
    device,
    root: OLD,
    noCheck: true,
    async run(ctx) {
      await ctx.sw();
      // Deixa a versão antiga terminar de guardar os dados, como num uso normal.
      await ctx.session.eval(`async () => { await __t.sleep(4000); }`);
      ctx.root(ROOT);
      ctx.server(mode);
      const results = [];
      for (const [step, m] of [['1a', mode], ['com internet boa', 'ok']]) {
        ctx.server(m);
        const t0 = Date.now();
        await ctx.session.goto(ctx.session.base(ctx.port));
        // Espera o app abrir sozinho (partida.js reabre até 3 vezes), sem tocar em nada.
        let seen = { itens: 0 };
        const errors = new Set();
        while (Date.now() - t0 < 100000) {
          seen = await ctx.session.eval(`async () => {
            await __t.sleep(2000);
            return { itens: document.querySelectorAll('#list li').length, erros: [...__t.errors],
              vezes: sessionStorage.getItem('reaberturas') };
          }`).catch(() => seen);
          (seen.erros || []).forEach((e) => errors.add(e.slice(0, 80)));
          if (seen.itens > 0) break;
        }
        results.push(`${step}: ${seen.itens} itens em ${Math.round((Date.now() - t0) / 1000)} s, `
          + `reaberturas ${seen.vezes ?? 0} ${[...errors].join(';')}`);
      }
      console.log(`${device} ${mode} | ${results.join(' | ')}`);
    },
  };
}

export const scenarios = ['se', 'i14', 'pixel', 'galaxyS8']
  .flatMap((d) => ['lag', 'slow'].map((m) => repro(d, m)));
