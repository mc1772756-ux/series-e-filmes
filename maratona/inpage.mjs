// Injetado antes do app: coleta erros, controla avisos e oferece ações de "usuário".
export const helpers = function (cfg) {
  if (cfg.ua) {
    Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => cfg.ua, configurable: true });
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => cfg.touch ?? 5, configurable: true });
  }
  const t = window.__t = { errors: [], alerts: [], confirms: [], answer: true, downloads: [] };
  addEventListener('error', (e) => { if (e.message) t.errors.push('erro JS: ' + e.message + ' @' + String(e.filename).split('/').pop() + ':' + e.lineno); });
  addEventListener('unhandledrejection', (e) => t.errors.push('promessa rejeitada: ' + (e.reason && e.reason.message || e.reason)));
  window.alert = (m) => { t.alerts.push(String(m)); };
  window.confirm = (m) => { t.confirms.push(String(m)); return typeof t.answer === 'function' ? t.answer(m) : t.answer; };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) { const name = this.download; fetch(this.href).then((r) => r.text()).then((text) => t.downloads.push({ name, text })); return; }
    click.call(this);
  };
  t.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  t.$ = (s) => document.querySelector(s);
  t.$$ = (s) => [...document.querySelectorAll(s)];
  t.until = async (fn, ms = 10000, what = '') => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error('não aconteceu: ' + (what || fn.toString().slice(0, 100)));
      await t.sleep(40);
    }
  };
  t.ok = (cond, what) => { if (!cond) t.errors.push('esperado: ' + what); };
  // Catálogo desenhado ou mensagem de vazio visível.
  t.ready = async () => {
    await t.until(() => document.readyState === 'complete', 20000, 'página carregada');
    await t.until(() => /\d/.test(t.$('#count')?.textContent || '') || t.$('#settings-view')?.hidden === false, 20000, 'primeira tela');
    await t.until(() => t.$$('#list li').length > 0 || !t.$('#empty').hidden, 20000, 'lista');
    if (t.$('#data-status')) await t.until(() => t.$('#data-status').textContent && !t.$('#data-status').textContent.startsWith('Guardando'), 180000, 'dados prontos');
    await t.sleep(60);
  };
  t.visible = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  t.button = (text, root = document) => [...root.querySelectorAll('button, a')].find((b) => t.visible(b) && b.textContent.trim().includes(text));
  t.click = async (target, root) => {
    const e = typeof target === 'string' ? (target.startsWith('#') || target.startsWith('.') || target.startsWith('nav') ? t.$(target) : t.button(target, root)) : target;
    if (!e) throw new Error('botão não encontrado: ' + target);
    if (e.disabled) throw new Error('botão desligado: ' + target);
    e.click();
    await t.sleep(30);
  };
  t.tab = (name) => t.click(`nav button[data-tab=${name}]`);
  t.type = async (sel, value) => {
    const e = typeof sel === 'string' ? t.$(sel) : sel;
    e.value = value;
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
    await t.sleep(30);
  };
  t.dialog = () => t.$('#detail');
  t.open = async (index = 0) => { await t.click(t.$$('#list li > button:first-child')[index]); await t.until(() => t.dialog().open, 3000, 'janela da série'); return t.dialog().querySelector('h2').textContent; };
  t.search = async (name) => { await t.type('#query', name); };
  t.close = async () => { for (const d of t.$$('dialog[open]')) d.close(); await t.sleep(30); };
  t.count = () => Number((t.$('#count').textContent.replace(/\./g, '').match(/\d+/) || [0])[0]);
  t.series = async () => { if (!t.$('#type').hidden) await t.type('#type', 'tv'); };
  t.store = (k) => JSON.parse(localStorage.getItem('doramas.' + k));
  t.field = (label, root = t.dialog()) => [...root.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith(label))?.querySelector('input, select');
  t.importFile = async (text) => {
    await t.tab('settings');
    const input = t.$('#import');
    const data = new DataTransfer();
    data.items.add(new File([text], 'b.json', { type: 'application/json' }));
    input.files = data.files;
    const before = t.alerts.length;
    input.dispatchEvent(new Event('change'));
    await t.until(() => t.alerts.length > before || input.value === '', 8000, 'importação responder');
    await t.sleep(150);
    return t.alerts.slice(before);
  };

  // Conferências gerais de tela.
  t.audit = () => {
    const out = [];
    const W = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`tela rola para o lado (${document.documentElement.scrollWidth} > ${W})`);
    for (const d of t.$$('dialog[open]')) {
      if (d.scrollWidth > d.clientWidth + 1) out.push(`janela rola para o lado (${d.scrollWidth} > ${d.clientWidth}) `
        + [...d.querySelectorAll('*')]
          .filter((e) => e.getBoundingClientRect().right > d.getBoundingClientRect().right + 1)
          .slice(0, 5)
          .map((e) => `${e.tagName}.${e.className}«${e.textContent.trim().slice(0, 40)}»`
            + Math.round(e.getBoundingClientRect().width))
          .join(' ') + ` [${d.id} ${document.documentElement.dataset.style} ${innerWidth}px]`);
    }
    const scope = t.$$('dialog[open]')[0] || document.body;
    const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX) && p !== document.body) return true; return false; };
    for (const e of scope.querySelectorAll('button, input, select, a, h1, h2, h3, strong, small, p, label')) {
      if (!t.visible(e)) continue;
      const r = e.getBoundingClientRect();
      if ((r.right > W + 1 || r.left < -1) && !scroller(e)) { out.push(`fora da tela: ${e.tagName}#${e.id}.${e.className} em ${e.parentElement.id || e.parentElement.className} "${e.textContent.trim().slice(0, 30)}" ${Math.round(r.left)}..${Math.round(r.right)} de ${W}`); break; }
    }
    for (const b of scope.querySelectorAll('button')) {
      if (!t.visible(b)) continue;
      if (b.scrollWidth > b.clientWidth + 2 && b.clientWidth > 0 && getComputedStyle(b).overflow === 'visible' && !b.closest('#map')) { out.push(`texto não cabe no botão "${b.textContent.trim().slice(0, 30)}" (${b.scrollWidth} > ${b.clientWidth})`); break; }
    }
    const bad = scope.innerText.match(/\bundefined\b|\bNaN\b|\[object [A-Za-z]+\]|\bnull\b|Invalid Date/);
    if (bad) out.push(`texto estranho na tela: ${bad[0]} em «${scope.innerText.slice(Math.max(0, bad.index - 60), bad.index + 30).replace(/\n/g, ' / ')}»`);
    // Contraste do texto sobre o fundo.
    const rgb = (c) => { const n = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; if (c.startsWith('color(srgb')) return [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1]; return [n[0], n[1], n[2], n[3] ?? 1]; };
    const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const rootBg = rgb(getComputedStyle(document.body).backgroundColor);
    const background = (e) => {
      const layers = [];
      for (let p = e; p; p = p.parentElement) { const c = rgb(getComputedStyle(p).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] >= 1) break; }
      return layers.reverse().reduce((base, c) => base.map((v, i) => i < 3 ? v * (1 - c[3]) + c[i] * c[3] : 1), rootBg);
    };
    const seen = new Set();
    for (const e of scope.querySelectorAll('button, a, h1, h2, h3, strong, small, p, label, em, span')) {
      if (!t.visible(e) || e.closest('.poster, .pic, .disc, [disabled], .future') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const s = getComputedStyle(e);
      const [a, b] = [lum(rgb(s.color)), lum(background(e))].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const need = parseFloat(s.fontSize) >= 18.6 ? 3 : 4.3;
      const key = `${e.tagName}.${e.className}`;
      if (ratio < need && !seen.has(key)) { seen.add(key); out.push(`contraste baixo ${ratio.toFixed(1)}: ${key} "${e.textContent.trim().slice(0, 25)}" [${document.documentElement.dataset.style}/${document.documentElement.dataset.mode}] ${e.parentElement.outerHTML.slice(0, 220)} cor ${s.color} fundo ${background(e).map(Math.round)}`); }
      if (seen.size > 3) break;
    }
    return out;
  };
}.toString();
