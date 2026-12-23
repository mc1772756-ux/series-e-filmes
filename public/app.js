import {
  PLATFORMS, COUNTRIES, mergeCatalog, filterShows, sortShows, isNew,
  parseScore, ratingsFromOmdb, parseBackup, correctionFor, installSteps,
} from './lib.js';

const $ = (sel) => document.querySelector(sel);
const PAGE = 60;

const load = (key, fallback) => {
  let raw = null;
  try {
    raw = localStorage.getItem('doramas.' + key);
    return JSON.parse(raw) ?? fallback;
  } catch {
    // Dado ilegível: guarda uma cópia antes que um novo salvamento o apague.
    try { if (raw) localStorage.setItem('doramas.' + key + '.danificado', raw); } catch { /* sem espaço */ }
    return fallback;
  }
};
const save = (key, value) => {
  try { localStorage.setItem('doramas.' + key, JSON.stringify(value)); return true; }
  catch { alert('Não foi possível salvar neste aparelho.'); return false; }
};

let catalog = { updatedAt: null, shows: [] };
let watched = load('watched', {});
let custom = load('custom', {});
let tab = 'all';
let limit = PAGE;

// Cria elementos sem innerHTML, para nenhum texto externo virar código.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const allShows = () => mergeCatalog(catalog.shows, custom);

function currentShows() {
  const shows = allShows();
  if (tab !== 'watched') return shows;
  const byId = new Map(shows.map((s) => [s.id, s]));
  // Uma série assistida continua na lista mesmo se sair do catálogo.
  return Object.entries(watched).map(([id, w]) => byId.get(id) ?? { ...w.show, id });
}

function fillSelect(select, label, entries) {
  const value = select.value;
  select.replaceChildren(new Option(label, ''), ...entries.map(([v, t]) => new Option(t, v)));
  select.value = entries.some(([v]) => String(v) === value) ? value : '';
}

function fillFilters() {
  const shows = allShows();
  const genres = [...new Set(shows.flatMap((s) => s.genres ?? []))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const years = [...new Set(shows.map((s) => s.year).filter(Boolean))].sort((a, b) => b - a);
  fillSelect($('#platform'), 'Todas as plataformas', Object.entries(PLATFORMS));
  fillSelect($('#genre'), 'Todos os gêneros', genres.map((g) => [g, g]));
  fillSelect($('#country'), 'Todos os países', Object.entries(COUNTRIES));
  fillSelect($('#year'), 'Todos os anos', years.map((y) => [y, String(y)]));
}

function poster(show) {
  const box = el('div', { className: 'poster' }, el('span', { textContent: show.title.slice(0, 1) }));
  if (show.poster) {
    const img = el('img', { alt: '', loading: 'lazy', crossOrigin: 'anonymous' });
    img.onerror = () => img.remove();
    img.src = 'https://image.tmdb.org/t/p/w185' + show.poster;
    box.append(img);
  }
  return box;
}

function platformText(show) {
  return [
    ...(show.platforms ?? []).map((p) => PLATFORMS[p]),
    ...(show.unconfirmed ?? []).map((p) => `${PLATFORMS[p]} (não confirmado no Brasil)`),
  ].join(' · ');
}

function card(show) {
  const w = watched[show.id];
  const button = el('button', { type: 'button' },
    poster(show),
    el('div', {},
      el('strong', { textContent: show.title }),
      isNew(show) && el('em', { textContent: ' Novo' }),
      el('small', { textContent: [show.year, COUNTRIES[show.country]].filter(Boolean).join(' · ') }),
      el('small', { textContent: platformText(show) }),
      w && el('small', { className: 'mine', textContent: [
        '✓ Assistida',
        w.score !== null && w.score !== undefined && `minha nota ${w.score}`,
        w.imdb && `IMDb ${w.imdb}`,
        w.rt && `Rotten ${w.rt}`,
      ].filter(Boolean).join(' · ') }),
    ),
  );
  button.onclick = () => openDetail(show);
  return el('li', {}, button);
}

function render() {
  $('#list-view').hidden = tab === 'settings';
  $('#settings-view').hidden = tab !== 'settings';
  if (tab === 'settings') {
    $('#updated').textContent = catalog.updatedAt
      ? `Catálogo atualizado em ${new Date(catalog.updatedAt).toLocaleDateString('pt-BR')}, com ${catalog.shows.length} séries.`
      : 'O catálogo ainda não foi gerado.';
    return;
  }
  const filters = Object.fromEntries(['query', 'platform', 'genre', 'country', 'year'].map((k) => [k, $('#' + k).value]));
  const found = sortShows(filterShows(currentShows(), filters), $('#order').value);
  $('#list').replaceChildren(...found.slice(0, limit).map(card));
  $('#count').textContent = `${found.length} ${found.length === 1 ? 'série' : 'séries'}`;
  $('#more').hidden = found.length <= limit;
  $('#empty').hidden = found.length > 0;
  $('#empty').textContent = tab === 'watched' && !Object.keys(watched).length
    ? 'Você ainda não marcou nenhuma série como assistida.'
    : catalog.shows.length ? 'Nenhuma série com esses filtros.'
    : 'O catálogo ainda não foi baixado. Conecte à internet e abra o app de novo, ou adicione uma série.';
}

async function fetchRatings(show) {
  const key = load('omdbKey', '');
  if (!key) throw new Error('Cadastre a chave do OMDb em Ajustes.');
  if (!show.imdbId) throw new Error('Esta série não tem código do IMDb.');
  const res = await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(show.imdbId)}`)
    .catch(() => { throw new Error('Sem internet para buscar as notas.'); });
  const data = await res.json().catch(() => ({}));
  if (data.Response !== 'True') throw new Error('O OMDb não respondeu: ' + (data.Error ?? res.status));
  return ratingsFromOmdb(data);
}

function field(label, input) {
  return el('label', {}, label, input);
}

function openDetail(show) {
  const dialog = $('#detail');
  const w = watched[show.id];
  const status = el('p', { className: 'status', role: 'status' });
  const score = el('input', { inputMode: 'decimal', value: w?.score ?? '', placeholder: '0 a 10' });
  const ratings = el('p', { textContent: w?.imdb || w?.rt
    ? [w.imdb && `IMDb ${w.imdb}`, w.rt && `Rotten Tomatoes ${w.rt}`].filter(Boolean).join(' · ') : '' });

  const saveWatched = el('button', { type: 'button', textContent: w ? 'Salvar nota' : 'Marcar como assistida' });
  saveWatched.onclick = async () => {
    const value = parseScore(score.value);
    if (value === undefined) { status.textContent = 'A nota deve ser um número de 0 a 10.'; return; }
    watched[show.id] = { ...watched[show.id], score: value, show };
    const saved = save('watched', watched);
    render();
    status.textContent = saved ? 'Salvo.' : 'Não foi salvo.';
    saveWatched.textContent = 'Salvar nota';
    remove.hidden = false;
    if (!watched[show.id].imdb) await update();
  };

  const update = async () => {
    status.textContent = 'Buscando notas…';
    try {
      const r = await fetchRatings(show);
      if (watched[show.id]) { Object.assign(watched[show.id], Object.fromEntries(Object.entries(r).filter(([, v]) => v))); save('watched', watched); render(); }
      const shown = watched[show.id] ?? r;
      ratings.textContent = [shown.imdb && `IMDb ${shown.imdb}`, shown.rt && `Rotten Tomatoes ${shown.rt}`].filter(Boolean).join(' · ');
      status.textContent = ratings.textContent ? '' : 'Ainda não há notas para esta série.';
    } catch (error) {
      status.textContent = error.message;
    }
  };
  const refresh = el('button', { type: 'button', textContent: 'Buscar notas IMDb/Rotten', onclick: update });

  const remove = el('button', { type: 'button', textContent: 'Tirar das assistidas', hidden: !w });
  remove.onclick = () => {
    if (!confirm('Tirar das assistidas e apagar sua nota?')) return;
    delete watched[show.id]; save('watched', watched); dialog.close(); render();
  };

  dialog.replaceChildren(
    el('h2', { textContent: show.title }),
    el('p', { className: 'small', textContent: [show.originalTitle !== show.title && show.originalTitle, show.year, COUNTRIES[show.country]].filter(Boolean).join(' · ') }),
    el('p', { textContent: (show.genres ?? []).join(', ') }),
    el('p', { textContent: platformText(show) }),
    field('Minha nota', score),
    ratings,
    status,
    saveWatched, refresh, remove,
    el('button', { type: 'button', textContent: 'Corrigir dados', onclick: () => openEditor(show) }),
    el('button', { type: 'button', textContent: 'Fechar', onclick: () => dialog.close() }),
  );
  if (!dialog.open) dialog.showModal();
}

function openEditor(show) {
  const dialog = $('#detail');
  const title = el('input', { value: show?.title ?? '', required: true });
  const year = el('input', { type: 'number', min: 1950, max: 2100, value: show?.year ?? '' });
  const country = el('select', {}, ...Object.entries(COUNTRIES).map(([v, t]) => new Option(t, v)));
  country.value = show?.country ?? 'KR';
  const genres = el('input', { value: (show?.genres ?? []).join(', '), placeholder: 'Drama, Comédia' });
  const boxes = Object.entries(PLATFORMS).map(([value, name]) =>
    el('label', { className: 'check' },
      el('input', { type: 'checkbox', value, checked: show?.platforms?.includes(value) ?? false }), name));
  const imdbId = el('input', { value: show?.imdbId ?? '', placeholder: 'tt1234567' });

  const form = el('form', {},
    el('h2', { textContent: show ? 'Corrigir série' : 'Adicionar série' }),
    field('Nome', title), field('Ano', year), field('País', country),
    field('Gêneros (separados por vírgula)', genres),
    el('fieldset', {}, el('legend', { textContent: 'Plataformas' }), ...boxes),
    field('Código do IMDb (opcional)', imdbId),
    el('button', { type: 'submit', textContent: 'Salvar' }),
    show && custom[show.id] && catalog.shows.some((s) => s.id === show.id) && el('button', {
      type: 'button', textContent: 'Desfazer minhas correções',
      onclick: () => { delete custom[show.id]; save('custom', custom); changed(); dialog.close(); },
    }),
    show?.id.startsWith('manual-') && el('button', {
      type: 'button', textContent: 'Excluir série',
      onclick: () => {
        if (!confirm('Excluir esta série e a sua nota?')) return;
        delete custom[show.id];
        delete watched[show.id];
        save('custom', custom);
        save('watched', watched);
        changed();
        dialog.close();
      },
    }),
    el('button', { type: 'button', textContent: 'Cancelar', onclick: () => dialog.close() }),
  );
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!title.value.trim()) return;
    const id = show?.id ?? `manual-${Date.now()}`;
    const platforms = boxes.map((b) => b.firstChild).filter((i) => i.checked).map((i) => i.value);
    const edited = {
      title: title.value.trim(),
      year: Number(year.value) || null,
      country: country.value,
      genres: genres.value.split(',').map((g) => g.trim()).filter(Boolean),
      platforms,
      unconfirmed: (show?.unconfirmed ?? []).filter((p) => !platforms.includes(p)),
      imdbId: imdbId.value.trim() || null,
    };
    const original = catalog.shows.find((s) => s.id === id);
    // Série que saiu do catálogo: a correção fica só na cópia das assistidas,
    // para não encobrir os dados novos se ela voltar.
    if (original || id.startsWith('manual-')) {
      const change = correctionFor(original, edited);
      if (Object.keys(change).length) custom[id] = change;
      else delete custom[id];
      save('custom', custom);
    }
    if (watched[id]) { watched[id].show = { ...watched[id].show, ...edited }; save('watched', watched); }
    changed();
    dialog.close();
  };
  dialog.replaceChildren(form);
  if (!dialog.open) dialog.showModal();
}

function changed() { fillFilters(); render(); }

let installPrompt = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('#install').hidden = installed();

// O Chrome avisa quando dá para instalar direto; o Safari não tem esse aviso.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => { $('#install').hidden = true; });

$('#install').onclick = async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null; // cada aviso só pode ser usado uma vez
    await prompt.prompt();
    return;
  }
  const dialog = $('#detail');
  dialog.replaceChildren(
    el('h2', { textContent: 'Instalar no celular' }),
    el('ol', {}, ...installSteps(navigator.userAgent, navigator.maxTouchPoints).map((t) => el('li', { textContent: t }))),
    el('button', { type: 'button', textContent: 'Fechar', onclick: () => dialog.close() }),
  );
  dialog.showModal();
};

for (const button of document.querySelectorAll('nav button')) {
  button.onclick = () => {
    tab = button.dataset.tab;
    limit = PAGE;
    for (const b of document.querySelectorAll('nav button')) b.classList.toggle('on', b === button);
    render();
  };
}
for (const id of ['query', 'platform', 'genre', 'country', 'year', 'order']) {
  $('#' + id).addEventListener('input', () => { limit = PAGE; render(); });
}
$('#more').onclick = () => { limit += PAGE; render(); };
$('#add').onclick = () => openEditor(null);

$('#omdb-key').value = load('omdbKey', '');
$('#omdb-key').onchange = (e) => save('omdbKey', e.target.value.trim());

$('#export').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ watched, custom })], { type: 'application/json' }));
  el('a', { href: url, download: 'doramas-backup.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
$('#import').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = parseBackup(await file.text());
    const repeated = Object.keys(data.watched).some((id) => id in watched)
      || Object.keys(data.custom).some((id) => id in custom);
    if (repeated && !confirm('O backup tem séries que já estão neste aparelho. Substituir pelos dados do backup?')) {
      e.target.value = '';
      return;
    }
    watched = { ...watched, ...data.watched };
    custom = { ...custom, ...data.custom };
    save('watched', watched);
    save('custom', custom);
    changed();
    alert('Backup importado.');
  } catch (error) {
    alert(error.message);
  }
  e.target.value = '';
};

async function loadCatalog() {
  try {
    const res = await fetch('data/catalog.json', { cache: 'no-cache' });
    if (res.ok) catalog = await res.json();
  } catch { /* sem internet e sem cópia salva */ }
  changed();
}

changed();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(loadCatalog, loadCatalog);
} else {
  loadCatalog();
}
navigator.storage?.persist?.();
// App reaberto depois de dias em segundo plano: busca as novidades.
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadCatalog(); });
