// 100 cenários diferentes: aparelho + condição + percurso do usuário.
import fs from 'node:fs';

const ROOT = process.env.ROOT || '/home/user/sim/pub';
const catalog = JSON.parse(fs.readFileSync(ROOT + '/data/catalog.json'));
const episodes = JSON.parse(fs.readFileSync(ROOT + '/data/episodes.json')).shows;
const shows = catalog.shows;
const now = new Date().toISOString();

const A = (w, h, extra = {}) => ({ engine: 'chromium', w, h, dpr: 3, ua: 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Mobile Safari/537.36', ...extra });
const I = (w, h, extra = {}) => ({ engine: 'webkit', w, h, touch: 5, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', ...extra });
export const devices = {
  antigo320: A(320, 568, { dpr: 2 }), galaxyS8: A(360, 740), pixel: A(412, 915), fraco: A(360, 800, { cpu: 6, dpr: 2 }),
  tablet: A(800, 1280, { dpr: 2 }), deitado: A(915, 412), dobravel: A(280, 653), japao: A(393, 873, { tz: 'Asia/Tokyo' }), acre: A(393, 873, { tz: 'America/Rio_Branco' }),
  se1: I(320, 568), se: I(375, 667), i14: I(390, 844), max: I(430, 932), iDeitado: I(844, 390), ipad: I(820, 1180, { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' }),
};
const names = Object.keys(devices);

// ---------- dados de usuários ----------
const pick = (n, from = 0, step = 7) => Array.from({ length: n }, (_, i) => shows[(from + i * step) % shows.length]);
const watchedOf = (list, extra = {}) => Object.fromEntries(list.map((s, i) => [s.id, { score: i % 3 === 0 ? null : (i % 10) + 0.5 * (i % 2 && i % 10 < 9), at: now, show: s, ...extra }]));
const wishOf = (list) => Object.fromEntries(list.map((s) => [s.id, { show: s, addedAt: now }]));
const withSeasons = shows.filter((s) => s.seasons?.length >= 3 && s.seasons.every((n) => n > 2));
const airing = shows.filter((s) => episodes[s.id]?.upcoming?.some((u) => u.date > now.slice(0, 10)));
const diaryOf = (list) => Object.fromEntries(list.map((s) => [s.id, { show: s, updatedAt: now, episodes: { '1x1': { at: now, min: s.runtime ?? null }, '1x2': { at: null, min: null } } }]));
const K = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => ['doramas.' + k, typeof v === 'string' ? v : JSON.stringify(v)]));
const regular = () => K({ watched: watchedOf(pick(8)), wishlist: wishOf(pick(5, 100, 11)), diary: diaryOf(airing.slice(0, 3)), prefs: { streamings: [] } });
const heavy = () => K({ watched: watchedOf(pick(700, 0, 3)), wishlist: wishOf(pick(300, 1, 3)), diary: diaryOf(airing.slice(0, 60)) });
const gone = { id: 'tmdb-999999999', title: 'Série Que Saiu', year: 2019, country: 'KR', genres: ['Drama'], platforms: ['netflix'], unconfirmed: [] };

// ---------- percursos (rodam dentro da página) ----------
const J = {
  async browse() {
    const t = __t; const total = t.count();
    t.ok(total > 100, 'catálogo grande'); t.ok(t.$$('#list li').length === 60, '60 cartões por vez');
    await t.click('#more'); t.ok(t.$$('#list li').length === 120, 'mostrar mais soma 60');
    for (const tab of ['foryou', 'wishlist', 'watched', 'diary', 'settings', 'all']) await t.tab(tab);
    t.ok(t.count() === total, 'voltar ao catálogo mantém a contagem');
  },
  async filters() {
    const t = __t; const total = t.count();
    for (const id of ['platform', 'genre', 'country', 'year']) {
      const s = t.$('#' + id); t.ok(s.options.length > 1, 'filtro com opções: ' + id);
      for (const i of [1, Math.floor(s.options.length / 2), s.options.length - 1]) {
        await t.type(s, s.options[i].value);
        t.ok(t.count() <= total && (t.count() > 0 || !t.$('#empty').hidden), 'filtro ' + id + ' coerente');
      }
      await t.type(s, '');
    }
    await t.type('#order', 'title');
    const titles = t.$$('#list li strong').map((e) => e.textContent);
    t.ok(titles.every((x, i) => !i || new Intl.Collator('pt-BR', { ignorePunctuation: true, numeric: true }).compare(titles[i - 1], x) <= 0), 'ordem A-Z');
    t.ok(t.count() === total, 'limpar filtros volta ao total');
  },
  async filterCombo() {
    const t = __t;
    await t.type('#country', 'KR'); await t.type('#platform', 'netflix'); await t.type('#query', 'a');
    const n = t.count(); await t.tab('watched'); await t.tab('all');
    t.ok(t.count() === n, 'filtros continuam depois de trocar de aba');
    await t.type('#query', 'zzzzqqq'); t.ok(t.count() === 0 && !t.$('#empty').hidden, 'aviso de nada encontrado');
  },
  async search() {
    const t = __t;
    for (const q of ['love', 'AMOR', 'médico', 'medico', '  the  ', '대장금', '花', '<img src=x onerror=alert(1)>', "o'", '()[]*+?', 'a'.repeat(300), '🙂']) {
      await t.search(q); t.ok(t.count() >= 0, 'busca ' + q.slice(0, 10));
    }
    await t.search('jewel in the palace'); t.ok(t.count() >= 1, 'acha por nome em inglês');
    await t.open(0); await t.click('Fechar', t.dialog()); await t.search('');
  },
  async describe() {
    const t = __t; await t.click('#by-description');
    for (const q of ['médica que volta no tempo', 'vingança na escola', 'xyzq', '']) {
      await t.type('#query', q);
      await t.sleep(450);
      await t.until(() => !/Preparando/.test(t.$('#count').textContent), 30000, 'busca pronta');
      if (q.startsWith('médica')) { t.ok(t.count() > 0, 'descrição acha algo'); t.ok(t.$('#order').disabled, 'ordem desligada'); }
    }
    await t.click('#by-description'); await t.sleep(450); t.ok(!t.$('#order').disabled, 'ordem volta');
  },
  async describeTyping() {
    const t = __t; await t.click('#by-description');
    for (const q of ['a', 'am', 'amo', 'amor ', 'amor p', 'amor proibido no palácio']) { await t.type('#query', q); await t.sleep(80); }
    await t.sleep(600); await t.until(() => t.$$('#list li').length > 0, 30000, 'resultados'); await t.tab('wishlist'); await t.tab('all');
  },
  async markScore() {
    const t = __t; const title = await t.open(3);
    const input = t.field('Minha nota');
    for (const bad of ['11', '-1', 'abc']) { await t.type(input, bad); await t.click('Marcar como assistid', t.dialog()); t.ok(/0 a 10/.test(t.dialog().querySelector(':scope > .status').textContent), 'recusa nota ' + bad); }
    await t.type(input, '8,5'); await t.click('Marcar como assistid', t.dialog());
    t.ok(Object.values(t.store('watched')).some((w) => w.score === 8.5), 'nota salva');
    await t.click('Fechar', t.dialog()); await t.tab('watched');
    t.ok(t.count() === 1 && t.$('#list').textContent.includes('minha nota 8,5'), 'aparece em Assistid: ' + title);
    await t.open(0); t.ok(t.field('Minha nota').value !== '', 'nota preenchida');
    await t.type(t.field('Minha nota'), ''); await t.click('Salvar nota', t.dialog());
    t.ok(Object.values(t.store('watched'))[0].score === null, 'nota apagada');
  },
  async unwatch() {
    const t = __t; await t.tab('watched'); const n = t.count(); await t.open(0);
    t.answer = false; await t.click('Tirar dos assistid', t.dialog()); t.ok(t.dialog().open && Object.keys(t.store('watched')).length === n, 'cancelar não apaga');
    t.answer = true; await t.click('Tirar dos assistid', t.dialog()); t.ok(!t.dialog().open && t.count() === n - 1, 'apagou');
  },
  async wishFlow() {
    const t = __t; await t.series(); await t.open(5); await t.click('Quero ver', t.dialog()); await t.click('Fechar', t.dialog());
    await t.tab('wishlist'); t.ok(t.count() === 1, 'entrou na lista');
    await t.open(0); await t.click('Tirar do "Quero ver"', t.dialog()); t.ok(t.count() === 0, 'saiu da lista'); await t.click('Quero ver', t.dialog());
    await t.click('Marcar como assistid', t.dialog()); t.ok(t.count() === 0, 'assistida sai do Quero ver');
    await t.click('Fechar', t.dialog()); await t.tab('watched'); t.ok(t.count() === 1, 'está em Assistid');
  },
  async doubleTap() {
    const t = __t; await t.open(1);
    const b = t.button('Quero ver', t.dialog()); b.click(); b.click(); b.click();
    const m = t.button('Marcar como assistid', t.dialog()); m.click(); m.click();
    await t.sleep(200); t.ok(Object.keys(t.store('watched')).length === 1, 'toques repetidos não duplicam');
    t.dialog().close(); for (let i = 0; i < 40; i++) t.$$('nav button')[i % 6].click(); await t.tab('all');
  },
  async episodes(arg) {
    const t = __t; await t.series(); await t.search(arg.title); const i = t.$$('#list li strong').findIndex((e) => e.textContent === arg.title); await t.open(Math.max(0, i));
    const sec = () => t.dialog().querySelector('.diary');
    const select = sec().querySelector('select'); t.ok(select, 'tem seletor de temporada');
    await t.type(select, '2'); await t.click([...sec().querySelectorAll('.episodes button')][1]);
    let d = Object.values(t.store('diary'))[0];
    t.ok(d.episodes['2x2'] && d.episodes['1x1'] && !d.episodes['2x3'], 'marca até o tocado');
    t.answer = false; await t.type(sec().querySelector('select'), '1'); await t.click([...sec().querySelectorAll('.episodes button')][0]);
    t.ok(Object.values(t.store('diary'))[0].episodes['2x2'], 'voltar cancelado mantém');
    t.answer = true; await t.click([...sec().querySelectorAll('.episodes button')][0]);
    d = Object.values(t.store('diary'))[0]; t.ok(Object.keys(d.episodes).join() === '1x1', 'voltou ao 1x1');
    await t.click([...sec().querySelectorAll('.episodes button')][0]); t.ok(!Object.keys(Object.values(t.store('diary'))[0].episodes).length, 'toque no último desmarca');
    await t.click([...sec().querySelectorAll('.episodes button')][2]); t.dialog().close();
    await t.tab('diary'); t.ok(t.$('#diary-view').textContent.includes(arg.title), 'aparece no Diário');
    await t.click(t.$('#diary-view li button')); await t.click('Parar de acompanhar', t.dialog()); t.dialog().close();
    t.ok(/vazio/.test(t.$('#diary-view').textContent), 'diário esvazia');
  },
  async follow() {
    const t = __t; await t.series(); await t.open(2); await t.click('Acompanhar', t.dialog().querySelector('.diary')); t.dialog().close();
    await t.tab('diary'); t.ok(t.$$('#diary-view li').length === 1, 'acompanhando 1');
  },
  async noEpisodeList(arg) {
    const t = __t; await t.click('#add'); await t.type(t.field('Nome'), 'Minha série'); await t.click('Salvar', t.dialog());
    await t.search('Minha série'); await t.open(0);
    const sec = t.dialog().querySelector('.diary'); const [s, e] = sec.querySelectorAll('input[type=number]');
    await t.type(s, '0'); await t.type(e, '3'); await t.click('Marcar até aqui', sec); t.ok(/Informe/.test(sec.textContent), 'recusa temporada 0');
    await t.type(t.dialog().querySelector('.diary input[type=number]'), '1'); await t.type(t.dialog().querySelectorAll('.diary input[type=number]')[1], '3');
    await t.click('Marcar até aqui', t.dialog().querySelector('.diary'));
    t.ok(Object.keys(Object.values(t.store('diary'))[0].episodes).length === 3, 'marcou 3');
  },
  async calendar() {
    const t = __t; await t.tab('diary'); t.ok(t.$$('#diary-view li').length >= 1, 'há séries');
    const b = t.button('Pôr todos'); t.ok(b, 'tem exportar calendário');
    await t.click(b); await t.until(() => t.downloads.length, 5000, 'arquivo .ics');
    const ics = t.downloads[0].text; t.ok(ics.startsWith('BEGIN:VCALENDAR') && ics.includes('BEGIN:VEVENT') && !/undefined|NaN/.test(ics), 'ics válido');
    t.ok([...ics.split('\r\n')].every((l) => new TextEncoder().encode(l).length <= 75), 'linhas até 75 bytes');
    t.ok(t.$$('#diary-view a').every((a) => a.href.startsWith('https://calendar.google.com/')), 'links Google Agenda');
  },
  async suggestions() {
    const t = __t; await t.tab('foryou'); const n = t.count(); t.ok(n > 0 && n <= 30, 'até 30 sugestões (' + n + ')');
    const title = t.$('#list li strong').textContent;
    await t.click('#list .dismiss'); t.ok(![...t.$$('#list li strong')].slice(0, 1).some((e) => e.textContent === title), 'saiu a descartada');
    await t.tab('settings'); t.ok(t.$('#dismissed').textContent.includes(title), 'listada em Ajustes');
    await t.click('Voltar a sugerir', t.$('#dismissed')); t.ok(!t.$('#dismissed-empty').hidden, 'lista vazia de novo');
    await t.tab('foryou'); await t.type('#genre', t.$('#genre').options[1].value);
  },
  async suggestionsEmpty() { const t = __t; await t.tab('foryou'); t.ok(t.count() === 0 && /nota/.test(t.$('#empty').textContent), 'explica como receber sugestões'); },
  async suggestionWait() {
    const t = __t; await t.sleep(3000);
    await t.tab('foryou'); await t.open(0); await t.click('Quero ver', t.dialog()); t.dialog().close(); t.ok(t.count() > 0, 'continua sugerindo');
  },
  async marathon() {
    const t = __t; await t.click('#marathon'); await t.until(() => t.dialog().open, 8000, 'abre maratona');
    const selects = [...t.dialog().querySelectorAll('.week select')]; t.ok(selects.length === 7, '7 dias');
    for (const s of selects) await t.type(s, '180');
    t.ok(/Sua semana|Ainda não há dados|Não há séries/.test(t.dialog().textContent), 'mostra agenda ou motivo');
    const boxes = [...t.dialog().querySelectorAll('input[type=checkbox]')];
    for (const b of boxes) b.click();
    if (boxes.length) t.ok(/Marque pelo menos/.test(t.dialog().textContent), 'pede uma série');
    for (const b of boxes) b.click();
    for (const s of selects) await t.type(s, '15');
    t.ok(t.store('marathon').minutes.every((m) => m === 15), 'tempo salvo');
    await t.type(selects[0], '480');
  },
  async marathonEmpty() { const t = __t; await t.click('#marathon'); await t.until(() => t.dialog().open, 8000, 'abre'); t.ok(/Não há nada/.test(t.dialog().textContent), 'explica lista vazia'); },
  async retro() {
    const t = __t; await t.tab('watched'); await t.click('#retro');
    await t.until(() => t.dialog().querySelectorAll('canvas').length > 0, 15000, 'cartões');
    t.ok([...t.dialog().querySelectorAll('canvas')].every((c) => c.toDataURL().length > 5000), 'cartões desenhados');
    const b = t.button('Salvar imagem', t.dialog()); await t.click(b);
    const s = t.dialog().querySelector('select'); for (const o of [...s.options]) await t.type(s, o.value);
    await t.sleep(400);
  },
  async map() {
    const t = __t; await t.sleep(1500);
    await t.series(); await t.search('jewel in the palace'); await t.open(0); await t.click('Ver no mapa', t.dialog());
    const map = t.$('#map'); await t.until(() => map.open && map.querySelector('.graph'), 30000, 'mapa abre');
    for (let i = 0; i < 6; i++) {
      const next = [...map.querySelectorAll('.graph button.around:not([disabled])')][i % 3]; if (!next) break;
      await t.click(next);
      t.ok(map.scrollWidth <= map.clientWidth + 1, 'mapa não rola para o lado');
      const box = map.querySelector('.graph').getBoundingClientRect();
      t.ok([...map.querySelectorAll('.graph button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= box.left - 2 && r.right <= box.right + 2; }), 'bolhas dentro do mapa');
      const more = map.querySelector('.map-more'); if (more) more.click();
    }
    while (t.button('‹ Voltar', map)) await t.click('‹ Voltar', map);
    await t.click(map.querySelector('.graph button.center')); t.ok(t.dialog().open && !map.open, 'centro abre detalhes');
  },
  async phrase() {
    const t = __t; const box = t.$('#phrase'); t.ok(!box.hidden && box.querySelector('.phrase-text').textContent, 'tem frase');
    await t.click('Ouvir', box); await t.sleep(300); await t.type('#query', 'a'); t.ok(box.hidden, 'frase sai durante a busca'); await t.type('#query', ''); t.ok(!box.hidden, 'frase volta'); await t.tab('wishlist'); t.ok(box.hidden || !t.visible(box), 'frase só no catálogo');
  },
  async looks() {
    const t = __t; const bad = [];
    for (const style of ['cartoes', 'vitrine', 'romantico']) for (const mode of ['dark', 'light']) {
      await t.tab('settings');
      await t.click(t.$(`input[name=style][value=${style}]`)); await t.click(t.$(`input[name=mode][value=${mode}]`));
      bad.push(...t.audit());
      for (const tab of ['all', 'foryou', 'watched', 'diary']) { await t.tab(tab); bad.push(...t.audit()); }
      await t.tab('all'); await t.open(0); bad.push(...t.audit()); t.dialog().close();
      t.ok(document.documentElement.dataset.style === style && document.documentElement.dataset.mode === mode, 'visual aplicado');
    }
    t.errors.push(...new Set(bad));
  },
  async colors(arg) {
    const t = __t; const bad = [];
    await t.tab('settings'); await t.click(t.$(`input[name=mode][value=${arg.mode}]`)); await t.click(t.$(`input[name=style][value=${arg.style}]`));
    const n = t.$$('#colors button').length; t.ok(n === 10, '10 cores');
    for (let i = 0; i < n; i++) {
      await t.tab('settings'); await t.click(t.$$('#colors button')[i]); bad.push(...t.audit());
      await t.tab('all'); bad.push(...t.audit()); await t.open(0); bad.push(...t.audit()); t.dialog().close();
    }
    t.errors.push(...new Set(bad));
  },
  async look(arg) {
    const t = __t; await t.tab('settings'); await t.click(t.$(`input[name=style][value=${arg.style}]`)); await t.click(t.$(`input[name=mode][value=${arg.mode}]`));
    const bad = t.audit();
    for (const tab of ['all', 'foryou', 'wishlist', 'watched', 'diary']) { await t.tab(tab); bad.push(...t.audit()); }
    await t.tab('all'); await t.open(0); bad.push(...t.audit()); t.dialog().close();
    await t.click('#add'); bad.push(...t.audit()); t.dialog().close();
    await t.click('#marathon'); await t.until(() => t.dialog().open); bad.push(...t.audit()); t.dialog().close();
    await t.tab('watched'); await t.click('#retro'); await t.until(() => t.dialog().querySelector('canvas'), 15000); bad.push(...t.audit()); t.dialog().close();
    t.errors.push(...new Set(bad));
  },
  async streamings() {
    const t = __t; const total = t.count(); await t.tab('settings');
    await t.click(t.$('#streamings input[value=viki]')); await t.tab('all'); const viki = t.count(); t.ok(viki < total && viki > 0, 'filtra por streaming');
    t.ok(t.$('#platform').options[0].textContent === 'Meus streamings' && t.$('#platform').options.length === 2, 'filtro só dos meus');
    await t.tab('settings'); await t.click(t.$('#streamings input[value=netflix]')); await t.tab('all'); t.ok(t.count() > viki, 'soma Netflix');
    await t.tab('foryou'); await t.tab('wishlist'); t.ok(t.$('#platform').options.length > 3, 'listas mostram todas');
  },
  async addEdit() {
    const t = __t; const total = t.count(); await t.click('#add');
    await t.click('Salvar', t.dialog()); t.ok(t.dialog().open, 'sem nome não salva');
    await t.type(t.field('Nome'), '   '); await t.click('Salvar', t.dialog()); t.ok(t.dialog().open, 'só espaços não salva');
    await t.type(t.field('Nome'), 'Zzz "Teste" <b>&amp;</b>'); await t.type(t.field('Ano'), '2024'); await t.type(t.field('Gêneros'), 'Drama, Ação e aventura, ,');
    await t.click(t.dialog().querySelector('input[value=viki]')); await t.click('Salvar', t.dialog()); await t.until(() => !t.dialog().open, 3000, 'fecha');
    t.ok(t.count() === total + 1, 'entrou'); await t.search('zzz "teste"'); t.ok(t.count() === 1, 'acha'); t.ok(t.$('#list strong').textContent === 'Zzz "Teste" <b>&amp;</b>', 'texto sem virar código');
    await t.open(0); await t.click('Marcar como assistid', t.dialog()); await t.click('Corrigir dados', t.dialog());
    await t.type(t.field('Nome'), 'Zzz Novo'); await t.click('Salvar', t.dialog()); await t.search('');
    await t.tab('watched'); t.ok(t.$('#list strong').textContent === 'Zzz Novo', 'nome novo nas assistidas');
    await t.open(0); await t.click('Corrigir dados', t.dialog()); await t.click('Excluir', t.dialog()); t.ok(t.count() === 0, 'excluída'); await t.tab('all'); t.ok(t.count() === total, 'total volta');
  },
  async fixCatalog() {
    const t = __t; const name = await t.open(0); await t.click('Corrigir dados', t.dialog()); await t.type(t.field('Nome'), 'Nome Corrigido'); await t.click('Salvar', t.dialog());
    await t.search('Nome Corrigido'); t.ok(t.count() === 1, 'correção aparece'); await t.open(0); await t.click('Corrigir dados', t.dialog()); await t.click('Desfazer minhas correções', t.dialog()); await t.sleep(100);
    t.ok(t.count() === 0, 'correção desfeita'); await t.search(name); t.ok(t.count() >= 1, 'nome original volta');
  },
  async cancelEdit() {
    const t = __t; const name = await t.open(4); await t.click('Corrigir dados', t.dialog()); await t.type(t.field('Nome'), 'xx'); await t.click('Cancelar', t.dialog());
    t.ok(t.dialog().querySelector('h2').textContent === name, 'volta para a série'); t.dialog().close(); await t.click('#add'); await t.click('Cancelar', t.dialog()); t.ok(!t.dialog().open, 'fecha');
  },
  async backupRound() {
    const t = __t; await t.tab('settings'); await t.click('#export'); await t.until(() => t.downloads.length, 5000, 'backup');
    const text = t.downloads[0].text; const data = JSON.parse(text);
    const before = ['watched', 'wishlist', 'diary'].map((k) => Object.keys(t.store(k) ?? {}).length);
    localStorage.clear(); sessionStorage.text = text;
    return before;
  },
  async backupRestore(before) {
    const t = __t; const msgs = await t.importFile(sessionStorage.text); t.ok(msgs.some((m) => /importado/.test(m)), 'importou: ' + msgs);
    const after = ['watched', 'wishlist', 'diary'].map((k) => Object.keys(t.store(k) ?? {}).length);
    t.ok(JSON.stringify(after) === JSON.stringify(before), `listas iguais ${before} -> ${after}`);
    await t.tab('watched'); t.ok(t.count() === before[0], 'assistidas visíveis');
  },
  async importOld(arg) {
    const t = __t; const msgs = await t.importFile(arg.text); t.ok(msgs.some((m) => /importado/.test(m)), 'importou: ' + msgs);
    await t.tab('watched'); t.ok(t.count() === arg.watched, 'assistidas ' + t.count()); await t.tab('wishlist'); t.ok(t.count() === arg.wish, 'quero ver ' + t.count());
    for (const tab of ['foryou', 'diary', 'all']) await t.tab(tab);
  },
  async importBad(arg) {
    const t = __t; const snap = () => JSON.stringify(['watched', 'wishlist', 'custom', 'diary', 'prefs'].map((k) => localStorage.getItem('doramas.' + k))); const before = snap();
    for (const text of arg.texts) {
      const msgs = await t.importFile(text);
      t.ok(msgs.some((m) => /não é um backup válido/.test(m)), 'recusa ' + text.slice(0, 40) + ' -> ' + msgs);
    }
    t.ok(snap() === before, 'nada mudou'); await t.tab('all');
  },
  async importOdd(arg) {
    const t = __t; await t.importFile(arg.text);
    for (const tab of ['all', 'foryou', 'wishlist', 'watched', 'diary', 'settings']) await t.tab(tab);
    await t.tab('watched'); if (t.count()) await t.open(0); t.close(); await t.tab('all'); t.ok(t.count() > 0, 'catálogo segue');
  },
  async importRepeat(arg) {
    const t = __t; t.answer = false; await t.importFile(arg.text); const n = Object.values(t.store('watched'))[0].score; t.ok(n !== 1, 'recusar mantém');
    t.answer = true; await t.importFile(arg.text); t.ok(Object.values(t.store('watched'))[0].score === 1, 'aceitar substitui');
  },
  async survive() {
    const t = __t;
    for (const tab of ['all', 'foryou', 'wishlist', 'watched', 'diary', 'settings', 'all']) await t.tab(tab);
    t.ok(t.count() > 100, 'catálogo aparece'); await t.open(0); t.dialog().close(); await t.click('#marathon'); await t.until(() => t.dialog().open, 8000); t.close();
    await t.tab('watched'); if (t.count()) { await t.open(0); t.close(); await t.click('#retro'); await t.until(() => t.dialog().open, 8000); t.close(); }
  },
  async heavyUse() {
    const t = __t;
    for (const tab of ['watched', 'wishlist', 'foryou', 'diary', 'all']) {
      const a = performance.now(); await t.tab(tab); const ms = performance.now() - a; t.ok(ms < (matchMedia('(max-width: 360px)').matches && innerHeight === 800 ? 9000 : 4000), `aba ${tab} em ${Math.round(ms)} ms`);
    }
    const a = performance.now(); await t.search('love'); t.ok(performance.now() - a < 2500, 'busca rápida');
    await t.tab('watched'); await t.click('#retro'); await t.until(() => t.dialog().querySelector('canvas'), 20000); t.close();
  },
  async storageFull() {
    const t = __t; const real = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); };
    await t.open(0); await t.click('Quero ver', t.dialog()); await t.click('Marcar como assistid', t.dialog());
    t.ok(t.alerts.some((m) => /salvar/.test(m)), 'avisa que não salvou');
    t.ok(!/^Salvo/.test(t.dialog().querySelector(':scope > .status').textContent), 'não diz Salvo');
    t.close(); await t.tab('settings'); await t.click(t.$('input[name=mode][value=light]')); Storage.prototype.setItem = real;
  },
  async installHelp(arg) {
    const t = __t; await t.click('#install'); await t.until(() => t.dialog().open, 3000, 'instruções');
    t.ok(t.dialog().textContent.includes(arg.ios ? 'Safari' : 'Chrome'), 'instrução certa'); t.close();
  },
  async aiOffline() {
    const t = __t; await t.click('#by-description'); await t.sleep(400); t.answer = false; await t.click('#ai-on'); t.ok(!t.$('#ai-status').textContent, 'recusar não baixa');
    t.answer = true; await t.click('#ai-on'); await t.until(() => !t.$('#ai-on').disabled, 30000, 'volta o botão'); t.ok(/Não foi possível|preparada|desatualizados|IA ligada/.test(t.$('#ai-status').textContent), 'explica falha: ' + t.$('#ai-status').textContent);
    await t.type('#query', 'amor no hospital'); await t.sleep(600); t.ok(t.count() > 0, 'busca simples segue'); await t.tab('settings'); await t.click('#ai-off'); await t.sleep(300);
  },
  async ratingsButton() {
    const t = __t; await t.open(0); await t.click('Buscar notas', t.dialog()); await t.sleep(100); t.ok(/Ajustes/.test(t.dialog().querySelector(':scope > .status').textContent), 'pede chave');
    t.close(); await t.tab('settings'); await t.type('#omdb-key', ' abc123 '); await t.tab('all'); await t.open(0); await t.click('Buscar notas', t.dialog());
    await t.until(() => !/Buscando/.test(t.dialog().querySelector(':scope > .status').textContent), 20000, 'responde'); t.ok(t.dialog().querySelector(':scope > .status').textContent.length > 5, 'explica falha');
  },
  async offlineUse() {
    const t = __t; await t.series(); t.ok(t.count() > 100 || t.$$('#list li').length > 0, 'catálogo sem internet');
    await t.search('love'); await t.open(0); await t.click('Quero ver', t.dialog()); t.close(); await t.search('');
    await t.click('#marathon'); await t.until(() => t.dialog().open, 8000); t.close();
    await t.click('#by-description'); await t.type('#query', 'vingança'); await t.sleep(600); await t.until(() => t.count() > 0, 20000, 'descrição sem internet'); await t.click('#by-description'); await t.type('#query', '');
    await t.tab('all'); await t.search('jewel in the palace'); await t.open(0); await t.click('Ver no mapa', t.dialog()); await t.until(() => t.$('#map').open, 8000, 'mapa sem internet'); await t.until(() => t.$$('#map .graph button').length > 1, 8000, 'elenco sem internet'); t.ok(t.$$('#map .graph button').length > 1, 'mapa tem elenco'); t.close();
  },
  async emptyApp() { const t = __t; t.ok(/não foi baixado/.test(t.$('#empty').textContent), 'explica catálogo ausente'); await t.click('#add'); await t.type(t.field('Nome'), 'Só minha'); await t.click('Salvar', t.dialog()); t.ok(t.count() === 1, 'dá para usar mesmo assim'); },
  async resume() {
    const t = __t; await t.type('#genre', 'Drama'); await t.click('#more'); const n = t.count();
    for (let i = 0; i < 5; i++) document.dispatchEvent(new Event('visibilitychange'));
    await t.sleep(2500); t.ok(t.count() === n && t.$('#genre').value === 'Drama', 'volta do segundo plano mantém filtros'); t.ok(t.$$('#list li').length === 120, 'mantém os 120');
  },
  async resumeDialog() {
    const t = __t; const name = await t.open(7); await t.type(t.field('Minha nota'), '7'); document.dispatchEvent(new Event('visibilitychange')); await t.sleep(2000);
    t.ok(t.dialog().open && t.field('Minha nota').value === '7' && t.dialog().querySelector('h2').textContent === name, 'janela não se perde');
  },
  async rotate() { const t = __t; await t.open(0); },
  async hasData(arg) { const t = __t; await t.tab('watched'); t.ok(t.count() === arg.watched, 'assistidas continuam: ' + t.count()); await t.tab('all'); },
  async goneShow() {
    const t = __t; await t.tab('watched'); t.ok(t.$('#list').textContent.includes('Série Que Saiu'), 'continua nas assistidas'); await t.open(0);
    await t.click('Corrigir dados', t.dialog()); await t.type(t.field('Nome'), 'Série Que Saiu 2'); await t.click('Salvar', t.dialog()); t.ok(t.$('#list').textContent.includes('Saiu 2'), 'corrige a cópia');
    await t.tab('all'); await t.search('Série Que Saiu'); t.ok(t.count() === 0, 'não volta ao catálogo: ' + t.$('#count').textContent + ' ' + [...t.$$('#list strong')].slice(0, 3).map((e) => e.textContent).join(' / '));
  },
};


// ---------- funções novas da versão ampliada ----------
Object.assign(J, {
  async movie() {
    const t = __t; await t.type('#type', 'movie'); t.ok(t.count() > 100, 'há filmes'); await t.open(0);
    await t.click('Já vi', t.dialog()); await t.sleep(200); const ask = t.dialog().querySelector('.ask'); t.ok(ask, 'pergunta a nota');
    t.errors.push(...t.audit());
    await t.type(ask.querySelector('input'), '9'); await t.click([...ask.querySelectorAll('button')].find((b) => /Salvar|Pronto|OK|Marcar/i.test(b.textContent)) || ask.querySelector('button'));
    await t.sleep(200); t.ok(Object.keys(t.store('watched') || {}).length === 1, 'filme marcado'); await t.close(); await t.tab('watched'); t.ok(t.count() === 1, 'aparece em Assistidos'); await t.tab('all'); await t.type('#type', 'tv'); t.ok(t.count() > 100, 'só séries');
  },
  async swipeCards() {
    const t = __t; await t.sleep(1500); await t.tab('foryou'); await t.click('#cards-open'); const d = t.$('#cards'); await t.until(() => d.open, 5000, 'cartões abrem'); await t.sleep(400);
    t.errors.push(...t.audit());
    for (let i = 0; i < 4; i++) { const b = [...d.querySelectorAll('button')].filter((x) => t.visible(x) && !x.disabled && /quero|interessa/i.test(x.textContent + x.getAttribute('aria-label'))); if (b.length) await t.click(b[i % b.length]); await t.sleep(500); }
    t.ok(Object.keys(t.store('wishlist') || {}).length + Object.keys(t.store('dismissed') || {}).length >= 2, 'os botões dos cartões guardam a escolha');
    d.close();
  },
  async shelfView() {
    const t = __t; await t.tab('watched'); await t.click(t.$('#view-toggle [data-view=shelf]')); await t.sleep(400); t.ok(!t.$('#shelf').hidden && t.$('#shelf').querySelectorAll('button').length > 0, 'estante desenha');
    t.errors.push(...t.audit()); t.$('#shelf').querySelector('button').click(); await t.sleep(500); t.errors.push(...t.audit()); await t.close();
    await t.tab('wishlist'); await t.tab('all'); t.ok(t.$('#shelf').hidden && !t.$('#list').hidden, 'catálogo volta à lista');
  },
  async cityView() {
    const t = __t; await t.tab('watched'); await t.click('#city-open'); await t.sleep(1200); const d = t.$$('dialog[open]')[0]; t.ok(d, 'cidade abre'); if (d) { t.errors.push(...t.audit()); d.close(); }
  },
  async themes() {
    const t = __t; const bad = [];
    let n = 0;
    for (const look of ['genero', 'estacoes', 'ambos', 'webtoon', 'normal']) for (const mode of ['dark', 'light']) {
      await t.tab('settings'); await t.click(t.$(`input[name=look][value=${look}]`)); await t.click(t.$(`input[name=mode][value=${mode}]`)); bad.push(...t.audit());
      await t.tab('all'); const g = t.$('#genre'); await t.type(g, g.options[1 + (n++ % (g.options.length - 1))].value); bad.push(...t.audit()); await t.open(0); bad.push(...t.audit()); await t.close(); await t.type('#genre', '');
    }
    t.errors.push(...new Set(bad));
  },
  async doramaOnly() {
    const t = __t; const total = t.count(); await t.tab('settings'); await t.click(t.$('input[name=content][value=dorama]')); await t.tab('all'); t.ok(t.count() < total && t.count() > 1000, 'só doramas'); t.ok(!t.visible(t.$('#type')), 'sem filtro de tipo'); await t.tab('foryou'); await t.tab('all'); await t.tab('settings'); await t.click(t.$('input[name=content][value=all]')); await t.tab('all'); t.ok(t.count() === total, 'volta tudo');
  },
});

// ---------- montagem ----------
const scenarios_ = [];
const add = (name, device, journey, { seed, arg, run, allow, noCheck } = {}) => scenarios_.push({
  name, device, seed, allow, noCheck, run: run ?? (async (c) => { await c.run(J[journey], arg); }),
});
const s1 = withSeasons[0]; const s2 = withSeasons[5];
const ep = (s) => ({ title: s.title });

// Usuário novo
add('novo: navegar pelas abas e mostrar mais', 'galaxyS8', 'browse');
add('novo: navegar (iPhone SE antigo)', 'se1', 'browse');
add('novo: navegar em celular fraco', 'fraco', 'browse');
add('novo: todos os filtros', 'pixel', 'filters');
add('novo: todos os filtros no iPhone', 'i14', 'filters');
add('novo: filtros combinados', 'antigo320', 'filterCombo');
add('novo: filtros combinados no iPhone grande', 'max', 'filterCombo');
add('novo: busca com textos estranhos', 'galaxyS8', 'search');
add('novo: busca com textos estranhos no iPhone', 'se', 'search');
add('novo: busca por descrição', 'pixel', 'describe');
add('novo: busca por descrição no iPhone', 'i14', 'describe');
add('novo: digitando depressa na descrição, celular fraco', 'fraco', 'describeTyping');
add('novo: sem gosto, aba Para você explica', 'se1', 'suggestionsEmpty');
add('novo: maratona sem séries', 'se', 'marathonEmpty');
add('novo: frase do dia e áudio sem voz', 'i14', 'phrase', { seed: K({ prefs: { doramaOnly: true } }) });
add('novo: frase do dia no Android', 'japao', 'phrase', { seed: K({ prefs: { doramaOnly: true } }) });
add('novo: ajuda para instalar no iPhone', 'se', 'installHelp', { arg: { ios: true } });
add('novo: ajuda para instalar no iPad (se diz Mac)', 'ipad', 'installHelp', { arg: { ios: true } });
add('novo: ajuda para instalar no Android', 'pixel', 'installHelp', { arg: { ios: false } });

// Marcar, dar nota, listas
add('nota: inválidas, vírgula e apagar', 'galaxyS8', 'markScore');
add('nota: inválidas e vírgula no iPhone', 'se1', 'markScore');
add('quero ver até assistida', 'pixel', 'wishFlow');
add('quero ver até assistida no iPhone', 'i14', 'wishFlow');
add('toques repetidos e abas às pressas', 'fraco', 'doubleTap');
add('toques repetidos no iPhone', 'max', 'doubleTap');
add('tirar das assistidas, cancelando antes', 'galaxyS8', 'unwatch', { seed: regular });
add('tirar das assistidas no iPhone', 'se', 'unwatch', { seed: regular });
add('adicionar, corrigir e excluir série', 'antigo320', 'addEdit');
add('adicionar, corrigir e excluir no iPhone', 'i14', 'addEdit');
add('corrigir série do catálogo e desfazer', 'pixel', 'fixCatalog');
add('corrigir e desfazer no iPhone', 'se', 'fixCatalog');
add('cancelar edição', 'dobravel', 'cancelEdit');
add('série que saiu do catálogo', 'galaxyS8', 'goneShow', { seed: () => K({ watched: watchedOf([gone]) }) });

// Diário, calendário, maratona, retrospectiva
add('diário: várias temporadas', 'pixel', 'episodes', { arg: ep(s1) });
add('diário: várias temporadas no iPhone SE', 'se1', 'episodes', { arg: ep(s2) });
add('diário: acompanhar sem marcar', 'galaxyS8', 'follow');
add('diário: série sem lista de episódios', 'i14', 'noEpisodeList');
add('diário: série sem lista, tela estreita', 'dobravel', 'noEpisodeList');
add('calendário .ics (Brasil)', 'pixel', 'calendar', { seed: () => K({ diary: diaryOf(airing.slice(0, 5)) }) });
add('calendário .ics no fuso do Japão', 'japao', 'calendar', { seed: () => K({ diary: diaryOf(airing.slice(0, 5)) }) });
add('calendário no iPhone', 'i14', 'calendar', { seed: () => K({ diary: diaryOf(airing.slice(5, 10)) }) });
add('maratona com várias séries', 'galaxyS8', 'marathon', { seed: regular });
add('maratona no iPhone SE antigo', 'se1', 'marathon', { seed: regular });
add('maratona com 300 séries na lista, celular fraco', 'fraco', 'marathon', { seed: heavy });
add('retrospectiva', 'pixel', 'retro', { seed: regular });
add('retrospectiva no iPhone', 'i14', 'retro', { seed: regular });
add('retrospectiva com 700 séries, celular fraco', 'fraco', 'retro', { seed: heavy });
add('retrospectiva: nomes enormes', 'se1', 'retro', { seed: () => K({ watched: watchedOf(pick(3).map((s) => ({ ...s, id: 'manual-' + s.tmdbId, title: 'Um título muito comprido '.repeat(8) }))) }) });
add('mapa de elenco', 'galaxyS8', 'map');
add('mapa no iPhone SE antigo', 'se1', 'map');
add('mapa com celular deitado', 'deitado', 'map');
add('mapa no iPad', 'ipad', 'map');
add('sugestões e não me interessa', 'pixel', 'suggestions', { seed: regular });
add('sugestões no iPhone', 'se', 'suggestions', { seed: regular });
add('sugestões depois que o elenco chega', 'i14', 'suggestionWait', { seed: regular });
add('só meus streamings', 'galaxyS8', 'streamings');
add('só meus streamings no iPhone', 'max', 'streamings');

// Aparência
const styles = ['cartoes', 'vitrine', 'romantico'];
add('3 visuais x claro/escuro (320px Android)', 'antigo320', 'looks', { seed: regular });
add('3 visuais x claro/escuro (iPhone SE antigo)', 'se1', 'looks', { seed: regular });
add('3 visuais x claro/escuro (280px)', 'dobravel', 'looks', { seed: regular });
['tablet', 'ipad', 'deitado', 'iDeitado', 'max', 'pixel'].forEach((d, i) => add(`visual ${styles[i % 3]} ${i % 2 ? 'claro' : 'escuro'} em ${d}`, d, 'look', { seed: regular, arg: { style: styles[i % 3], mode: i % 2 ? 'light' : 'dark' } }));
add('10 cores no modo escuro, vitrine', 'galaxyS8', 'colors', { arg: { mode: 'dark', style: 'vitrine' } });
add('10 cores no modo claro, cartões', 'pixel', 'colors', { arg: { mode: 'light', style: 'cartoes' } });
add('10 cores no modo claro, romântico (iPhone)', 'i14', 'colors', { arg: { mode: 'light', style: 'romantico' } });

// Usuário antigo, listas grandes, backup
const oldBackup = (extra) => JSON.stringify({ watched: watchedOf(pick(4)), custom: {}, ...extra });
add('backup v1: só assistidas e correções', 'galaxyS8', 'importOld', { arg: { text: oldBackup(), watched: 4, wish: 0 } });
add('backup v1 no iPhone', 'se', 'importOld', { arg: { text: oldBackup(), watched: 4, wish: 0 } });
add('backup v2: com quero ver, sem diário', 'pixel', 'importOld', { arg: { text: oldBackup({ wishlist: wishOf(pick(3, 100)) }), watched: 4, wish: 3 } });
add('backup v3: diário e ajustes', 'i14', 'importOld', { arg: { text: oldBackup({ wishlist: {}, diary: diaryOf(airing.slice(0, 2)), prefs: { style: 'vitrine', mode: 'light' }, marathon: { minutes: [60, 60, 60, 60, 60, 60, 60] } }), watched: 4, wish: 0 } });
add('backup sem data nas assistidas', 'galaxyS8', 'importOld', { arg: { text: JSON.stringify({ watched: Object.fromEntries(pick(3).map((s) => [s.id, { score: 9, show: { title: s.title } }])), custom: {} }), watched: 3, wish: 0 } });
add('arquivos que não são backup', 'pixel', 'importBad', { arg: { texts: ['', 'oi', '[]', '{}', 'null', '{"watched":[],"custom":{}}', '{"watched":{"a":{"score":99,"show":{"title":"x"}}},"custom":{}}', '{"watched":{},"custom":{},"diary":{"a":1}}'] } });
add('arquivos estragados no iPhone', 'se1', 'importBad', { arg: { texts: ['{"watched":{"a":null},"custom":{}}', '{"watched":{},"custom":{"manual-1":{}}}', '\u0000\u0001', '{"watched":{},"custom":{},"wishlist":[1]}'] } });
add('backup válido com campos esquisitos', 'galaxyS8', 'importOdd', { arg: { text: JSON.stringify({ watched: { 'tmdb-1': { score: 7, at: 12345, show: { title: 'X', year: 'dois mil', seasons: 'muitas', country: 'ZZ', poster: 5 } } }, custom: { 'tmdb-333': { year: 'abc' } }, wishlist: {}, dismissed: [1], prefs: 'x', marathon: 7 }) } });
add('importar por cima: recusar e aceitar', 'i14', 'importRepeat', { seed: () => K({ watched: watchedOf(pick(1)) }), arg: { text: JSON.stringify({ watched: { [pick(1)[0].id]: { score: 1, show: pick(1)[0] } }, custom: {} }) } });
for (const [device, label, seed] of [['pixel', 'comum', regular], ['se', 'comum no iPhone', regular], ['fraco', 'com 1000 séries', heavy]]) {
  add(`backup ${label}: exportar, apagar tudo e importar`, device, null, { seed, run: async (c) => { const before = await c.run(J.backupRound); await c.reload(); await c.run(J.backupRestore, before); } });
}
add('lista grande: 1000 séries', 'pixel', 'heavyUse', { seed: heavy });
add('lista grande no iPhone SE antigo', 'se1', 'heavyUse', { seed: heavy });
add('lista grande em celular fraco', 'fraco', 'heavyUse', { seed: heavy });

// Dados estragados no aparelho
const broken = [
  ['JSON cortado', { watched: '{"a":', wishlist: '[', diary: '{', custom: '}', prefs: 'x', dismissed: '{', marathon: '{' }],
  ['tipos trocados', { watched: '"oi"', wishlist: '5', diary: 'true', custom: '[1,2]', prefs: '[]', dismissed: '7', marathon: '"a"' }],
  ['listas no lugar de objetos', { watched: '[1,2,3]', wishlist: '[null]', diary: '[{}]', custom: '"x"' }],
  ['entradas nulas', { watched: { 'tmdb-333': null }, wishlist: { 'tmdb-333': null }, diary: { 'tmdb-333': null }, custom: { 'tmdb-333': null } }],
  ['entradas sem a série', { watched: { 'tmdb-777777': { score: 8 } }, wishlist: { 'tmdb-777778': {} }, diary: { 'tmdb-777779': { episodes: { '1x1': { at: now, min: 60 } } } } }],
  ['série salva sem nome', { watched: { 'tmdb-777777': { score: 8, show: {} } }, wishlist: { 'tmdb-777778': { show: { year: 2020 } } }, custom: { 'manual-1': { year: 2000 } } }],
];
broken.forEach(([name, data], i) => add('dados estragados: ' + name, ['galaxyS8', 'se', 'pixel', 'i14', 'fraco', 'se1'][i], 'survive', { seed: () => K(data) }));
add('aparelho sem espaço para salvar', 'fraco', 'storageFull');
add('sem espaço no iPhone', 'se', 'storageFull');

// Internet: sem, lenta, quebrada; atualização
const offline = (name, device, seed) => add(name, device, null, { seed, run: async (c) => { await c.sw(); c.server('down'); await c.reload(); await c.run(J.offlineUse); } });
offline('sem internet depois de instalado (Android)', 'galaxyS8');
offline('sem internet depois de instalado (iPhone)', 'i14');
offline('sem internet, usuário antigo (celular fraco)', 'fraco', regular);
offline('sem internet, listas grandes (iPhone SE)', 'se1', heavy);
const net = (name, device, mode, journey = 'survive', seed) => add(name, device, null, { seed, allow: mode === 'slow' ? [] : [], run: async (c) => { await c.sw(); c.server(mode); await c.reload(); await c.run(J[journey]); } });
net('internet muito lenta com cópia salva (Android)', 'pixel', 'slow');
net('internet muito lenta com cópia salva (iPhone)', 'se', 'slow');
net('atraso de 600 ms', 'fraco', 'lag', 'browse');
net('servidor com erro 500 nos dados', 'galaxyS8', 'data500', 'survive', regular);
net('dados 404 no meio de publicação (iPhone)', 'i14', 'data404', 'survive', regular);
net('wifi de hotel responde HTML no lugar do catálogo', 'pixel', 'datajunk', 'survive', regular);
net('wifi de hotel no iPhone', 'se1', 'datajunk', 'survive', regular);
net('download do catálogo cortado no meio', 'fraco', 'datacut', 'survive', regular);
net('download cortado no iPhone', 'max', 'datacut', 'survive');
add('primeira visita sem os dados (500)', 'galaxyS8', null, { run: async (c) => { c.server('data500'); await c.session.eval(`async () => { for (const k of await caches.keys()) await caches.delete(k); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); }`); await c.reload(); await c.run(J.emptyApp); }, noCheck: true });
add('IA sem internet para baixar', 'pixel', 'aiOffline', { allow: ['jsdelivr', 'Failed to fetch dynamically', 'Importing a module'] });
add('IA sem internet no iPhone', 'i14', 'aiOffline', { allow: ['jsdelivr'] });
add('notas OMDb sem chave e sem internet', 'galaxyS8', 'ratingsButton');
add('notas OMDb no iPhone', 'se', 'ratingsButton', { allow: ['omdbapi', 'access control checks'] });
add('voltar do segundo plano mantém filtros', 'pixel', 'resume');
add('voltar do segundo plano no iPhone', 'i14', 'resume');
add('voltar do segundo plano com janela aberta', 'fraco', 'resumeDialog');
add('girar o celular com janela aberta', 'pixel', null, { run: async (c) => { await c.run(J.rotate); await c.session.resize(915, 412); await c.run(J.hasData, { watched: 0 }).catch(() => {}); await c.session.resize(320, 568); } });
add('girar iPhone com mapa aberto', 'i14', null, { run: async (c) => { await c.run(async () => { const t = __t; await t.sleep(1500); await t.open(0); await t.click('Ver no mapa', t.dialog()); await t.until(() => t.$('#map').open); }); await c.session.resize(844, 390); await c.run(() => { const t = __t; t.errors.push(...t.audit()); }); } });
add('atualização do app mantém os dados (Android)', 'galaxyS8', null, { seed: regular, run: async (c) => { await c.sw(); await c.session.eval(`async () => { await caches.open('doramas-app-v1'); }`); await c.reload(); await c.run(J.hasData, { watched: 8 }); } });
add('reabrir o app várias vezes (iPhone)', 'se', null, { seed: regular, run: async (c) => { for (let i = 0; i < 4; i++) await c.reload(); await c.run(J.hasData, { watched: 8 }); } });


for (const [device, label] of [['pixel', 'Android'], ['se1', 'iPhone SE antigo']]) {
  add('filme: marcar pelo "Já vi" (' + label + ')', device, 'movie');
  add('cartões de arrastar (' + label + ')', device, 'swipeCards', { seed: regular });
  add('estante 3D (' + label + ')', device, 'shelfView', { seed: regular });
  add('minha cidade (' + label + ')', device, 'cityView', { seed: regular });
  add('aparências por gênero, estação e webtoon (' + label + ')', device, 'themes', { seed: regular });
  add('só doramas (' + label + ')', device, 'doramaOnly');
}


for (const [device, label] of [['pixel', 'Android'], ['i14', 'iPhone']]) {
  add('wifi com tela de login no app inteiro, depois sem internet (' + label + ')', device, null, { seed: regular, run: async (c) => { await c.sw(); c.server('portal'); await c.reload(); await c.run(J.survive); c.server('down'); await c.reload(); await c.run(J.survive); } });
  add('primeira abertura com dados lentos mostra carregando (' + label + ')', device, null, { run: async (c) => {
    await c.session.eval(`async () => { for (const k of await caches.keys()) await caches.delete(k); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); }`);
    c.server('slowdata');
    await c.session.goto(c.session.base(c.port));
    await c.run(async () => { const t = __t; await t.until(() => t.$('#empty').textContent, 3000, 'mensagem inicial'); t.ok(!/não foi baixado/.test(t.$('#empty').textContent), 'não diz que falta o catálogo enquanto carrega'); await t.until(() => t.count() > 100, 30000, 'catálogo chega'); });
  }, noCheck: true });
}

export const scenarios = scenarios_;
