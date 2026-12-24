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
      for (const [step, m] of [['1a', mode], ['2a', mode], ['com internet boa', 'ok']]) {
        ctx.server(m);
        // Sem esperar a tela pronta: ela pode nunca ficar.
        await ctx.session.goto(ctx.session.base(ctx.port));
        const seen = await ctx.session.eval(look).catch((e) => ({ itens: -1, erros: [e.message] }));
        results.push(`${step}: ${seen.itens} itens ${seen.erros.join(';').slice(0, 90)}`);
      }
      console.log(`${device} ${mode} | ${results.join(' | ')}`);
    },
  };
}

export const scenarios = ['se', 'i14', 'pixel', 'galaxyS8']
  .flatMap((d) => ['lag', 'slow'].map((m) => repro(d, m)));
