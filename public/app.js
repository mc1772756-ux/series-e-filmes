import {
  PLATFORMS, COUNTRIES, mergeCatalog, filterShows, sortShows, isNew,
  BUBBLES, parseScore, ratingsFromOmdb, omdbError, parseBackup, correctionFor, installSteps,
  COLORS, parsePrefs, byStreaming, spotifyLinks, bestRatings, genreLabel, genreKey, cleanDismissed,
} from './lib.js';
import { createMap } from './mapa.js';
import { isDiary, mergeDiary } from './diary-lib.js';
import { createDiary } from './diary.js';
import { openRetro } from './retro-view.js';
import { buildIndex, searchText, fuse } from './busca.js';
import { loadAI, removeAI, AIError } from './ia.js';
import { dailyPhrase, currentSeries, pickVoice } from './phrases.js';
import { openMarathon } from './marathon.js';
import { parseMarathon } from './planner.js';
import { recommend, hasTaste, addCredits } from './recommend.js';
import { createShelf } from './estante.js';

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
let credits = null;
let creditsFor = null; // data do catálogo para o qual o elenco foi baixado
let watched = load('watched', {});
let custom = load('custom', {});
let wishlist = load('wishlist', {});
let dismissed = cleanDismissed(load('dismissed', {}));
let prefs = parsePrefs(load('prefs', {}));
let tab = 'all';
let limit = PAGE;

// Cria elementos sem innerHTML, para nenhum texto externo virar código.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const allShows = () => mergeCatalog(catalog.shows, custom);

const diary = createDiary({
  el, load, save, play, poster, shows: allShows,
  open: (show) => openDetail(show),
  changed: () => render(),
});

function currentShows() {
  const shows = allShows();
  if (tab === 'all') return byStreaming(shows, prefs.streamings);
  const byId = new Map(shows.map((s) => [s.id, s]));
  // Uma série salva continua na lista mesmo se sair do catálogo.
  return Object.entries(tab === 'wishlist' ? wishlist : watched).map(([id, w]) => byId.get(id) ?? { ...w.show, id });
}

// Refaz a conta só quando algo que muda o resultado mudou, não a cada letra digitada na busca.
let suggested = { key: null, list: [] };
function suggestions() {
  const mine = [watched, wishlist, diary.get(), prefs.streamings];
  const key = JSON.stringify([catalog.updatedAt, creditsFor, custom, dismissed, ...mine]);
  if (key !== suggested.key) suggested = { key, list: recommend(allShows(), ...mine.slice(0, 2), mine[3], mine[2], dismissed) };
  return suggested.list;
}

const shelf = createShelf({
  el, load, save, genreLabel,
  items: (list) => {
    const byId = new Map(allShows().map((s) => [s.id, s]));
    return Object.entries(list === 'wishlist' ? wishlist : watched)
      .map(([id, w]) => ({ id, show: byId.get(id) ?? { ...w.show, id }, score: w.score, at: w.at ?? w.addedAt }));
  },
  open: (show) => openDetail(show),
  summary: (id) => diary.summary(id),
  synopsis: async (id) => { await loadDetails(); return details?.[id]?.o; },
  // A estante tem a própria ordem.
  changed: (on) => { $('#list').hidden = on; if (on) { $('#order').hidden = true; $('#more').hidden = true; } },
  redraw: () => render(),
});

function fillSelect(select, label, entries) {
  const value = select.value;
  select.replaceChildren(new Option(label, ''), ...entries.map(([v, t]) => new Option(t, v)));
  select.value = entries.some(([v]) => String(v) === value) ? value : '';
}

function fillFilters() {
  const shows = allShows();
  const genres = [...new Set(shows.flatMap((s) => s.genres ?? []))].sort((a, b) => genreLabel(a).localeCompare(genreLabel(b), 'pt-BR'));
  const years = [...new Set(shows.map((s) => s.year).filter(Boolean))].sort((a, b) => b - a);
  const mine = (tab === 'all' || tab === 'foryou') && prefs.streamings.length;
  fillSelect($('#platform'), mine ? 'Meus streamings' : 'Todas as plataformas',
    Object.entries(PLATFORMS).filter(([id]) => !mine || prefs.streamings.includes(id)));
  fillSelect($('#genre'), 'Todos os gêneros', genres.map((g) => [g, genreLabel(g)]));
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

function ratingsText(show, w) {
  const { imdb, rt } = bestRatings(show, w);
  return [imdb && `IMDb ${imdb}`, rt && `Rotten Tomatoes ${rt}`].filter(Boolean).join(' · ');
}

function card(show, reasons = []) {
  const w = watched[show.id];
  const button = el('button', { type: 'button' },
    poster(show),
    el('div', {},
      el('strong', { textContent: show.title }),
      isNew(show) && el('em', { textContent: ' Novo' }),
      el('small', { textContent: [show.year, COUNTRIES[show.country]].filter(Boolean).join(' · ') }),
      el('small', { className: 'platforms', textContent: platformText(show) }),
      ratingsText(show, w) && el('small', { textContent: ratingsText(show, w) }),
      diary.summary(show.id) && el('small', { className: 'mine', textContent: diary.summary(show.id) }),
      ...reasons.map((textContent) => el('small', { className: 'why', textContent })),
      wishlist[show.id] && el('small', { className: 'mine', textContent: '★ Quero ver' }),
      w && el('small', { className: 'mine', textContent: [
        '✓ Assistida',
        w.score !== null && w.score !== undefined && `minha nota ${String(w.score).replace('.', ',')}`,
      ].filter(Boolean).join(' · ') }),
    ),
  );
  button.onclick = () => openDetail(show);
  if (tab !== 'foryou') return el('li', {}, button);
  const skip = el('button', { type: 'button', className: 'dismiss', textContent: 'Não me interessa' });
  skip.setAttribute('aria-label', `Não me interessa: ${show.title}`);
  skip.dataset.sound = 'none';
  skip.onclick = () => dismiss(show);
  return el('li', { className: 'suggestion' }, button, skip);
}

function dismiss(show) {
  dismissed = { ...dismissed, [show.id]: { title: show.title || show.id, at: new Date().toISOString() } };
  if (save('dismissed', dismissed)) play('remove');
  render();
}

// Lista em Ajustes para desfazer o "Não me interessa".
function paintDismissed() {
  const titles = new Map(allShows().map((s) => [s.id, s.title]));
  const items = Object.entries(dismissed)
    .map(([id, d]) => [id, String(titles.get(id) ?? d.title)])
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  $('#dismissed-empty').hidden = items.length > 0;
  $('#dismissed').replaceChildren(...items.map(([id, title]) => {
    const back = el('button', { type: 'button', textContent: 'Voltar a sugerir' });
    back.setAttribute('aria-label', `Voltar a sugerir ${title}`);
    back.dataset.sound = 'none';
    back.onclick = () => {
      delete dismissed[id];
      if (save('dismissed', dismissed)) play('save');
      paintDismissed();
    };
    return el('div', { className: 'bar' }, el('span', { textContent: title }), back);
  }));
}

function paintBadge() {
  const news = diary.newCount();
  $('nav button[data-tab=diary]').textContent = news ? `Diário (${news})` : 'Diário';
  // Número no ícone do app instalado, onde o aparelho permitir.
  (news ? navigator.setAppBadge?.(news) : navigator.clearAppBadge?.())?.catch(() => {});
}

let shownPhrase = '';
// Os celulares carregam a lista de vozes aos poucos: pede logo para estar pronta no toque.
window.speechSynthesis?.getVoices();

function speak(phrase, status) {
  const synth = window.speechSynthesis;
  const missing = `Este aparelho não conseguiu falar ${phrase.language}. Instale a voz desse idioma nos ajustes de voz do celular ou tente com internet.`;
  if (!synth || !window.SpeechSynthesisUtterance) { status.textContent = missing; return; }
  const voice = pickVoice(synth.getVoices(), phrase.code);
  if (voice === null) { status.textContent = missing; return; }
  const utterance = new SpeechSynthesisUtterance(phrase.text);
  utterance.lang = phrase.code;
  if (voice) utterance.voice = voice;
  utterance.rate = 0.85;
  utterance.onerror = (e) => { if (!['canceled', 'interrupted'].includes(e.error)) status.textContent = missing; };
  // Sem a lista de vozes, não há como saber se a do idioma existe: tenta e avisa.
  status.textContent = voice ? '' : `Se não ouvir ${phrase.language}, instale a voz desse idioma no celular.`;
  synth.cancel();
  synth.speak(utterance);
}

function renderPhrase() {
  const box = $('#phrase');
  box.hidden = tab !== 'all';
  const show = currentSeries(diary.get(), watched, allShows());
  const phrase = dailyPhrase(show);
  const key = [phrase.text, phrase.code, show?.title].join('|');
  // Filtrar a lista não deve apagar o aviso nem recriar o cartão.
  if (key === shownPhrase) return;
  shownPhrase = key;
  const status = el('p', { className: 'status', role: 'status' });
  const listen = el('button', { type: 'button', textContent: '🔊 Ouvir', onclick: () => speak(phrase, status) });
  // O som de bolha não pode tocar por cima da pronúncia.
  listen.dataset.sound = 'none';
  box.replaceChildren(
    el('small', { textContent: `Frase do dia em ${phrase.language}` }),
    el('p', { className: 'phrase-text', textContent: phrase.text, lang: phrase.code }),
    el('small', { textContent: phrase.reading }),
    el('p', { textContent: phrase.translation }),
    listen,
    el('small', { textContent: show ? `Por causa de: ${show.title}` : 'Marque um episódio ou uma série assistida para a frase acompanhar o que você vê.' }),
    status,
  );
}

function render() {
  paintBadge();
  $('#list-view').hidden = tab === 'settings' || tab === 'diary';
  $('#settings-view').hidden = tab !== 'settings';
  $('#diary-view').hidden = tab !== 'diary';
  if (tab === 'diary') {
    $('#diary-view').replaceChildren(...diary.view());
    return;
  }
  if (tab === 'settings') {
    paintDismissed();
    $('#updated').textContent = catalog.updatedAt
      ? `Catálogo atualizado em ${new Date(catalog.updatedAt).toLocaleDateString('pt-BR')}, com ${catalog.shows.length} séries.`
      : 'O catálogo ainda não foi gerado.';
    return;
  }
  renderPhrase();
  const filters = Object.fromEntries(['query', 'platform', 'genre', 'country', 'year'].map((k) => [k, $('#' + k).value]));
  const forYou = tab === 'foryou';
  $('#order').hidden = forYou;
  $('#add').hidden = forYou;
  const why = new Map(forYou
    ? suggestions().map((r) => [r.show.id, r.reasons])
    : []);
  // Busca por descrição não se mistura com as sugestões.
  const describing = !forYou && $('#by-description').checked;
  $('#ai-box').hidden = !describing;
  $('#by-description').parentElement.hidden = forYou;
  $('#query').placeholder = describing ? 'Ex.: médica que volta no tempo' : 'Pesquisar pelo nome';
  $('#query').setAttribute('aria-label', $('#query').placeholder);
  // Na busca por descrição a ordem é a de semelhança, não a escolhida.
  $('#order').disabled = describing && Boolean(filters.query.trim());
  const found = forYou
    ? filterShows(allShows().filter((s) => why.has(s.id)), filters)
    : describing && filters.query.trim()
    ? byDescription(filterShows(currentShows(), { ...filters, query: '' }), filters.query)
    : sortShows(filterShows(currentShows(), filters), $('#order').value);
  // As sugestões saem na ordem do recomendador, não na do catálogo.
  if (forYou) {
    const rank = new Map([...why.keys()].map((id, i) => [id, i]));
    found.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    // Quase tudo se parece um pouco; só as melhores são sugestão de verdade.
    found.splice(30);
  }
  $('#list').replaceChildren(...found.slice(0, limit).map((s) => card(s, why.get(s.id))));
  const noun = forYou ? ['sugestão', 'sugestões'] : ['série', 'séries'];
  $('#count').textContent = `${found.length} ${noun[found.length === 1 ? 0 : 1]}`;
  // A busca por descrição mostra só as mais parecidas; sem avisar, pareceria que não há outras.
  if (describing && filters.query.trim() && found.length === RESULTS) $('#count').textContent = `As ${RESULTS} séries mais parecidas`;
  const rated = Object.values(watched).filter((w) => typeof w?.score === 'number').length;
  if (forYou && found.length && rated < 5) $('#count').textContent += ' · dê mais notas para acertar mais';
  $('#more').hidden = found.length <= limit;
  $('#retro').hidden = tab !== 'watched' || !Object.keys(watched).length;
  $('#empty').hidden = found.length > 0;
  $('#empty').textContent = forYou && !hasTaste(watched, wishlist, diary.get())
    ? 'Para receber sugestões, abra no Catálogo algumas séries que você já viu e dê nota (a partir de 7 conta como gostei), ou toque em "Quero ver" nas que chamaram sua atenção.'
    : tab === 'watched' && !Object.keys(watched).length
    ? 'Você ainda não marcou nenhuma série como assistida.'
    : tab === 'wishlist' && !Object.keys(wishlist).length
    ? 'Sua lista está vazia. Abra uma série e toque em "Quero ver".'
    : catalog.shows.length ? 'Nenhuma série com esses filtros.'
    : 'O catálogo ainda não foi baixado. Conecte à internet e abra o app de novo, ou adicione uma série.';
  shelf.render(tab === 'watched' || tab === 'wishlist' ? tab : null, found.map((s) => s.id));
}

// Sinopses e índice só são carregados quando a busca por descrição é usada.
let details = null;
let detailsFor = null;
let index = null;
let ai = null;
let meaning = { query: null, ranked: [] };
const RESULTS = 30;

function byDescription(shows, query) {
  index ??= buildIndex(allShows(), details ?? {});
  const text = searchText(index, query);
  const ranked = ai && meaning.query === query ? fuse(text, meaning.ranked, 300) : text;
  const byId = new Map(shows.map((s) => [s.id, s]));
  return ranked.map((r) => byId.get(r.id)).filter(Boolean).slice(0, RESULTS);
}

async function loadDetails() {
  if (details) return;
  try {
    const res = await fetch('data/sinopses.json', { cache: 'no-cache' });
    if (res.ok) { details = await res.json(); index = null; }
  } catch { /* sem internet e sem cópia: busca só por título e gênero */ }
}

let typing = null;
function describe() {
  clearTimeout(typing);
  limit = PAGE;
  typing = setTimeout(async () => {
    // A primeira busca leva alguns segundos no celular: avisa antes de travar a tela montando o índice.
    if (!index && $('#query').value.trim() && tab !== 'foryou') {
      $('#count').textContent = 'Preparando a busca…';
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await loadDetails();
    render();
    const query = $('#query').value;
    if (ai && query.trim() && tab !== 'foryou' && $('#by-description').checked) {
      let ranked;
      try { ranked = await ai(query); }
      catch { $('#ai-status').textContent = 'A IA falhou neste aparelho. A busca segue sem ela.'; return; }
      // Uma resposta atrasada não pode apagar a da frase atual.
      if ($('#query').value === query) { meaning = { query, ranked }; render(); }
    }
  }, 300);
}

async function startAI() {
  const status = $('#ai-status');
  $('#ai-on').disabled = true;
  // Não dá para apagar no meio do download.
  $('#ai-off').disabled = true;
  status.textContent = 'Preparando a IA…';
  try {
    ai = await loadAI((bytes) => { status.textContent = `Baixando a IA: ${Math.round(bytes / 1e6)} MB. Deixe o app aberto.`; });
    save('ia', true);
    $('#ai-on').hidden = true;
    status.textContent = 'IA ligada.';
    describe();
  } catch (error) {
    status.textContent = error instanceof AIError ? error.message : 'Não foi possível ligar a IA. Confira a internet e o espaço no aparelho.';
  }
  $('#ai-on').disabled = false;
  $('#ai-off').disabled = false;
}

async function fetchRatings(show) {
  const key = load('omdbKey', '');
  if (!key) throw new Error('Cadastre a chave do OMDb em Ajustes.');
  if (!show.imdbId) throw new Error('Esta série não tem código do IMDb.');
  const res = await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(show.imdbId)}`)
    .catch(() => { throw new Error('Sem internet para buscar as notas.'); });
  const data = await res.json().catch(() => ({}));
  if (data.Response !== 'True') throw new Error(omdbError(data.Error ?? res.status));
  return ratingsFromOmdb(data);
}

function field(label, input) {
  return el('label', {}, label, input);
}

const openMap = createMap(() => ({ shows: allShows(), watched, wishlist }), (show) => openDetail(show));

function openDetail(show) {
  const dialog = $('#detail');
  const w = watched[show.id];
  const status = el('p', { className: 'status', role: 'status' });
  const score = el('input', { inputMode: 'decimal', value: w?.score ?? '', placeholder: '0 a 10' });
  const ratings = el('p', { textContent: ratingsText(show, w) });

  const saveWatched = el('button', { type: 'button', textContent: w ? 'Salvar nota' : 'Marcar como assistida' });
  saveWatched.dataset.sound = 'none';
  saveWatched.onclick = async () => {
    const value = parseScore(score.value);
    if (value === undefined) { status.textContent = 'A nota deve ser um número de 0 a 10.'; return; }
    // A data é a da primeira marcação; mudar a nota depois não muda o ano.
    const at = watched[show.id] ? {} : { at: new Date().toISOString() };
    watched[show.id] = { ...watched[show.id], ...at, score: value, show };
    const saved = save('watched', watched);
    // Depois de assistida, sai da lista "Quero ver".
    if (saved && wishlist[show.id]) { delete wishlist[show.id]; save('wishlist', wishlist); }
    wish.hidden = true;
    render();
    if (saved) play('save');
    status.textContent = saved ? 'Salvo.' : 'Não foi salvo.';
    saveWatched.textContent = 'Salvar nota';
    remove.hidden = false;
    if (!ratingsText(show, watched[show.id]) && load('omdbKey', '')) await update();
  };

  const update = async () => {
    status.textContent = 'Buscando notas…';
    try {
      const r = await fetchRatings(show);
      if (watched[show.id]) { Object.assign(watched[show.id], Object.fromEntries(Object.entries(r).filter(([, v]) => v)), { ratedAt: new Date().toISOString().slice(0, 10) }); save('watched', watched); render(); }
      ratings.textContent = ratingsText(show, watched[show.id] ?? r);
      status.textContent = ratings.textContent ? '' : 'Ainda não há notas para esta série.';
    } catch (error) {
      status.textContent = error.message;
    }
  };
  const refresh = el('button', { type: 'button', textContent: 'Buscar notas IMDb/Rotten', onclick: update });

  const wishText = () => (wishlist[show.id] ? 'Tirar do "Quero ver"' : 'Quero ver');
  const wish = el('button', { type: 'button', textContent: wishText(), hidden: Boolean(w) && !wishlist[show.id] });
  wish.dataset.sound = 'none';
  wish.onclick = () => {
    if (wishlist[show.id]) delete wishlist[show.id];
    else wishlist[show.id] = { show, addedAt: new Date().toISOString() };
    if (save('wishlist', wishlist)) play(wishlist[show.id] ? 'save' : 'remove');
    wish.textContent = wishText();
    render();
  };

  const remove = el('button', { type: 'button', textContent: 'Tirar das assistidas', hidden: !w });
  remove.dataset.sound = 'none';
  remove.onclick = () => {
    if (!confirm('Tirar das assistidas e apagar sua nota?')) return;
    delete watched[show.id];
    if (save('watched', watched)) play('remove');
    dialog.close(); render();
  };

  const spotify = spotifyLinks(show);
  const link = (href, textContent) => el('a', { href, textContent, target: '_blank', rel: 'noopener', className: 'button' });

  dialog.replaceChildren(
    el('h2', { textContent: show.title }),
    el('p', { className: 'small', textContent: [show.originalTitle !== show.title && show.originalTitle, show.year, COUNTRIES[show.country]].filter(Boolean).join(' · ') }),
    el('p', { textContent: (show.genres ?? []).map(genreLabel).join(', ') }),
    el('p', { textContent: platformText(show) }),
    el('p', {}, link(spotify.soundtrack, '♫ Trilha no Spotify'), link(spotify.playlists, '♫ Playlists no Spotify')),
    el('button', { type: 'button', textContent: '🕸 Ver no mapa', onclick: () => { dialog.close(); openMap(show); } }),
    diary.section(show),
    field('Minha nota', score),
    ratings,
    status,
    saveWatched, wish, refresh, remove,
    el('button', { type: 'button', textContent: 'Corrigir dados', onclick: () => openEditor(show) }),
    el('button', { type: 'button', textContent: 'Fechar', onclick: () => dialog.close() }),
  );
  if (!dialog.open) dialog.showModal();
  // A janela é reaproveitada: cada série começa do alto.
  dialog.scrollTop = 0;
}

function openEditor(show) {
  const dialog = $('#detail');
  const title = el('input', { value: show?.title ?? '', required: true });
  const year = el('input', { type: 'number', min: 1950, max: 2100, value: show?.year ?? '' });
  const country = el('select', {}, ...Object.entries(COUNTRIES).map(([v, t]) => new Option(t, v)));
  country.value = show?.country ?? 'KR';
  const genres = el('input', { value: (show?.genres ?? []).map(genreLabel).join(', '), placeholder: 'Drama, Comédia' });
  const boxes = Object.entries(PLATFORMS).map(([value, name]) =>
    el('label', { className: 'check' },
      el('input', { type: 'checkbox', value, checked: show?.platforms?.includes(value) ?? false }), name));
  const imdbId = el('input', { value: show?.imdbId ?? '', placeholder: 'tt1234567' });

  const submit = el('button', { type: 'submit', textContent: 'Salvar' });
  submit.dataset.sound = 'none';

  const form = el('form', {},
    el('h2', { textContent: show ? 'Corrigir série' : 'Adicionar série' }),
    field('Nome', title), field('Ano', year), field('País', country),
    field('Gêneros (separados por vírgula)', genres),
    el('fieldset', {}, el('legend', { textContent: 'Plataformas' }), ...boxes),
    field('Código do IMDb (opcional)', imdbId),
    submit,
    show && custom[show.id] && catalog.shows.some((s) => s.id === show.id) && el('button', {
      type: 'button', textContent: 'Desfazer minhas correções',
      onclick: () => { delete custom[show.id]; save('custom', custom); changed(); dialog.close(); },
    }),
    show?.id.startsWith('manual-') && el('button', {
      type: 'button', textContent: 'Excluir série', className: 'delete-show',
      onclick: () => {
        if (!confirm('Excluir esta série, a sua nota e os episódios marcados?')) return;
        delete custom[show.id];
        delete watched[show.id];
        delete wishlist[show.id];
        delete dismissed[show.id];
        const saved = [save('dismissed', dismissed), save('wishlist', wishlist), save('custom', custom), save('watched', watched), diary.remove(show.id)];
        if (saved.every(Boolean)) play('remove');
        changed();
        dialog.close();
      },
    }),
    // Quem veio da janela da série volta para ela.
    el('button', { type: 'button', textContent: 'Cancelar', onclick: () => (show ? openDetail(show) : dialog.close()) }),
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
      genres: genres.value.split(',').map((g) => g.trim()).filter(Boolean).map(genreKey),
      platforms,
      unconfirmed: (show?.unconfirmed ?? []).filter((p) => !platforms.includes(p)),
      imdbId: imdbId.value.trim() || null,
    };
    const original = catalog.shows.find((s) => s.id === id);
    let saved = true;
    // Série que saiu do catálogo: a correção fica só na cópia das assistidas,
    // para não encobrir os dados novos se ela voltar.
    if (original || id.startsWith('manual-')) {
      const change = correctionFor(original, edited);
      if (Object.keys(change).length) custom[id] = change;
      else delete custom[id];
      saved = save('custom', custom);
    }
    if (watched[id]) { watched[id].show = { ...watched[id].show, ...edited }; saved = save('watched', watched) && saved; }
    if (wishlist[id]) { wishlist[id].show = { ...wishlist[id].show, ...edited }; saved = save('wishlist', wishlist) && saved; }
    saved = diary.edit(id, edited) && saved;
    if (saved) play('save');
    changed();
    dialog.close();
  };
  const erase = form.querySelector('.delete-show');
  if (erase) erase.dataset.sound = 'none';
  dialog.replaceChildren(form);
  if (!dialog.open) dialog.showModal();
}

function changed() { index = null; fillFilters(); render(); }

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
    changed();
    window.scrollTo(0, 0);
  };
}
for (const id of ['query', 'platform', 'genre', 'country', 'year', 'order']) {
  $('#' + id).addEventListener('input', () => {
    if (id === 'query' && $('#by-description').checked) return describe();
    limit = PAGE;
    render();
  });
}
$('#more').onclick = () => { limit += PAGE; render(); };
$('#add').onclick = () => openEditor(null);
$('#retro').onclick = () => openRetro({ dialog: $('#detail'), el, watched, diary: load('diary', {}), shows: allShows() });
$('#marathon').onclick = () => openMarathon({
  dialog: $('#detail'), el, load, save, shows: allShows(), streamings: prefs.streamings,
});

$('#omdb-key').value = load('omdbKey', '');
$('#omdb-key').onchange = (e) => save('omdbKey', e.target.value.trim());

$('#by-description').onchange = () => {
  describe();
  if ($('#by-description').checked && !ai && load('ia', false)) startAI();
};
$('#ai-on').onclick = () => {
  if (load('ia', false) || confirm('A IA baixa cerca de 140 MB uma única vez. Use de preferência no Wi-Fi. Continuar?')) startAI();
};
$('#ai-off').onclick = async () => {
  await removeAI();
  ai = null;
  save('ia', false);
  $('#ai-on').hidden = false;
  $('#ai-status').textContent = '';
  alert('IA apagada.');
};

$('#export').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ watched, custom, wishlist, dismissed, diary: diary.get(), prefs, marathon: parseMarathon(load('marathon', {})), estante: shelf.backup() })], { type: 'application/json' }));
  el('a', { href: url, download: 'doramas-backup.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
$('#import').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = parseBackup(text);
    // Backups antigos não têm o diário nem os ajustes.
    const { diary: imported = {}, prefs: look, marathon, estante } = JSON.parse(text);
    if (!isDiary(imported)) throw new Error('O arquivo não é um backup válido.');
    const repeated = Object.keys(data.watched).some((id) => id in watched)
      || Object.keys(data.custom).some((id) => id in custom)
      || Object.keys(data.wishlist).some((id) => id in wishlist);
    if (repeated && !confirm('O backup tem séries que já estão neste aparelho. Substituir pelos dados do backup?')) {
      e.target.value = '';
      return;
    }
    watched = { ...watched, ...data.watched };
    custom = { ...custom, ...data.custom };
    wishlist = { ...wishlist, ...data.wishlist };
    dismissed = { ...dismissed, ...data.dismissed };
    // Assistida não fica também em "Quero ver".
    for (const id of Object.keys(watched)) delete wishlist[id];
    const listsSaved = [save('wishlist', wishlist), save('watched', watched), save('custom', custom), save('dismissed', dismissed)].every(Boolean);
    const diarySaved = diary.set(mergeDiary(diary.get(), imported));
    if (estante) shelf.restore(estante);
    let settingsSaved = true;
    if ((look || marathon) && confirm('Trazer também os ajustes do backup (streamings, visual, sons e tempo de maratona)?')) {
      if (look) { prefs = parsePrefs(look); settingsSaved = savePrefs(); showPrefs(); }
      if (marathon) settingsSaved = save('marathon', parseMarathon(marathon)) && settingsSaved;
    }
    changed();
    alert(!listsSaved || !settingsSaved ? 'O backup não pôde ser salvo neste aparelho. Libere espaço e importe de novo.'
      : diarySaved ? 'Backup importado.' : 'O backup foi importado, menos o diário de episódios.');
  } catch (error) {
    alert(error.message);
  }
  e.target.value = '';
};

function applyLook() {
  const light = prefs.mode === 'light';
  const root = document.documentElement;
  root.dataset.mode = prefs.mode;
  root.dataset.style = prefs.style;
  root.style.setProperty('--accent', COLORS[prefs.color][light ? 1 : 0]);
  $('meta[name=theme-color]').content = light ? '#faf8fc' : '#1a1420';
}

function savePrefs() { const saved = save('prefs', prefs); applyLook(); return saved; }

let audio = null;
// Bolhas geradas no próprio aparelho, sem arquivo de som.
function play(kind) {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!prefs.sound || !Context) return;
  audio ??= new Context();
  audio.resume?.();
  for (const { from, to, at, length } of BUBBLES[kind] ?? []) {
    const start = audio.currentTime + at;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length);
    // Entrada suave para não estalar.
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, start + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + length);
  }
}
// data-sound="none": o botão toca o próprio som só depois que a ação dá certo.
document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (button) play(button.dataset.sound ?? (button.closest('nav') ? 'nav' : 'tap'));
}, true);

$('#sound').onchange = (e) => { prefs.sound = e.target.checked; savePrefs(); play('tap'); };
for (const input of document.querySelectorAll('input[name=style]')) {
  input.onchange = () => { prefs.style = input.value; savePrefs(); };
}
for (const input of document.querySelectorAll('input[name=mode]')) {
  input.onchange = () => { prefs.mode = input.value; savePrefs(); paintColors(); };
}
function paintColors() {
  $('#colors').replaceChildren(...Object.entries(COLORS).map(([name, shades]) => {
    const button = el('button', { type: 'button', title: name, className: name === prefs.color ? 'on' : '' });
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-pressed', String(name === prefs.color));
    button.style.background = shades[prefs.mode === 'light' ? 1 : 0];
    button.onclick = () => { prefs.color = name; savePrefs(); paintColors(); };
    return button;
  }));
}
$('#streamings').append(...Object.entries(PLATFORMS).map(([value, name]) => {
  const box = el('input', { type: 'checkbox', value });
  box.onchange = () => {
    prefs.streamings = [...document.querySelectorAll('#streamings input:checked')].map((i) => i.value);
    savePrefs();
  };
  return el('label', { className: 'check' }, box, name);
}));
// Deixa a tela de Ajustes igual ao que está salvo.
function showPrefs() {
  $('#sound').checked = prefs.sound;
  for (const input of document.querySelectorAll('input[name=style]')) input.checked = input.value === prefs.style;
  for (const input of document.querySelectorAll('input[name=mode]')) input.checked = input.value === prefs.mode;
  for (const box of document.querySelectorAll('#streamings input')) box.checked = prefs.streamings.includes(box.value);
  paintColors();
}
applyLook();
showPrefs();

async function loadCatalog() {
  const episodes = diary.loadData();
  try {
    const res = await fetch('data/catalog.json', { cache: 'no-cache' });
    if (res.ok) catalog = await res.json();
  } catch { /* sem internet e sem cópia salva */ }
  await episodes;
  if (catalog.updatedAt !== detailsFor) { details = null; detailsFor = catalog.updatedAt; }
  if ($('#by-description').checked) await loadDetails();
  changed();
  // Elenco e equipe chegam depois, para não atrasar a lista.
  // O arquivo é grande: só baixa de novo quando o catálogo muda.
  if (!credits || creditsFor !== catalog.updatedAt) {
    const wanted = catalog.updatedAt;
    try {
      const res = await fetch('data/people.json', { cache: 'no-cache' });
      if (res.ok) { credits = await res.json(); creditsFor = wanted; }
    } catch { /* sem eles as sugestões ainda funcionam */ }
  }
  addCredits(catalog.shows, credits);
  if (tab === 'foryou') render();
}

changed();
// O catálogo não espera a instalação do modo offline, que pode demorar ou falhar.
navigator.serviceWorker?.register('sw.js').catch(() => {});
loadCatalog();
navigator.storage?.persist?.();
// App reaberto depois de dias em segundo plano: busca as novidades.
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadCatalog(); });
