import {
  PLATFORMS,
  COUNTRIES,
  mergeCatalog,
  filterShows,
  sortShows,
  isNew,
  BUBBLES,
  parseScore,
  ratingsFromOmdb,
  omdbError,
  parseBackup,
  correctionFor,
  installSteps,
  COLORS,
  parsePrefs,
  byStreaming,
  spotifyLinks,
  bestRatings,
  genreLabel,
  genreKey,
  cleanDismissed,
  categoriesOf,
  cleanSaved,
  countryName,
  isMovie,
  byMode,
  isDorama,
} from './lib.js';
import { createMap } from './mapa.js';
import {
  aplicarTema,
  temaDe,
  temaDoGenero,
  estacaoDe,
  porGenero,
  porEstacao,
  noite,
} from './temas.js';
import { createCity } from './cidade.js';
import {
  hero,
  askScore,
  paintFromPoster,
  startMotion,
  setMotion,
} from './cinema.js';
import { createCards } from './cartoes.js';
import { isDiary, mergeDiary } from './diary-lib.js';
import { createDiary } from './diary.js';
import { openRetro } from './retro-view.js';
import { buildIndex, searchText, fuse } from './busca.js';
import { loadAI, removeAI, AIError } from './ia.js';
import { dailyPhrase, currentSeries, pickVoice } from './phrases.js';
import { openMarathon } from './marathon.js';
import { readDataJson, syncData, loadSynopses, loadCredits } from './dados.js';
import { parseMarathon } from './planner.js';
import { recommend, hasTaste, addCredits } from './recommend.js';
import {
  keepCovers,
  pruneCovers,
  formatBytes,
  coverUrl,
  KEPT,
  BROWSED,
} from './offline.js';
import { paintGuide, reaction, tabLine } from './webtoon.js';
import { createShelf } from './estante.js';

const $ = (sel) => document.querySelector(sel);
const PAGE = 60;

const load = (key, fallback) => {
  let raw = null;
  try {
    raw = localStorage.getItem('doramas.' + key);
    const value = JSON.parse(raw) ?? fallback;
    const clean = cleanSaved(key, value);
    if (JSON.stringify(clean) !== JSON.stringify(value)) keepDamaged(key, raw);
    return clean;
  } catch {
    keepDamaged(key, raw);
    return fallback;
  }
};
// Dado estragado: guarda uma cópia antes que um novo salvamento o apague.
function keepDamaged(key, raw) {
  try {
    if (raw) localStorage.setItem('doramas.' + key + '.danificado', raw);
  } catch {
    /* sem espaço */
  }
}
const save = (key, value) => {
  try {
    localStorage.setItem('doramas.' + key, JSON.stringify(value));
    return true;
  } catch {
    alert('Não foi possível salvar neste aparelho.');
    return false;
  }
};

// version muda quando qualquer uma das listas muda; updatedAt é a data mostrada na tela.
let catalog = { updatedAt: null, version: '', shows: [] };
let credits = null;
let creditsFor = null; // data do catálogo para o qual o elenco foi baixado
let watched = load('watched', {});
let custom = load('custom', {});
let wishlist = load('wishlist', {});
let dismissed = cleanDismissed(load('dismissed', {}));
let prefs = parsePrefs(load('prefs', {}));
let tab = 'all';
// Até a primeira tentativa de leitura terminar, lista vazia não é falha.
let starting = true;
let limit = PAGE;

// Cria elementos sem innerHTML, para nenhum texto externo virar código.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(
    ...children.filter((c) => c !== null && c !== undefined && c !== false),
  );
  return node;
}

// O catálogo é grande: junta, filtra e ordena uma vez, não a cada letra digitada.
let merged = null;
let listed = { key: null, list: [] };
const allShows = () => (merged ??= mergeCatalog(catalog.shows, custom));
// Chamar sempre que o catálogo ou as correções mudarem.
function forget() {
  merged = null;
  listed = { key: null, list: [] };
  filled = null;
  index = null;
}

// O que o Catálogo e o Para você mostram: os streamings marcados e o modo escolhido em Ajustes.
const visible = () =>
  byMode(byStreaming(allShows(), prefs.streamings), prefs.doramaOnly);

// Só dá para dizer que um título saiu quando as três listas chegaram.
let known = null;
const gone = (show) =>
  Boolean(known) && !show.id.startsWith('manual-') && !known.has(show.id);

function catalogList(order) {
  const key = [order, prefs.doramaOnly, ...prefs.streamings].join('|');
  if (key !== listed.key) listed = { key, list: sortShows(visible(), order) };
  return listed.list;
}

const diary = createDiary({
  el,
  load,
  save,
  play,
  poster,
  shows: allShows,
  note: (show) => (gone(show) ? platformText(show) : ''),
  open: (show) => openDetail(show),
  changed: () => render(),
});

// "Quero ver" e "Assistidos" mostram tudo o que foi salvo, em qualquer modo.
function savedShows() {
  const byId = new Map(allShows().map((s) => [s.id, s]));
  // Uma série salva continua na lista mesmo se sair do catálogo.
  return Object.entries(tab === 'wishlist' ? wishlist : watched).map(
    ([id, w]) => byId.get(id) ?? { ...w.show, id },
  );
}

// Refaz a conta só quando algo que muda o resultado mudou, não a cada letra digitada na busca.
let suggested = { key: null, list: [] };
function suggestions() {
  const mine = [watched, wishlist, diary.get(), prefs.streamings];
  const key = JSON.stringify([
    catalog.version,
    prefs.doramaOnly,
    creditsFor,
    custom,
    dismissed,
    ...mine,
  ]);
  if (key !== suggested.key)
    suggested = {
      key,
      list: recommend(
        allShows(),
        ...mine.slice(0, 2),
        mine[3],
        mine[2],
        dismissed,
      ),
    };
  return suggested.list;
}

const shelf = createShelf({
  el,
  load,
  save,
  genreLabel,
  items: (list) => {
    const byId = new Map(allShows().map((s) => [s.id, s]));
    return Object.entries(list === 'wishlist' ? wishlist : watched).map(
      ([id, w]) => ({
        id,
        show: byId.get(id) ?? { ...w.show, id },
        score: w.score,
        at: w.at ?? w.addedAt,
      }),
    );
  },
  open: (show) => openDetail(show),
  summary: (id) => diary.summary(id),
  synopsis: async (id) => {
    await loadDetails();
    return details?.[id]?.o;
  },
  // A estante tem a própria ordem.
  changed: (on) => {
    $('#list').hidden = on;
    if (on) {
      $('#order').hidden = true;
      $('#more').hidden = true;
    }
  },
  redraw: () => render(),
});

function fillSelect(select, label, entries) {
  const value = select.value;
  select.replaceChildren(
    new Option(label, ''),
    ...entries.map(([v, t]) => new Option(t, v)),
  );
  select.value = entries.some(([v]) => String(v) === value) ? value : '';
}

let filled = null;
function fillFilters() {
  const discovering = tab === 'all' || tab === 'foryou';
  const mine = discovering && prefs.streamings.length > 0;
  const only = discovering && prefs.doramaOnly;
  const key = [mine, only, ...prefs.streamings].join('|');
  if (key === filled) return;
  filled = key;
  const shows = byMode(allShows(), only);
  const genres = [...new Set(shows.flatMap((s) => [...categoriesOf(s)]))].sort(
    (a, b) => genreLabel(a).localeCompare(genreLabel(b), 'pt-BR'),
  );
  const countries = [...new Set(shows.map((s) => s.country).filter(Boolean))]
    .map((c) => [c, countryName(c)])
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const years = [...new Set(shows.map((s) => s.year).filter(Boolean))].sort(
    (a, b) => b - a,
  );
  // Sem nenhum filme na lista, o filtro de tipo não teria o que separar.
  $('#type').hidden = !shows.some(isMovie);
  if ($('#type').hidden) $('#type').value = '';
  fillSelect(
    $('#platform'),
    mine ? 'Meus streamings' : 'Todas as plataformas',
    Object.entries(PLATFORMS).filter(
      ([id]) => !mine || prefs.streamings.includes(id),
    ),
  );
  fillSelect(
    $('#genre'),
    'Todos os gêneros',
    genres.map((g) => [g, genreLabel(g)]),
  );
  fillSelect($('#country'), 'Todos os países', countries);
  fillSelect(
    $('#year'),
    'Todos os anos',
    years.map((y) => [y, String(y)]),
  );
}

function poster(show) {
  const box = el(
    'div',
    { className: 'poster' },
    el('span', { textContent: show.title.slice(0, 1) }),
  );
  if (show.poster) {
    const img = el('img', {
      alt: '',
      loading: 'lazy',
      crossOrigin: 'anonymous',
    });
    img.onerror = () => img.remove();
    img.src = coverUrl(show.poster);
    box.append(img);
  }
  return box;
}

function platformText(show) {
  if (gone(show)) return 'Não está mais nas plataformas';
  return [
    ...(show.platforms ?? []).map((p) => PLATFORMS[p] ?? p),
    ...(show.unconfirmed ?? []).map(
      (p) => `${PLATFORMS[p] ?? p} (não confirmado no Brasil)`,
    ),
  ].join(' · ');
}

function ratingsText(show, w) {
  const { imdb, rt } = bestRatings(show, w);
  return [imdb && `IMDb ${imdb}`, rt && `Rotten Tomatoes ${rt}`]
    .filter(Boolean)
    .join(' · ');
}

function card(show, reasons = []) {
  const w = watched[show.id];
  const button = el(
    'button',
    { type: 'button' },
    poster(show),
    el(
      'div',
      {},
      el('strong', { textContent: show.title }),
      isNew(show) && el('em', { textContent: ' Novo' }),
      el('small', {
        textContent: [
          isMovie(show) && 'Filme',
          show.year,
          countryName(show.country),
        ]
          .filter(Boolean)
          .join(' · '),
      }),
      el('small', { className: 'platforms', textContent: platformText(show) }),
      ratingsText(show, w) &&
        el('small', { textContent: ratingsText(show, w) }),
      diary.summary(show.id) &&
        el('small', { className: 'mine', textContent: diary.summary(show.id) }),
      ...reasons.map((textContent) =>
        el('small', { className: 'why', textContent }),
      ),
      wishlist[show.id] &&
        el('small', { className: 'mine', textContent: '★ Quero ver' }),
      w &&
        el('small', {
          className: 'mine',
          textContent: [
            '✓ Assistido',
            w.score !== null &&
              w.score !== undefined &&
              `minha nota ${String(w.score).replace('.', ',')}`,
          ]
            .filter(Boolean)
            .join(' · '),
        }),
    ),
  );
  button.onclick = () => openDetail(show);
  if (tab !== 'foryou') return el('li', {}, button);
  const skip = el('button', {
    type: 'button',
    className: 'dismiss',
    textContent: 'Não me interessa',
  });
  skip.setAttribute('aria-label', `Não me interessa: ${show.title}`);
  skip.dataset.sound = 'none';
  skip.onclick = () => dismiss(show);
  return el('li', { className: 'suggestion' }, button, skip);
}

function dismiss(show) {
  dismissed = {
    ...dismissed,
    [show.id]: { title: show.title || show.id, at: new Date().toISOString() },
  };
  if (save('dismissed', dismissed)) play('remove');
  render();
}

// Marca como assistido (nota pode ser null). Usada pela tela do título e pelos cartões.
function setWatched(show, score) {
  // A data é a da primeira marcação; mudar a nota depois não muda o ano.
  const at = watched[show.id] ? {} : { at: new Date().toISOString() };
  watched[show.id] = { ...watched[show.id], ...at, score, show };
  const saved = save('watched', watched);
  // Depois de assistida, sai da lista "Quero ver".
  if (saved && wishlist[show.id]) {
    delete wishlist[show.id];
    save('wishlist', wishlist);
  }
  keep([show.poster]);
  rememberAbout();
  return saved;
}

function toggleWish(show) {
  if (wishlist[show.id]) delete wishlist[show.id];
  else wishlist[show.id] = { show, addedAt: new Date().toISOString() };
  const saved = save('wishlist', wishlist);
  keep([show.poster]);
  rememberAbout();
  return saved;
}

// Os cartões guardam como o título estava, para o "Desfazer".
const before = new Map();
function cardAction(way, show, score) {
  const lists = { watched, wishlist, dismissed };
  before.set(
    show.id,
    Object.fromEntries(
      Object.entries(lists).map(([name, list]) => [name, list[show.id]]),
    ),
  );
  let saved = true;
  if (way === 'right') saved = wishlist[show.id] ? true : toggleWish(show);
  else if (way === 'up') saved = setWatched(show, score);
  else {
    dismissed = {
      ...dismissed,
      [show.id]: { title: show.title || show.id, at: new Date().toISOString() },
    };
    saved = save('dismissed', dismissed);
  }
  if (saved) play(way === 'left' ? 'remove' : 'save');
  return saved;
}
function cardUndo(show) {
  const was = before.get(show.id);
  for (const [name, list] of Object.entries({ watched, wishlist, dismissed })) {
    if (was?.[name]) list[show.id] = was[name];
    else delete list[show.id];
    save(name, list);
  }
  keep(listPosters());
  rememberAbout();
  play('remove');
}

// Ainda sem decisão: entra no monte.
const pending = (s) =>
  !watched[s.id] &&
  !wishlist[s.id] &&
  !Object.hasOwn(dismissed, s.id) &&
  !diary.get()[s.id];

// O monte dos cartões: as sugestões; sem gosto conhecido ainda, os populares.
function cardList() {
  const filters = Object.fromEntries(
    ['query', 'type', 'platform', 'genre', 'country', 'year'].map((k) => [
      k,
      $('#' + k).value,
    ]),
  );
  const rank = new Map(suggestions().map((r, i) => [r.show.id, i]));
  let shows = filterShows(
    byMode(allShows(), prefs.doramaOnly).filter(
      (s) => rank.has(s.id) && pending(s),
    ),
    filters,
  ).sort((a, b) => rank.get(a.id) - rank.get(b.id));
  const title = shows.length ? 'Para você' : 'Populares para começar';
  if (!shows.length)
    shows = filterShows(catalogList('popular'), filters).filter(pending);
  return { title, shows: shows.slice(0, 30) };
}

const cards = createCards({
  dialog: $('#cards'),
  el,
  list: cardList,
  pending,
  act: cardAction,
  undo: cardUndo,
  open: (show) => openDetail(show),
  info: (show) =>
    [
      isMovie(show) && 'Filme',
      show.year,
      countryName(show.country),
      [...categoriesOf(show)].slice(0, 2).map(genreLabel).join(', '),
    ]
      .filter(Boolean)
      .join(' · '),
  theme: (element, show) =>
    aplicarTema(element, show && porGenero() ? temaDe(show) : null),
  changed: () => render(),
});

// Lista em Ajustes para desfazer o "Não me interessa".
function paintDismissed() {
  const titles = new Map(allShows().map((s) => [s.id, s.title]));
  const items = Object.entries(dismissed)
    .map(([id, d]) => [id, String(titles.get(id) ?? d.title)])
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  $('#dismissed-empty').hidden = items.length > 0;
  $('#dismissed').replaceChildren(
    ...items.map(([id, title]) => {
      const back = el('button', {
        type: 'button',
        textContent: 'Voltar a sugerir',
      });
      back.setAttribute('aria-label', `Voltar a sugerir ${title}`);
      back.dataset.sound = 'none';
      back.onclick = () => {
        delete dismissed[id];
        if (save('dismissed', dismissed)) play('save');
        paintDismissed();
      };
      return el(
        'div',
        { className: 'bar' },
        el('span', { textContent: title }),
        back,
      );
    }),
  );
}

function paintBadge() {
  const news = diary.newCount();
  $('nav button[data-tab=diary] span').textContent = news
    ? `Diário (${news})`
    : 'Diário';
  // Número no ícone do app instalado, onde o aparelho permitir.
  (news ? navigator.setAppBadge?.(news) : navigator.clearAppBadge?.())?.catch(
    () => {},
  );
}

function paintTopGuide() {
  if (prefs.look !== 'webtoon') return;
  const counts = {
    news: diary.newCount(),
    watched: Object.keys(watched).length,
    wished: Object.keys(wishlist).length,
  };
  const mood =
    (tab === 'watched' && counts.watched) || (tab === 'diary' && counts.news)
      ? 'love'
      : 'happy';
  paintGuide($('#guide'), { mood, text: tabLine(tab, counts) });
}

let shownPhrase = '';
// Os celulares carregam a lista de vozes aos poucos: pede logo para estar pronta no toque.
window.speechSynthesis?.getVoices();

function speak(phrase, status) {
  const synth = window.speechSynthesis;
  const missing = `Este aparelho não conseguiu falar ${phrase.language}. Instale a voz desse idioma nos ajustes de voz do celular ou tente com internet.`;
  if (!synth || !window.SpeechSynthesisUtterance) {
    status.textContent = missing;
    return;
  }
  const voice = pickVoice(synth.getVoices(), phrase.code);
  if (voice === null) {
    status.textContent = missing;
    return;
  }
  const utterance = new SpeechSynthesisUtterance(phrase.text);
  utterance.lang = phrase.code;
  if (voice) utterance.voice = voice;
  utterance.rate = 0.85;
  utterance.onerror = (e) => {
    if (!['canceled', 'interrupted'].includes(e.error))
      status.textContent = missing;
  };
  // Sem a lista de vozes, não há como saber se a do idioma existe: tenta e avisa.
  status.textContent = voice
    ? ''
    : `Se não ouvir ${phrase.language}, instale a voz desse idioma no celular.`;
  synth.cancel();
  synth.speak(utterance);
}

function renderPhrase() {
  const box = $('#phrase');
  box.hidden = tab !== 'all';
  const show = currentSeries(diary.get(), watched, allShows());
  // Quem só viu títulos em outros idiomas não recebe frase; sem nada visto, começa pelo coreano.
  const started =
    Object.keys(watched).length ||
    Object.values(diary.get()).some(
      (d) => Object.keys(d.episodes ?? {}).length,
    );
  if (!show && started) {
    box.hidden = true;
    shownPhrase = '';
    return;
  }
  const phrase = dailyPhrase(show);
  const key = [phrase.text, phrase.code, show?.title].join('|');
  // Filtrar a lista não deve apagar o aviso nem recriar o cartão.
  if (key === shownPhrase) return;
  shownPhrase = key;
  const status = el('p', { className: 'status', role: 'status' });
  const listen = el('button', {
    type: 'button',
    textContent: '🔊 Ouvir',
    onclick: () => speak(phrase, status),
  });
  // O som de bolha não pode tocar por cima da pronúncia.
  listen.dataset.sound = 'none';
  box.replaceChildren(
    el('small', { textContent: `Frase do dia em ${phrase.language}` }),
    el('p', {
      className: 'phrase-text',
      textContent: phrase.text,
      lang: phrase.code,
    }),
    el('small', { textContent: phrase.reading }),
    el('p', { textContent: phrase.translation }),
    listen,
    el('small', {
      textContent: show
        ? `Por causa de: ${show.title}`
        : 'Marque um episódio, uma série ou um filme para a frase acompanhar o que você vê.',
    }),
    status,
  );
}

// "séries", "filmes" ou "títulos", conforme o que a lista pode conter.
function nouns(type) {
  if (type === 'movie') return ['filme', 'filmes'];
  if (type === 'tv' || $('#type').hidden) return ['série', 'séries'];
  return ['título', 'títulos'];
}

function catalogSize() {
  const count = (n, one, many) =>
    `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
  const movies = catalog.shows.filter(isMovie).length;
  const series = count(catalog.shows.length - movies, 'série', 'séries');
  return movies ? `${series} e ${count(movies, 'filme', 'filmes')}` : series;
}

// Conforme a aparência escolhida: o gênero do filtro muda o visual; sem gênero, vale a estação do ano.
function paintTheme() {
  const listing = tab !== 'settings' && tab !== 'diary';
  const genre = listing ? $('#genre').value : '';
  const theme = genre
    ? porGenero() && temaDoGenero(genre)
    : porEstacao() && estacaoDe();
  aplicarTema(document.documentElement, theme || null);
  // Em toda aparência, o tom do fundo acompanha o dia e a noite.
  document.documentElement.dataset.hora = noite() ? 'noite' : 'dia';
  paintThemeColor();
}

function paintThemeColor() {
  const bg = getComputedStyle(document.documentElement)
    .getPropertyValue('--bg')
    .trim();
  $('meta[name=theme-color]').content = bg;
}

function render() {
  paintBadge();
  paintTheme();
  paintTopGuide();
  $('#list-view').hidden = tab === 'settings' || tab === 'diary';
  $('#settings-view').hidden = tab !== 'settings';
  $('#diary-view').hidden = tab !== 'diary';
  if (tab === 'diary') {
    $('#diary-view').replaceChildren(...diary.view());
    return;
  }
  if (tab === 'settings') {
    paintDismissed();
    paintSpace();
    $('#updated').textContent = catalog.updatedAt
      ? `Catálogo atualizado em ${new Date(catalog.updatedAt).toLocaleDateString('pt-BR')}, com ${catalogSize()}.`
      : starting
        ? 'Carregando o catálogo…'
        : 'O catálogo ainda não foi gerado.';
    return;
  }
  renderPhrase();
  const filters = Object.fromEntries(
    ['query', 'type', 'platform', 'genre', 'country', 'year'].map((k) => [
      k,
      $('#' + k).value,
    ]),
  );
  const forYou = tab === 'foryou';
  $('#order').hidden = forYou;
  $('#add').hidden = forYou;
  const why = new Map(
    forYou ? suggestions().map((r) => [r.show.id, r.reasons]) : [],
  );
  // Busca por descrição não se mistura com as sugestões.
  const describing = !forYou && $('#by-description').checked;
  $('#ai-box').hidden = !describing;
  $('#by-description').parentElement.hidden = forYou;
  $('#query').placeholder = describing
    ? 'Ex.: médica que volta no tempo'
    : prefs.doramaOnly
      ? 'Pesquisar doramas'
      : 'Pesquisar séries e filmes';
  $('#query').setAttribute('aria-label', $('#query').placeholder);
  // Na busca por descrição a ordem é a de semelhança, não a escolhida.
  $('#order').disabled = describing && Boolean(filters.query.trim());
  const found = forYou
    ? filterShows(
        byMode(allShows(), prefs.doramaOnly).filter((s) => why.has(s.id)),
        filters,
      )
    : describing && filters.query.trim()
      ? byDescription(
          filterShows(tab === 'all' ? visible() : savedShows(), {
            ...filters,
            query: '',
          }),
          filters.query,
        )
      : tab === 'all'
        ? filterShows(catalogList($('#order').value), filters)
        : sortShows(filterShows(savedShows(), filters), $('#order').value);
  // As sugestões saem na ordem do recomendador, não na do catálogo.
  if (forYou) {
    const rank = new Map([...why.keys()].map((id, i) => [id, i]));
    found.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    // Quase tudo se parece um pouco; só as melhores são sugestão de verdade.
    found.splice(30);
  }
  $('#list').replaceChildren(
    ...found.slice(0, limit).map((s) => card(s, why.get(s.id))),
  );
  const noun = forYou ? ['sugestão', 'sugestões'] : nouns(filters.type);
  $('#count').textContent =
    `${found.length.toLocaleString('pt-BR')} ${noun[found.length === 1 ? 0 : 1]}`;
  // A busca por descrição mostra só as mais parecidas; sem avisar, pareceria que não há outras.
  if (describing && filters.query.trim() && found.length === RESULTS)
    $('#count').textContent = `Os ${RESULTS} títulos mais parecidos`;
  const rated = Object.values(watched).filter(
    (w) => typeof w?.score === 'number',
  ).length;
  if (forYou && found.length && rated < 5)
    $('#count').textContent += ' · dê mais notas para acertar mais';
  $('#more').hidden = found.length <= limit;
  $('#city-open').hidden = tab !== 'watched';
  $('#retro').hidden = tab !== 'watched' || !Object.keys(watched).length;
  $('#cards-open').hidden = !forYou || !allShows().length;
  $('#empty').hidden = found.length > 0;
  $('#empty').textContent =
    forYou && !hasTaste(watched, wishlist, diary.get())
      ? 'Para receber sugestões, abra no Catálogo alguns títulos que você já viu e dê nota (a partir de 7 conta como gostei), ou toque em "Quero ver" nos que chamaram sua atenção.'
      : tab === 'watched' && !Object.keys(watched).length
        ? 'Você ainda não marcou nada como assistido.'
        : tab === 'wishlist' && !Object.keys(wishlist).length
          ? 'Sua lista está vazia. Abra um título e toque em "Quero ver".'
          : catalog.shows.length
            ? 'Nada encontrado com esses filtros.'
            : starting
              ? 'Carregando o catálogo…'
              : 'O catálogo ainda não foi baixado. Conecte à internet e abra o app de novo, ou adicione um título.';
  shelf.render(
    tab === 'watched' || tab === 'wishlist' ? tab : null,
    found.map((s) => s.id),
  );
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
  const byId = new Map(shows.map((s) => [s.id, s]));
  // Filtra antes de juntar: senão o corte das duas listas esconde quem passa no filtro.
  const inside = (list) => list.filter((r) => byId.has(r.id));
  const ranked =
    ai && meaning.query === query
      ? fuse(inside(text), inside(meaning.ranked), 300)
      : text;
  return ranked
    .map((r) => byId.get(r.id))
    .filter(Boolean)
    .slice(0, RESULTS);
}

async function loadDetails() {
  if (details) return;
  const found = await loadSynopses(allShows().map((s) => s.id));
  // Sem internet e sem cópia: busca só por título e gênero, e tenta de novo depois.
  if (Object.keys(found).length) {
    details = found;
    index = null;
  }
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
    if (
      ai &&
      query.trim() &&
      tab !== 'foryou' &&
      $('#by-description').checked
    ) {
      let ranked;
      try {
        ranked = await ai(query);
      } catch {
        $('#ai-status').textContent =
          'A IA falhou neste aparelho. A busca segue sem ela.';
        return;
      }
      // Uma resposta atrasada não pode apagar a da frase atual.
      if ($('#query').value === query) {
        meaning = { query, ranked };
        render();
      }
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
    ai = await loadAI(
      (bytes) => {
        status.textContent = `Baixando a IA: ${Math.round(bytes / 1e6)} MB. Deixe o app aberto.`;
      },
      () => {
        status.textContent = 'O download falhou. Tentando de novo…';
      },
    );
    save('ia', true);
    $('#ai-on').hidden = true;
    status.textContent = 'IA ligada.';
    describe();
  } catch (error) {
    status.textContent =
      error instanceof AIError
        ? error.message
        : 'Não foi possível ligar a IA. Confira a internet e o espaço no aparelho.';
  }
  $('#ai-on').disabled = false;
  $('#ai-off').disabled = false;
}

async function fetchRatings(show) {
  const key = load('omdbKey', '');
  if (!key) throw new Error('Cadastre a chave do OMDb em Ajustes.');
  if (!show.imdbId) throw new Error('Este título não tem código do IMDb.');
  const res = await fetch(
    `https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(show.imdbId)}`,
  ).catch(() => {
    throw new Error('Sem internet para buscar as notas.');
  });
  const data = await res.json().catch(() => ({}));
  if (data.Response !== 'True')
    throw new Error(omdbError(data.Error ?? res.status));
  return ratingsFromOmdb(data);
}

function field(label, input) {
  return el('label', {}, label, input);
}

const openMap = createMap(
  () => ({ shows: allShows(), watched, wishlist }),
  (show) => openDetail(show),
);

// Sinopse, elenco e direção dos títulos pedidos. Os dos títulos salvos também são copiados
// para o aparelho, para continuarem lá se o título sair do catálogo.
async function aboutOf(shows) {
  const ids = shows.map((s) => s.id);
  const [synopses, credits] = await Promise.all([
    loadSynopses(ids),
    loadCredits(ids),
  ]);
  const names = (ids, max) =>
    (ids ?? [])
      .slice(0, max)
      .map((p) => credits.people[p]?.name)
      .filter(Boolean);
  return Object.fromEntries(
    shows
      .filter((s) => synopses[s.id] || credits.shows[s.id])
      .map((s) => [
        s.id,
        {
          o: synopses[s.id]?.o ?? '',
          cast: names(credits.shows[s.id]?.cast, 8),
          directors: names(credits.shows[s.id]?.directors, 3),
        },
      ]),
  );
}

async function rememberAbout() {
  const about = load('about', {});
  const ids = new Set([watched, wishlist, diary.get()].flatMap(Object.keys));
  const kept = Object.fromEntries(
    Object.entries(about).filter(([id]) => ids.has(id)),
  );
  const missing = allShows().filter((s) => ids.has(s.id) && !kept[s.id]);
  const next = { ...kept, ...(missing.length ? await aboutOf(missing) : {}) };
  if (JSON.stringify(next) !== JSON.stringify(about)) save('about', next);
}

async function fillAbout(box, show) {
  const found = (await aboutOf([show]))[show.id] ?? load('about', {})[show.id];
  if (!found) return;
  const names = (label, list) =>
    list?.length
      ? el('p', {
          className: 'small',
          textContent: `${label}: ${list.join(', ')}`,
        })
      : null;
  box.replaceChildren(
    ...[
      found.o && el('p', { textContent: found.o }),
      names('Elenco', found.cast),
      names('Direção', found.directors),
    ].filter(Boolean),
  );
}
const openCity = createCity(
  () => ({ shows: allShows(), watched, diary: diary.get() }),
  (show) => openDetail(show),
);

function openDetail(show) {
  const dialog = $('#detail');
  const w = watched[show.id];
  const status = el('p', { className: 'status', role: 'status' });
  const score = el('input', {
    inputMode: 'decimal',
    value: w?.score ?? '',
    placeholder: '0 a 10',
  });
  const ratings = el('p', { textContent: ratingsText(show, w) });
  // No webtoon, a Pipoca reage à nota enquanto ela é digitada.
  const guide = el('div', { className: 'guide' });
  const react = () => paintGuide(guide, reaction(parseScore(score.value)));
  score.oninput = react;
  react();

  const saveWatched = el('button', {
    type: 'button',
    className: 'wide main',
    textContent: w ? 'Salvar nota' : 'Marcar como assistido',
  });
  saveWatched.dataset.sound = 'none';
  saveWatched.onclick = async () => {
    const value = parseScore(score.value);
    if (value === undefined) {
      status.textContent = 'A nota deve ser um número de 0 a 10.';
      return;
    }
    const saved = setWatched(show, value);
    wish.hidden = true;
    render();
    if (saved) {
      play('save');
      paintQuick();
    }
    status.textContent = saved ? 'Salvo.' : 'Não foi salvo.';
    saveWatched.textContent = 'Salvar nota';
    remove.hidden = false;
    if (!ratingsText(show, watched[show.id]) && load('omdbKey', ''))
      await update();
  };

  const update = async () => {
    status.textContent = 'Buscando notas…';
    try {
      const r = await fetchRatings(show);
      if (watched[show.id]) {
        Object.assign(
          watched[show.id],
          Object.fromEntries(Object.entries(r).filter(([, v]) => v)),
          { ratedAt: new Date().toISOString().slice(0, 10) },
        );
        save('watched', watched);
        render();
      }
      ratings.textContent = ratingsText(show, watched[show.id] ?? r);
      status.textContent = ratings.textContent
        ? ''
        : 'Ainda não há notas para este título.';
    } catch (error) {
      status.textContent = error.message;
    }
  };
  const refresh = el('button', {
    type: 'button',
    textContent: 'Buscar notas IMDb/Rotten',
    onclick: update,
  });

  const wishText = () =>
    wishlist[show.id] ? 'Tirar do "Quero ver"' : 'Quero ver';
  const wish = el('button', {
    type: 'button',
    textContent: wishText(),
    hidden: Boolean(w) && !wishlist[show.id],
  });
  wish.dataset.sound = 'none';
  wish.onclick = () => {
    if (toggleWish(show)) play(wishlist[show.id] ? 'save' : 'remove');
    wish.textContent = wishText();
    render();
  };

  const remove = el('button', {
    type: 'button',
    textContent: 'Tirar dos assistidos',
    hidden: !w,
  });
  remove.dataset.sound = 'none';
  remove.onclick = () => {
    if (!confirm('Tirar dos assistidos e apagar sua nota?')) return;
    delete watched[show.id];
    if (save('watched', watched)) play('remove');
    dialog.close();
    render();
  };

  const spotify = spotifyLinks(show);
  const about = el('div', {});
  fillAbout(about, show);
  const link = (href, textContent) =>
    el('a', {
      href,
      textContent,
      target: '_blank',
      rel: 'noopener',
      className: 'button',
    });

  wish.className = 'main';
  const seen = el('button', { type: 'button', textContent: '✓ Já vi' });
  const skip = el('button', { type: 'button' });
  seen.dataset.sound = skip.dataset.sound = 'none';
  const quick = el('div', { className: 'quick' }, wish, seen, skip);
  function paintQuick() {
    seen.hidden = skip.hidden = Boolean(watched[show.id]);
    skip.textContent = Object.hasOwn(dismissed, show.id)
      ? '↶ Voltar a sugerir'
      : '✕ Não me interessa';
  }
  seen.onclick = () => {
    if (dialog.querySelector('.ask')) return;
    const ask = askScore(el, show, (value) => {
      if (!setWatched(show, value)) return false;
      play('save');
      render();
      openDetail(show);
      // A janela foi refeita: devolve o foco e confirma que salvou.
      dialog.querySelector('.close').focus();
      dialog.querySelector('p.status').textContent = 'Salvo.';
      return true;
    });
    quick.after(ask);
    ask.querySelector('input').focus({ preventScroll: true });
    ask.scrollIntoView({ block: 'center' });
  };
  skip.onclick = () => {
    if (Object.hasOwn(dismissed, show.id)) {
      delete dismissed[show.id];
      if (save('dismissed', dismissed)) play('save');
      render();
    } else dismiss(show);
    paintQuick();
  };
  paintQuick();

  dialog.replaceChildren(
    el('button', {
      type: 'button',
      className: 'close',
      textContent: '✕',
      ariaLabel: 'Fechar',
      onclick: () => dialog.close(),
    }),
    hero(
      el,
      show,
      el('h2', { textContent: show.title }),
      el('p', {
        className: 'small',
        textContent: [
          show.originalTitle !== show.title && show.originalTitle,
          isMovie(show) && 'Filme',
          show.year,
          countryName(show.country),
        ]
          .filter(Boolean)
          .join(' · '),
      }),
      quick,
    ),
    el(
      'p',
      { className: 'chips' },
      ...[...[...categoriesOf(show)].map(genreLabel), platformText(show)]
        .filter(Boolean)
        .map((textContent) => el('span', { textContent })),
    ),
    about,
    el(
      'p',
      { className: 'links' },
      link(spotify.soundtrack, '♫ Trilha no Spotify'),
      link(spotify.playlists, '♫ Playlists no Spotify'),
      el('button', {
        type: 'button',
        textContent: '🕸 Ver no mapa',
        onclick: () => {
          dialog.close();
          openMap(show);
        },
      }),
    ),
    diary.section(show),
    guide,
    field('Minha nota', score),
    ratings,
    status,
    el(
      'div',
      { className: 'actions' },
      saveWatched,
      refresh,
      remove,
      el('button', {
        type: 'button',
        textContent: 'Corrigir dados',
        onclick: () => openEditor(show),
      }),
      el('button', {
        type: 'button',
        className: 'wide',
        textContent: 'Fechar',
        onclick: () => dialog.close(),
      }),
    ),
  );
  // O gênero do filtro, se o título for dele; senão o mais marcante do título.
  const chosen = $('#genre').value;
  aplicarTema(
    dialog,
    porGenero()
      ? (categoriesOf(show).has(chosen) && temaDoGenero(chosen)) || temaDe(show)
      : null,
  );
  dialog.classList.add('cinema');
  startMotion();
  paintFromPoster(dialog, show.poster);
  if (!dialog.open) dialog.showModal();
  // A janela é reaproveitada: cada série começa do alto.
  dialog.scrollTop = 0;
}

// A mesma janela serve a outras telas: ao sair do título, volta ao tamanho normal.
function plainDialog(dialog) {
  dialog.classList.remove('cinema');
  paintFromPoster(dialog, null);
}
$('#detail').addEventListener('close', () => {
  // Fechar e reabrir na hora (título para título) não desfaz a tela cheia.
  if ($('#detail').open) return;
  plainDialog($('#detail'));
  cards.refresh();
});

function openEditor(show) {
  const dialog = $('#detail');
  plainDialog(dialog);
  aplicarTema(dialog, null);
  const title = el('input', { value: show?.title ?? '', required: true });
  const year = el('input', {
    type: 'number',
    min: 1950,
    max: 2100,
    value: show?.year ?? '',
  });
  const type = el(
    'select',
    {},
    new Option('Série', 'tv'),
    new Option('Filme', 'movie'),
  );
  type.value = show && isMovie(show) ? 'movie' : 'tv';
  const current = show?.country ?? (prefs.doramaOnly ? 'KR' : 'US');
  const codes = new Set([
    ...Object.keys(COUNTRIES),
    current,
    ...(prefs.doramaOnly
      ? []
      : [
          'US',
          'BR',
          ...allShows()
            .map((s) => s.country)
            .filter(Boolean),
        ]),
  ]);
  const country = el(
    'select',
    {},
    ...[...codes]
      .map((c) => [countryName(c), c])
      .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
      .map(([t, v]) => new Option(t, v)),
  );
  country.value = current;
  const genres = el('input', {
    value: (show?.genres ?? []).map(genreLabel).join(', '),
    placeholder: 'Drama, Comédia',
  });
  const boxes = Object.entries(PLATFORMS).map(([value, name]) =>
    el(
      'label',
      { className: 'check' },
      el('input', {
        type: 'checkbox',
        value,
        checked: show?.platforms?.includes(value) ?? false,
      }),
      name,
    ),
  );
  const imdbId = el('input', {
    value: show?.imdbId ?? '',
    placeholder: 'tt1234567',
  });

  const submit = el('button', { type: 'submit', textContent: 'Salvar' });
  submit.dataset.sound = 'none';

  const form = el(
    'form',
    {},
    el('h2', { textContent: show ? 'Corrigir dados' : 'Adicionar título' }),
    field('Nome', title),
    // No modo só doramas um filme sumiria da lista logo depois de salvo.
    !prefs.doramaOnly && field('Tipo', type),
    field('Ano', year),
    field('País', country),
    field('Gêneros (separados por vírgula)', genres),
    el('fieldset', {}, el('legend', { textContent: 'Plataformas' }), ...boxes),
    field('Código do IMDb (opcional)', imdbId),
    submit,
    show &&
      custom[show.id] &&
      catalog.shows.some((s) => s.id === show.id) &&
      el('button', {
        type: 'button',
        textContent: 'Desfazer minhas correções',
        onclick: () => {
          delete custom[show.id];
          save('custom', custom);
          forget();
          changed();
          dialog.close();
        },
      }),
    show?.id.startsWith('manual-') &&
      el('button', {
        type: 'button',
        textContent: 'Excluir título',
        className: 'delete-show',
        onclick: () => {
          if (
            !confirm('Excluir este título, a sua nota e os episódios marcados?')
          )
            return;
          delete custom[show.id];
          delete watched[show.id];
          delete wishlist[show.id];
          delete dismissed[show.id];
          const saved = [
            save('dismissed', dismissed),
            save('wishlist', wishlist),
            save('custom', custom),
            save('watched', watched),
            diary.remove(show.id),
          ];
          if (saved.every(Boolean)) play('remove');
          forget();
          changed();
          dialog.close();
        },
      }),
    // Quem veio da janela da série volta para ela.
    el('button', {
      type: 'button',
      textContent: 'Cancelar',
      onclick: () => (show ? openDetail(show) : dialog.close()),
    }),
  );
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!title.value.trim()) return;
    const id = show?.id ?? `manual-${Date.now()}`;
    const platforms = boxes
      .map((b) => b.firstChild)
      .filter((i) => i.checked)
      .map((i) => i.value);
    const edited = {
      title: title.value.trim(),
      year: Number(year.value) || null,
      country: country.value,
      genres: genres.value
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .map(genreKey),
      platforms,
      unconfirmed: (show?.unconfirmed ?? []).filter(
        (p) => !platforms.includes(p),
      ),
      imdbId: imdbId.value.trim() || null,
    };
    // Série é o padrão: o tipo só é guardado quando diz algo.
    if (type.value === 'movie' || show?.type) edited.type = type.value;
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
    if (watched[id]) {
      watched[id].show = { ...watched[id].show, ...edited };
      saved = save('watched', watched) && saved;
    }
    if (wishlist[id]) {
      wishlist[id].show = { ...wishlist[id].show, ...edited };
      saved = save('wishlist', wishlist) && saved;
    }
    saved = diary.edit(id, edited) && saved;
    if (saved) play('save');
    forget();
    changed();
    dialog.close();
  };
  const erase = form.querySelector('.delete-show');
  if (erase) erase.dataset.sound = 'none';
  dialog.replaceChildren(form);
  if (!dialog.open) dialog.showModal();
}

function changed() {
  fillFilters();
  render();
}

// Com o app aberto em duas abas, uma não pode salvar por cima do que a outra salvou.
window.addEventListener('storage', (event) => {
  if (!event.key?.startsWith('doramas.')) return;
  watched = load('watched', {});
  custom = load('custom', {});
  wishlist = load('wishlist', {});
  dismissed = cleanDismissed(load('dismissed', {}));
  prefs = parsePrefs(load('prefs', {}));
  diary.reload();
  if (event.key === 'doramas.prefs') {
    applyLook();
    applyName();
    showPrefs();
  }
  forget();
  changed();
});

let installPrompt = null;
const installed = () =>
  matchMedia('(display-mode: standalone)').matches ||
  navigator.standalone === true;
$('#install').hidden = installed();

// O Chrome avisa quando dá para instalar direto; o Safari não tem esse aviso.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => {
  $('#install').hidden = true;
});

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
    el(
      'ol',
      {},
      ...installSteps(navigator.userAgent, navigator.maxTouchPoints).map((t) =>
        el('li', { textContent: t }),
      ),
    ),
    el('button', {
      type: 'button',
      textContent: 'Fechar',
      onclick: () => dialog.close(),
    }),
  );
  dialog.showModal();
};

for (const button of document.querySelectorAll('nav button')) {
  button.onclick = () => {
    tab = button.dataset.tab;
    limit = PAGE;
    for (const b of document.querySelectorAll('nav button')) {
      b.classList.toggle('on', b === button);
      if (b === button) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
    changed();
    addCast();
    window.scrollTo(0, 0);
  };
}
for (const id of [
  'query',
  'type',
  'platform',
  'genre',
  'country',
  'year',
  'order',
]) {
  $('#' + id).addEventListener('input', () => {
    if (id === 'query' && $('#by-description').checked) return describe();
    limit = PAGE;
    render();
  });
}
$('#cards-open').onclick = () => {
  startMotion();
  cards.open();
};
$('#more').onclick = () => {
  limit += PAGE;
  render();
};
$('#add').onclick = () => openEditor(null);
$('#city-open').onclick = openCity;
$('#retro').onclick = () =>
  openRetro({
    dialog: $('#detail'),
    el,
    watched,
    diary: load('diary', {}),
    shows: allShows(),
  });
$('#marathon').onclick = () =>
  openMarathon({
    dialog: $('#detail'),
    el,
    load,
    save,
    shows: allShows(),
    streamings: prefs.streamings,
  });

$('#omdb-key').value = load('omdbKey', '');
$('#omdb-key').onchange = (e) => save('omdbKey', e.target.value.trim());

$('#by-description').onchange = () => {
  describe();
  if ($('#by-description').checked && !ai && load('ia', false)) startAI();
};
$('#ai-on').onclick = () => {
  if (
    load('ia', false) ||
    confirm(
      'A IA baixa cerca de 140 MB uma única vez. Use de preferência no Wi-Fi. Continuar?',
    )
  )
    startAI();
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
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          watched,
          custom,
          wishlist,
          dismissed,
          diary: diary.get(),
          prefs,
          marathon: parseMarathon(load('marathon', {})),
          estante: shelf.backup(),
        }),
      ],
      { type: 'application/json' },
    ),
  );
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
    const {
      diary: imported = {},
      prefs: look,
      marathon,
      estante,
    } = JSON.parse(text);
    if (!isDiary(imported))
      throw new Error('O arquivo não é um backup válido.');
    const repeated =
      Object.keys(data.watched).some((id) => id in watched) ||
      Object.keys(data.custom).some((id) => id in custom) ||
      Object.keys(data.wishlist).some((id) => id in wishlist);
    if (
      repeated &&
      !confirm(
        'O backup tem títulos que já estão neste aparelho. Substituir pelos dados do backup?',
      )
    ) {
      e.target.value = '';
      return;
    }
    watched = { ...watched, ...data.watched };
    custom = { ...custom, ...data.custom };
    wishlist = { ...wishlist, ...data.wishlist };
    dismissed = { ...dismissed, ...data.dismissed };
    forget();
    // Assistido não fica também em "Quero ver".
    for (const id of Object.keys(watched)) delete wishlist[id];
    const listsSaved = [
      save('wishlist', wishlist),
      save('watched', watched),
      save('custom', custom),
      save('dismissed', dismissed),
    ].every(Boolean);
    const diarySaved = diary.set(mergeDiary(diary.get(), imported));
    if (estante) shelf.restore(estante);
    // O que veio do backup também fica guardado para usar sem internet.
    keep(listPosters());
    rememberAbout();
    let settingsSaved = true;
    if (
      (look || marathon) &&
      confirm(
        'Trazer também os ajustes do backup (streamings, visual, sons e tempo de maratona)?',
      )
    ) {
      // Backup antigo não diz o modo: fica o deste aparelho.
      if (look) {
        prefs = parsePrefs({ doramaOnly: prefs.doramaOnly, ...look });
        settingsSaved = savePrefs();
        showPrefs();
      }
      if (marathon)
        settingsSaved =
          save('marathon', parseMarathon(marathon)) && settingsSaved;
    }
    changed();
    alert(
      !listsSaved || !settingsSaved
        ? 'O backup não pôde ser salvo neste aparelho. Libere espaço e importe de novo.'
        : diarySaved
          ? 'Backup importado.'
          : 'O backup foi importado, menos o diário de episódios.',
    );
  } catch (error) {
    alert(error.message);
  }
  e.target.value = '';
};

function applyLook() {
  const light = prefs.mode === 'light';
  const root = document.documentElement;
  root.dataset.mode = prefs.mode;
  // O webtoon é uma aparência: enquanto ligado, vale no lugar do estilo escolhido.
  root.dataset.style = prefs.look === 'webtoon' ? 'webtoon' : prefs.style;
  root.style.setProperty('--accent', COLORS[prefs.color][light ? 1 : 0]);
  root.dataset.aparencia = prefs.look;
  // Aparelho fraco começa com o fundo parado.
  const weak =
    (navigator.deviceMemory ?? 8) <= 2 ||
    (navigator.hardwareConcurrency ?? 8) <= 2;
  root.dataset.efeitos =
    prefs.effects === 'auto' ? (weak ? 'leve' : 'completo') : prefs.effects;
  paintThemeColor();
  paintTopGuide();
}

function applyName() {
  const name = prefs.doramaOnly ? 'Meus Doramas' : 'Séries e Filmes';
  document.title = name;
  $('h1').textContent = name;
}

function savePrefs() {
  const saved = save('prefs', prefs);
  applyLook();
  applyName();
  paintTheme();
  return saved;
}

// Fechou a tela do título: o tema dele não passa para o próximo diálogo.
$('#detail').addEventListener('close', (e) => {
  if (!e.target.open) aplicarTema(e.target, null);
});
// Voltou ao app depois de anoitecer ou mudar a estação.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) paintTheme();
});
setInterval(paintTheme, 60_000);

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
document.addEventListener(
  'click',
  (e) => {
    const button = e.target.closest('button');
    if (button)
      play(button.dataset.sound ?? (button.closest('nav') ? 'nav' : 'tap'));
  },
  true,
);

$('#motion').onchange = (e) => {
  prefs.motion = e.target.checked;
  savePrefs();
  setMotion(prefs.motion);
  startMotion();
};
$('#sound').onchange = (e) => {
  prefs.sound = e.target.checked;
  savePrefs();
  play('tap');
};
for (const input of document.querySelectorAll('input[name=content]')) {
  input.onchange = () => {
    prefs.doramaOnly = input.value === 'dorama';
    savePrefs();
  };
}
for (const input of document.querySelectorAll('input[name=style]')) {
  input.onchange = () => {
    prefs.style = input.value;
    savePrefs();
  };
}
for (const input of document.querySelectorAll('input[name=look]')) {
  input.onchange = () => {
    prefs.look = input.value;
    savePrefs();
  };
}
for (const input of document.querySelectorAll('input[name=effects]')) {
  input.onchange = () => {
    prefs.effects = input.value;
    savePrefs();
  };
}
for (const input of document.querySelectorAll('input[name=mode]')) {
  input.onchange = () => {
    prefs.mode = input.value;
    savePrefs();
    paintColors();
  };
}
function paintColors() {
  $('#colors').replaceChildren(
    ...Object.entries(COLORS).map(([name, shades]) => {
      const button = el('button', {
        type: 'button',
        title: name,
        className: name === prefs.color ? 'on' : '',
      });
      button.setAttribute('aria-label', name);
      button.setAttribute('aria-pressed', String(name === prefs.color));
      button.style.background = shades[prefs.mode === 'light' ? 1 : 0];
      button.onclick = () => {
        prefs.color = name;
        savePrefs();
        paintColors();
      };
      return button;
    }),
  );
}
$('#streamings').append(
  ...Object.entries(PLATFORMS).map(([value, name]) => {
    const box = el('input', { type: 'checkbox', value });
    box.onchange = () => {
      prefs.streamings = [
        ...document.querySelectorAll('#streamings input:checked'),
      ].map((i) => i.value);
      savePrefs();
    };
    return el('label', { className: 'check' }, box, name);
  }),
);
// Deixa a tela de Ajustes igual ao que está salvo.
function showPrefs() {
  $('#sound').checked = prefs.sound;
  $('#motion').checked = prefs.motion;
  setMotion(prefs.motion);
  for (const input of document.querySelectorAll('input[name=content]'))
    input.checked = (input.value === 'dorama') === prefs.doramaOnly;
  for (const input of document.querySelectorAll('input[name=style]'))
    input.checked = input.value === prefs.style;
  for (const input of document.querySelectorAll('input[name=mode]'))
    input.checked = input.value === prefs.mode;
  for (const input of document.querySelectorAll('input[name=look]'))
    input.checked = input.value === prefs.look;
  for (const input of document.querySelectorAll('input[name=effects]'))
    input.checked = input.value === prefs.effects;
  for (const box of document.querySelectorAll('#streamings input'))
    box.checked = prefs.streamings.includes(box.value);
  paintColors();
}
applyLook();
applyName();
showPrefs();

// catalog.json tem os doramas. As três são sempre carregadas, também em "só doramas":
// as listas salvas e a limpeza do que saiu precisam do catálogo inteiro.
const LISTS = ['catalog.json', 'series.json', 'filmes.json'];
const lists = {};

async function loadList(file) {
  // Cópia do aparelho primeiro; o que mudou chega depois, com syncData.
  const next = await readDataJson(file);
  // Arquivo fora do formato é ignorado.
  if (Array.isArray(next?.shows)) lists[file] = next;
}

// Sobe quando uma atualização troca os arquivos, para as listas serem relidas.
let revision = 0;

// Junta as listas que chegaram. Diz se algo mudou.
function assemble() {
  const used = LISTS.map((file) => lists[file]).filter(Boolean);
  const version = [
    revision,
    ...used.map((l) => `${l.updatedAt}:${l.shows.length}`),
  ].join('|');
  if (version === catalog.version) return false;
  catalog = {
    updatedAt: used[0]?.updatedAt ?? null,
    version,
    shows: used.flatMap((l) => l.shows),
  };
  forget();
  // Lista vazia é sinal de falha, não de que tudo saiu.
  known =
    used.length === LISTS.length && used.every((l) => l.shows.length)
      ? new Set(catalog.shows.map((s) => s.id))
      : null;
  addCredits(catalog.shows, credits);
  return true;
}

// Capas das listas: guardadas sem limite, em segundo plano.
function keep(posters) {
  if (window.caches) keepCovers(posters).catch(() => {});
}
const listPosters = () => {
  const current = new Map(allShows().map((s) => [s.id, s.poster]));
  return [watched, wishlist, diary.get()].flatMap((saved) =>
    Object.entries(saved).map(
      ([id, entry]) => current.get(id) ?? entry?.show?.poster,
    ),
  );
};

async function paintSpace() {
  const estimate = await navigator.storage?.estimate?.().catch(() => null);
  $('#space').textContent = estimate
    ? `Espaço usado pelo app: ${formatBytes(estimate.usage)}. O navegador permite até cerca de ${formatBytes(estimate.quota)}.`
    : '';
}

let coversStop = null;
$('#covers').onclick = async () => {
  if (!window.caches) {
    $('#covers-status').textContent = 'Este navegador não deixa guardar capas.';
    return;
  }
  const posters = allShows()
    .map((s) => s.poster)
    .filter(Boolean);
  // Estimativa: uma capa pequena tem cerca de 15 KB.
  if (
    !posters.length ||
    !confirm(
      `São até ${posters.length.toLocaleString('pt-BR')} capas, cerca de ${formatBytes(posters.length * 15000)}. Use o Wi-Fi e deixe o app aberto. Continuar?`,
    )
  )
    return;
  const status = $('#covers-status');
  coversStop = new AbortController();
  $('#covers').disabled = $('#covers-clear').disabled = true;
  $('#covers-stop').hidden = false;
  status.textContent = 'Preparando…';
  try {
    const { failed } = await keepCovers(posters, {
      signal: coversStop.signal,
      progress: (n, total) => {
        status.textContent = `Baixando capas: ${n.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}.`;
        if (n % 500 === 0) paintSpace();
      },
    });
    status.textContent = coversStop.signal.aborted
      ? 'Parado. O que já foi baixado fica guardado.'
      : failed
        ? `Terminou, mas ${failed} capas falharam. Toque de novo para tentar só essas.`
        : 'Todas as capas estão guardadas.';
  } catch (error) {
    status.textContent = `${error.name === 'QuotaExceededError' ? 'O aparelho ficou sem espaço.' : 'O download parou.'} O que já foi baixado fica guardado.`;
  }
  $('#covers').disabled = $('#covers-clear').disabled = false;
  $('#covers-stop').hidden = true;
  paintSpace();
};
$('#covers-stop').onclick = () => coversStop?.abort();
$('#covers-clear').onclick = async () => {
  if (
    !window.caches ||
    !confirm(
      'Apagar as capas baixadas? As das suas listas são baixadas de novo.',
    )
  )
    return;
  await Promise.all([KEPT, BROWSED].map((name) => caches.delete(name)));
  $('#covers-status').textContent = 'Capas apagadas.';
  keep(listPosters());
  paintSpace();
};

// O elenco dos doramas e dos títulos salvos alimenta o Para você: só é lido quando a aba é aberta.
async function addCast() {
  if (tab !== 'foryou') return;
  if (creditsFor !== catalog.version) {
    creditsFor = catalog.version;
    const saved = new Set(
      [watched, wishlist, diary.get()].flatMap(Object.keys),
    );
    credits = await loadCredits(
      catalog.shows
        .filter((s) => isDorama(s) || saved.has(s.id))
        .map((s) => s.id),
    );
    addCredits(catalog.shows, credits);
    // As cópias com correções precisam receber o elenco também.
    if (Object.keys(custom).length) forget();
  }
  render();
}

async function showLists(files) {
  await Promise.all(files.filter((file) => !lists[file]).map(loadList));
  if (!assemble()) return;
  if (catalog.version !== detailsFor) {
    details = null;
    detailsFor = catalog.version;
  }
  if ($('#by-description').checked) await loadDetails();
  changed();
}

// Baixa só o que mudou (na primeira vez, tudo) e apaga o que saiu.
async function update() {
  const status = $('#data-status');
  const result = await syncData({
    onProgress: (n, total) => {
      status.textContent = `Guardando os dados: ${n} de ${total}…`;
    },
  }).catch(() => null);
  if (!result)
    status.textContent =
      'Não foi possível procurar atualizações agora. O que já foi guardado continua funcionando.';
  else if (result.failed)
    status.textContent =
      'Parte dos dados não foi guardada. Confira o espaço e a internet; o app tenta de novo.';
  else status.textContent = 'Dados guardados para uso sem internet.';
  if (result?.updated) {
    revision++;
    await Promise.all(LISTS.map(loadList));
    await diary.loadData();
    await showLists(LISTS);
    await addCast();
  }
  paintSpace();
}

async function refresh() {
  const episodes = diary.loadData();
  // Os doramas chegam primeiro e já aparecem; as listas grandes vêm depois.
  await showLists(LISTS.slice(0, 1));
  await episodes;
  changed();
  await showLists(LISTS);
  if (starting) {
    starting = false;
    changed();
  }
  await addCast();
  keep(listPosters());
  await rememberAbout();
  await update();
  await clean();
}

let loading = null;
function loadCatalog() {
  loading ??= refresh().finally(() => {
    loading = null;
    if (starting) {
      starting = false;
      changed();
    }
  });
}

// Uma vez por catálogo novo: apaga as capas do que saiu das plataformas e não está nas suas listas.
async function clean() {
  if (!known || !window.caches || load('cleaned', '') === catalog.version)
    return;
  try {
    await pruneCovers([
      ...catalog.shows.map((s) => s.poster),
      ...listPosters(),
    ]);
    save('cleaned', catalog.version);
  } catch {
    /* tenta de novo na próxima abertura */
  }
}

changed();
// O catálogo não espera a instalação do modo offline, que pode demorar ou falhar.
navigator.serviceWorker?.register('sw.js').catch(() => {});
loadCatalog();
navigator.storage?.persist?.();
// App reaberto depois de dias em segundo plano: busca as novidades.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) loadCatalog();
});
