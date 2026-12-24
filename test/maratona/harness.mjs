// Executa os cenários em Chromium (Android) e WebKit (iPhone) contra uma cópia servida localmente.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { chromium } from 'playwright';
const { devices, scenarios } = await import(process.env.SCEN || './scenarios.mjs');
import { helpers } from './inpage.mjs';

const ROOT = process.env.ROOT || '/home/user/sim/pub';
const TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function server(port, state) {
  const s = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (state.mode === 'down' && url.pathname !== '/__frame') return req.socket.destroy();
    if (url.pathname === '/__frame') {
      res.writeHead(200, { 'content-type': TYPES['.html'] });
      return res.end(`<!doctype html><!-- src="app.js" --><body style="margin:0"><iframe id=f src="/" style="border:0;width:${+url.searchParams.get('w')}px;height:${+url.searchParams.get('h')}px"></iframe>`);
    }
    if (url.pathname === '/__blank') { res.writeHead(200, { 'content-type': TYPES['.html'] }); return res.end('<!doctype html>'); }
    if (state.mode === 'portal' && url.pathname !== '/__frame') { res.writeHead(200, { 'content-type': TYPES['.html'] }); return res.end('<html>aceite os termos do wifi'); }
    const file = url.pathname === '/' ? '/index.html' : url.pathname;
    const data = file.startsWith('/data/');
    if (state.mode === 'slow') await sleep(data ? 4500 : 700);
    if (state.mode === 'slowdata' && data) await sleep(2500);
    if (state.mode === 'lag') await sleep(600);
    if (state.mode === 'data500' && data) { res.writeHead(500); return res.end('erro'); }
    if (state.mode === 'data404' && data) { res.writeHead(404); return res.end('nao'); }
    if (state.mode === 'datajunk' && data) { res.writeHead(200, { 'content-type': TYPES['.html'] }); return res.end('<html>portal do wifi'); }
    if (state.mode === 'datacut' && data) {
      res.writeHead(200, { 'content-type': TYPES['.json'], 'content-length': 100000 });
      res.write('{"updatedAt":"x","shows":[');
      return setTimeout(() => res.destroy(), 100);
    }
    let body;
    try { body = fs.readFileSync(path.join(state.root || ROOT, path.normalize(file))); } catch { res.writeHead(404); return res.end(); }
    // Coleta de erros e ajudantes entram antes do app, nos dois motores.
    if (file === '/index.html') body = String(body).replace('<head>', () => `<head><script>(${helpers})(${JSON.stringify(state.inject || {})})</script>`);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
    res.end(body);
  });
  return new Promise((r) => s.listen(port, () => r(s)));
}

// ---------- motores ----------
let browser;
async function chromiumSession(device) {
  browser ??= await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: device.w, height: device.h }, deviceScaleFactor: device.dpr || 2, isMobile: true, hasTouch: true,
    userAgent: device.ua, locale: 'pt-BR', timezoneId: device.tz || 'America/Sao_Paulo', acceptDownloads: true,
    colorScheme: device.scheme || 'dark', reducedMotion: 'reduce',
  });
  await context.route(/image\.tmdb\.org|cdn\.jsdelivr|omdbapi|spotify|huggingface/, (r) => r.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  page.on('crash', () => logs.push('aba travou'));
  if (device.cpu) { const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: device.cpu }); }
  return {
    logs,
    goto: (url) => page.goto(url, { waitUntil: 'load' }),
    eval: (source, arg) => page.evaluate(`(${source})(${JSON.stringify(arg ?? null)})`),
    base: (port) => `http://localhost:${port}/`,
    resize: (w, h) => page.setViewportSize({ width: w, height: h }),
    shot: (file) => page.screenshot({ path: file }),
    close: () => context.close(),
  };
}

let driver, driverPort;
async function webkitDriver(port) {
  if (driver) return;
  driverPort = port;
  driver = spawn('WebKitWebDriver', [`--port=${port}`], { stdio: 'ignore' });
  await sleep(1500);
}
const MINI = execSync('find /usr/lib -name MiniBrowser -type f | head -1').toString().trim();
async function webkitSession(device) {
  const api = async (method, p, body) => {
    const r = await fetch(`http://127.0.0.1:${driverPort}${p}`, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000) });
    const v = (await r.json()).value;
    if (v?.error) throw new Error('webkit: ' + v.error + ' ' + v.message);
    return v;
  };
  const s = await api('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: MINI, args: ['--automation'] } } } });
  const S = '/session/' + s.sessionId;
  await api('POST', S + '/window/rect', { width: Math.max(1000, device.w + 40), height: Math.max(800, device.h + 100) });
  await api('POST', S + '/timeouts', { script: 45000, pageLoad: 45000 });
  const logs = [];
  const run = (script) => api('POST', S + '/execute/async', { script, args: [] });
  return {
    logs,
    async goto(url) {
      const u = new URL(url);
      await api('POST', S + '/url', { url: `${u.origin}/__frame?w=${device.w}&h=${device.h}` });
    },
    async eval(source, arg) {
      // Roda dentro do iframe, que tem o tamanho da tela do aparelho.
      const out = await run(`const done = arguments[arguments.length - 1];
        (async () => {
          const f = document.getElementById('f');
          for (let i = 0; i < 300 && !(f.contentWindow.__t && f.contentDocument.readyState === 'complete'); i++) await new Promise((r) => setTimeout(r, 50));
          return f.contentWindow.eval(${JSON.stringify(`(${source})(${JSON.stringify(arg ?? null)})`)});
        })().then((value) => done({ value }), (e) => done({ error: String(e && e.message || e) }))`);
      if (out.error) throw new Error(out.error);
      return out.value;
    },
    base: (port) => `http://localhost:${port}/`,
    async resize(w, h) { await run(`const f = document.getElementById('f'); f.style.width = '${w}px'; f.style.height = '${h}px'; setTimeout(arguments[arguments.length - 1], 200);`); },
    async shot(file) { fs.writeFileSync(file, Buffer.from(await api('GET', S + '/screenshot'), 'base64')); },
    close: () => api('DELETE', S),
  };
}

// ---------- execução ----------
async function runOne(index, sc, port) {
  const device = devices[sc.device];
  const state = { mode: 'ok', inject: { ua: device.engine === 'webkit' ? device.ua : null, touch: device.touch } };
  const srv = await server(port, state);
  let session;
  const problems = [];
  const started = Date.now();
  try {
    session = device.engine === 'webkit' ? await webkitSession(device) : await chromiumSession(device);
    const url = session.base(port);
    const ready = () => session.eval(`async () => { await __t.ready(); }`);
    const collect = async () => {
      const errors = await session.eval(`() => __t.errors.splice(0)`).catch(() => []);
      problems.push(...errors);
    };
    await session.goto(url);
    await ready();
    if (sc.seed) {
      const seed = typeof sc.seed === 'function' ? sc.seed() : sc.seed;
      await session.eval(`(seed) => { localStorage.clear(); for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }`, seed);
      __errorsReset: await session.eval(`() => __t.errors.splice(0)`);
      await session.goto(url);
      await ready();
    }
    const ctx = {
      device, session, port,
      root: (r) => { state.root = r; },
      run: async (fn, arg) => { const src = fn.toString(); const r = await session.eval(/^async (?!function|\()/.test(src) ? src.replace(/^async /, 'async function ') : src, arg); await collect(); return r; },
      server: (mode) => { state.mode = mode; },
      reload: async () => { await collect(); await session.goto(url); await ready(); },
      sw: () => session.eval(`async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 200 && !navigator.serviceWorker.controller; i++) await __t.sleep(50); await __t.until(async () => (await caches.match(new URL('data/manifest.json', location).href)), 30000, 'dados guardados'); }`),
    };
    await sc.run(ctx);
    await collect();
    if (!sc.noCheck) problems.push(...await session.eval(`() => __t.audit()`));
    await collect();
    problems.push(...session.logs.filter((l) => !sc.allow?.some((a) => l.includes(a))));
  } catch (e) {
    problems.push('falha: ' + e.message.split('\n')[0]);
  }
  const filtered = [...new Set(problems)].filter((p) => !sc.allow?.some((a) => p.includes(a)));
  if (filtered.length && session) await session.shot(`/home/user/sim/shots/${index}.png`).catch(() => {});
  await session?.close().catch(() => {});
  srv.closeAllConnections?.();
  await new Promise((r) => srv.close(r));
  return { index, name: sc.name, device: sc.device, engine: device.engine, ms: Date.now() - started, problems: filtered };
}

const only = process.argv[2]?.split(',').map(Number);
const list = scenarios.map((s, i) => [i + 1, s]).filter(([i]) => !only || only.includes(i));
fs.mkdirSync('/home/user/sim/shots', { recursive: true });
await webkitDriver(4555);
const results = [];
let done = 0;
// WebKitWebDriver aceita uma sessão por vez; o Chromium roda em paralelo.
const N = Number(process.env.PAR || 3);
const queues = { webkit: list.filter(([, s]) => devices[s.device].engine === 'webkit'), chromium: list.filter(([, s]) => devices[s.device].engine !== 'webkit') };
const worker = async (queue, port) => {
  for (let item = queue.shift(); item; item = queue.shift()) {
    const r = await runOne(item[0], item[1], port);
    results.push(r);
    done++; if (done % 25 === 0) console.log(`.. ${done}/${list.length}`);
    if (r.problems.length) console.log(`✗ ${r.index} [${r.device}] ${r.name}\n    ${r.problems.slice(0, 8).join('\n    ')}`);
  }
};
await Promise.all([worker(queues.webkit, 8300), ...Array.from({ length: N }, (_, i) => worker(queues.chromium, 8301 + i))]);
results.sort((a, b) => a.index - b.index);
fs.writeFileSync(process.env.OUT || '/home/user/sim/result.json', JSON.stringify(results, null, 1));
console.log(`TOTAL ${results.length}, com problema ${results.filter((r) => r.problems.length).length}`);
await browser?.close();
driver?.kill();
process.exit();
