// Maratona: sessões aleatórias com semente. SCEN=./maratona.mjs node mharness.mjs
// SEMENTE=1000 (primeira semente) SESSOES=300 LOTES=12 (lotes de 10 ações)
import fs from 'node:fs';
import { devices } from './scenarios.mjs';
export { devices };

const ROOT = process.env.ROOT;
const OUT = process.env.FALHAS || '/home/user/sim/falhas.jsonl';
const FIRST = Number(process.env.SEMENTE || 1000);
const COUNT = Number(process.env.SESSOES || 60);
const BATCHES = Number(process.env.LOTES || 12);
const read = (f) => JSON.parse(fs.readFileSync(`${ROOT}/data/${f}`));
const series = read('catalog.json').shows;
let movies = [];
try { const m = read('filmes.json'); movies = m.shows ?? m.movies ?? []; } catch {}
const all = [...series, ...movies];
const episodes = read('episodes.json').shows;
const today = new Date().toISOString().slice(0, 10);
const airing = series.filter((s) => episodes[s.id]?.upcoming?.some((u) => u.date >= today));
const dupla = await import(ROOT + '/dupla-lib.js');

// Link de sessão a dois: de uma lista qualquer, ou estragado.
function link(r) {
  if (r() < 0.25) return one(r, ['', 'AAAA', '%%%', 'x'.repeat(13000), 'AQ__--']);
  const size = one(r, [1, 10, 200, 1400]);
  const list = Array.from({ length: size }, () => one(r, all));
  const watched = Object.fromEntries(list.map((s) => [s.id, { score: int(r, 11) }]));
  const wished = Array.from({ length: int(r, 60) }, () => [one(r, all).id, {}]);
  return dupla.encode(dupla.selectShared(watched, Object.fromEntries(wished)));
}

export const rng = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (r, n) => Math.floor(r() * n);
const one = (r, list) => list[int(r, list.length)];

// Usuário aleatório: vazio, comum, grande ou gigante.
export function user(r) {
  const size = one(r, [0, 0, 8, 8, 40, 40, 300, 1000, 2500]);
  if (!size) return null;
  const now = new Date().toISOString();
  const pickN = (n) => Array.from({ length: n }, () => one(r, all));
  const score = () => (r() < 0.3 ? null : int(r, 21) / 2);
  const data = {
    watched: Object.fromEntries(pickN(size).map((s) => [s.id, { score: score(), at: now, show: s }])),
    wishlist: Object.fromEntries(pickN(size >> 1).map((s) => [s.id, { show: s, addedAt: now }])),
    diary: Object.fromEntries(pickN(Math.min(80, size >> 2)).filter((s) => s.type !== 'movie')
      .map((s) => [s.id, { show: s, updatedAt: now, episodes: { '1x1': { at: now, min: 60 } } }])),
    prefs: {
      style: one(r, ['cartoes', 'vitrine', 'romantico']), mode: one(r, ['dark', 'light']),
      look: one(r, ['normal', 'genero', 'estacoes', 'ambos', 'webtoon']), doramaOnly: r() < 0.3,
      textSize: one(r, ['normal', 'normal', 'grande', 'maior']), contrast: r() < 0.2,
      calm: r() < 0.2, buttons: r() < 0.3, notices: r() < 0.8,
    },
  };
  // Diário de séries no ar, para o aviso de episódio novo aparecer.
  for (const s of airing.slice(0, int(r, 8))) {
    data.diary[s.id] = { show: s, updatedAt: now, episodes: { '1x1': { at: now, min: 60 } } };
  }
  return Object.fromEntries(Object.entries(data).map(([k, v]) => ['doramas.' + k, JSON.stringify(v)]));
}

// Um lote de ações dentro da página.
export async function batch({ seed, n, webkit }) {
  const t = __t;
  let s = seed;
  const r = () => {
    s = (s + 0x6D2B79F5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const int = (m) => Math.floor(r() * m);
  const one = (l) => l[int(l.length)];
  const log = [];
  const slow = [];
  const words = ['', 'a', 'amor', 'médica que viaja no tempo', '花', '대장금', 'the', '<b>x</b>', '"\'&',
    '🙂', 'x'.repeat(200), '   ', '0', '10', '8,5', '-1', '1e9', '__proto__', 'constructor'];
  t.answer = () => r() < 0.6;
  window.open = () => null;
  const skip = (e) => e.matches('#ai-on, #covers, input[type=file]')
    || (e.tagName === 'A' && /^https?:/.test(e.getAttribute('href') || ''));
  const name = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.getAttribute('aria-label')
    || e.textContent || e.name || '').trim().slice(0, 30)}"`;
  const pointer = (e, type, x, y) => e.dispatchEvent(new PointerEvent(type,
    { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0 }));
  for (let i = 0; i < n; i++) {
    const open = t.$$('dialog[open]');
    const root = open.length ? open[open.length - 1] : document.body;
    const found = [...root.querySelectorAll('button,a,select,input,textarea,summary,[role=button],canvas,svg g')]
      .filter((e) => t.visible(e) && !e.disabled && !skip(e));
    const roll = r();
    const start = performance.now();
    let did;
    try {
      if (roll < 0.03) { open.forEach((d) => d.close()); did = 'fecha janelas'; }
      else if (roll < 0.05) { scrollTo(0, int(document.body.scrollHeight)); did = 'rola a tela'; }
      else if (roll < 0.06) {
        document.dispatchEvent(new Event('visibilitychange'));
        dispatchEvent(new Event(r() < 0.5 ? 'online' : 'offline'));
        did = 'segundo plano / rede';
      } else if (roll >= 0.11 && roll < 0.19 && !open.length) {
        const ids = ['#pick-open', '#roulette-open', '#guide-open', '#city-open', '#medals-open',
          '#themes-open', '#pair-open', '#cards-open', '#retro', '#marathon', '#add', '#news button'];
        const shown = ids.map((q) => t.$(q)).filter((e) => e && t.visible(e) && !e.disabled);
        const e = shown.length ? one(shown) : one(t.$$('nav button'));
        e.click(); did = 'abre ' + name(e);
      } else if (roll < 0.11 && !open.length) {
        const tab = one(t.$$('nav button'));
        tab.click(); did = 'aba ' + tab.textContent.trim();
      } else if (!found.length) { open.forEach((d) => d.close()); did = 'nada para tocar'; }
      else {
        // Metade das vezes pega qualquer coisa; metade prefere o que não é item de lista.
        const rest = found.filter((e) => !e.closest('#list'));
        const e = one(r() < 0.5 && rest.length ? rest : found);
        if (e.tagName === 'SELECT') {
          const o = e.options[int(e.options.length)];
          if (o) { e.value = o.value; e.dispatchEvent(new Event('change', { bubbles: true })); }
          e.dispatchEvent(new Event('input', { bubbles: true }));
          did = `escolhe ${name(e).slice(0, 20)} = ${o?.value}`;
        } else if (e.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range])')) {
          const v = one(words);
          e.value = v;
          e.dispatchEvent(new Event('input', { bubbles: true }));
          e.dispatchEvent(new Event('change', { bubbles: true }));
          if (r() < 0.3) e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          did = `digita ${name(e)} = ${v.slice(0, 20)}`;
        } else if (e.matches('canvas, svg g') || r() < 0.06) {
          const b = e.getBoundingClientRect();
          const x = b.left + r() * b.width;
          const y = b.top + r() * b.height;
          const dx = int(600) - 300;
          pointer(e, 'pointerdown', x, y);
          pointer(e, 'pointermove', x + dx / 2, y);
          pointer(e, 'pointermove', x + dx, y + int(100) - 50);
          pointer(e, r() < 0.1 ? 'pointercancel' : 'pointerup', x + dx, y);
          e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
          did = `arrasta ${name(e)} ${dx}`;
        } else {
          did = 'toca ' + name(e);
          e.click?.();
          if (r() < 0.08) { e.click?.(); e.click?.(); did += ' x3'; }
        }
      }
    } catch (error) { t.errors.push('ação falhou: ' + error.message); }
    log.push(did);
    await t.sleep(r() < 0.1 ? 250 : 15);
    const ms = performance.now() - start;
    if (ms > 2500) slow.push(`${Math.round(ms)} ms: ${did}`);
    if (t.errors.length) break;
  }
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith('doramas.')) continue;
    if (key.endsWith('.danificado')) t.errors.push('o app gravou dado que ele mesmo acha estragado: ' + key);
    try { JSON.parse(localStorage.getItem(key)); } catch { t.errors.push('dado ilegível: ' + key); }
  }
  return { log, slow, errors: t.errors.splice(0) };
}

const snapshot = () => Object.fromEntries(['watched', 'wishlist', 'custom', 'diary', 'dismissed', 'lists', 'prefs']
  .map((k) => [k, localStorage.getItem('doramas.' + k)]));
const MODES = ['ok', 'ok', 'ok', 'slow', 'slowdata', 'lag', 'data500', 'data404', 'datajunk', 'datacut', 'portal', 'down'];
const names = Object.keys(devices);

function session(seed, device) {
  return {
    name: `semente ${seed}`,
    device,
    noCheck: true,
    async run(ctx) {
      const r = rng(seed);
      const failures = [];
      const history = [];
      const fail = (what, step) => failures.push({ seed, device, step, what, last: history.slice(-25) });
      try {
        const data = user(r);
        if (data) {
          await ctx.session.eval(`(d) => { localStorage.clear(); Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, v)); }`, data);
          await ctx.reload();
        }
        let controlled = false;
        for (let step = 0; step < BATCHES && !failures.length; step++) {
          const out = await ctx.run(batch, { seed: int(r, 1e9), n: 10, webkit: ctx.device.engine === 'webkit' });
          history.push(...out.log);
          out.errors.forEach((e) => fail(e, step));
          out.slow.forEach((e) => fs.appendFileSync(OUT + '.lento', `${seed} ${device} ${e}\n`));
          if (step % 3 === 2) {
            const audit = await ctx.session.eval(`() => __t.audit()`);
            audit.forEach((e) => fail(e, step));
          }
          const roll = r();
          if (roll < 0.15) {
            if (!controlled && r() < 0.6) {
              ctx.server('ok');
              history.push('espera o app instalar');
              await ctx.sw();
              controlled = true;
            }
            let mode = one(r, MODES);
            if (mode === 'down' && !controlled) mode = 'lag';
            const before = await ctx.session.eval(`${snapshot}`);
            ctx.server(mode);
            history.push('reabre com internet ' + mode);
            await ctx.reload();
            const after = await ctx.session.eval(`${snapshot}`);
            for (const k of Object.keys(before)) {
              if (before[k] !== after[k]) fail(`dados mudaram ao reabrir: ${k}`, step);
            }
          } else if (roll < 0.2) {
            const w = one(r, [280, 320, 390, 430, 800]);
            history.push('gira/redimensiona ' + w);
            await ctx.session.resize(w, one(r, [568, 844, 390, 1100]));
          } else if (roll >= 0.26 && roll < 0.34) {
            const code = link(r);
            history.push('abre link de sessão a dois ' + code.slice(0, 40));
            await ctx.run((c) => {
              document.querySelectorAll('dialog[open]').forEach((d) => d.close());
              location.hash = 'dupla=' + c;
            }, code);
          } else if (roll < 0.26) {
            const mode = one(r, MODES);
            ctx.server(mode);
            history.push('internet vira ' + mode);
          }
        }
      } catch (e) {
        fail('falha: ' + e.message.split('\n')[0], -1);
      }
      for (const f of failures) fs.appendFileSync(OUT, JSON.stringify(f) + '\n');
      if (failures.length) throw new Error(failures.slice(0, 4).map((f) => f.what).join(' | '));
    },
  };
}

// Atualização: usa a versão publicada, troca para a nova e confere dados e versão.
const OLD = process.env.OLD || '/home/user/sim/old';
const version = (root) => /const APP = '([^']+)'/.exec(fs.readFileSync(root + '/sw.js', 'utf8'))[1];

function upgrade(seed, device) {
  return {
    name: `atualização ${seed}`,
    device,
    root: OLD,
    noCheck: true,
    async run(ctx) {
      const r = rng(seed);
      const failures = [];
      const history = [];
      const fail = (what) => failures.push(
        { seed, device, step: 'atualização', what, last: history.slice(-30) });
      const use = async (times) => {
        for (let i = 0; i < times; i++) {
          const out = await ctx.run(batch, { seed: int(r, 1e9), n: 10 });
          history.push(...out.log);
          out.errors.forEach(fail);
        }
      };
      const same = async (before, when) => {
        const after = await ctx.session.eval(`${snapshot}`);
        for (const k of Object.keys(before)) {
          if (before[k] !== after[k]) fail(`dados mudaram ${when}: ${k}`);
        }
      };
      try {
        const data = user(r);
        if (data) await ctx.session.eval(`(d) => { localStorage.clear();
          Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, v)); }`, data);
        await ctx.reload();
        await ctx.sw();
        await use(3);
        const before = await ctx.session.eval(`${snapshot}`);
        ctx.root(ROOT);
        const mode = one(r, MODES);
        history.push('PUBLICA a versão nova, internet ' + mode);
        ctx.server(mode);
        const t0 = Date.now();
        await ctx.session.goto(ctx.session.base(ctx.port));
        let items = 0;
        while (!items && Date.now() - t0 < 120000) {
          items = await ctx.session.eval(`async () => {
            await __t.sleep(2000);
            return document.querySelectorAll('#list li').length;
          }`).catch(() => 0);
        }
        const secs = Math.round((Date.now() - t0) / 1000);
        console.log(`abriu ${seed} ${device} ${mode} ${items ? secs + ' s' : 'NÃO ABRIU'}`);
        if (!items) fail('não abriu depois de publicar');
        await ctx.session.eval(`() => __t.errors.splice(0)`);
        await same(before, 'na primeira abertura depois de publicar');
        ctx.server('ok');
        await ctx.reload();
        const keys = { want: version(ROOT), gone: version(OLD) };
        await ctx.run(async ({ want, gone }) => {
          await __t.until(async () => {
            const names = await caches.keys();
            return names.includes(want) && !names.includes(gone);
          }, 40000, 'versão nova instalada ' + want);
        }, keys);
        await ctx.reload();
        await same(before, 'depois de atualizar');
        await ctx.sw();
        ctx.server('down');
        history.push('reabre sem internet');
        await ctx.reload();
        await same(before, 'sem internet depois de atualizar');
        await use(2);
        (await ctx.session.eval(`() => __t.audit()`)).forEach(fail);
      } catch (e) {
        const state = await ctx.session.eval(`async () => ({
          count: document.querySelector('#count')?.textContent,
          status: document.querySelector('#data-status')?.textContent,
          itens: document.querySelectorAll('#list li').length,
          pronto: document.readyState,
          caches: (await Promise.all((await caches.keys()).map(async (k) =>
            k + '=' + (await (await caches.open(k)).keys()).length))).join(),
          sw: await navigator.serviceWorker.getRegistration().then((g) => g && ['installing', 'waiting', 'active']
            .filter((n) => g[n]).map((n) => n + ':' + g[n].state).join()),
          erros: __t.errors.slice(0, 5),
        })`).catch((x) => 'sem resposta: ' + x.message.split('\n')[0]);
        history.push('ESTADO ' + JSON.stringify(state));
        fail('falha: ' + e.message.split('\n')[0]);
      }
      for (const f of failures) fs.appendFileSync(OUT, JSON.stringify(f) + '\n');
      if (failures.length) throw new Error(failures.slice(0, 4).map((f) => f.what).join(' | '));
    },
  };
}

const UPGRADING = process.env.TIPO === 'atualizacao';
export const scenarios = Array.from({ length: COUNT }, (_, i) => {
  const seed = FIRST + i;
  return (UPGRADING ? upgrade : session)(seed, names[seed % names.length]);
});
