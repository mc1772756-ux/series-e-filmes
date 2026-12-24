// Busca pela descrição da história, com ou sem a IA.
import { buildIndex, searchText, fuse } from '../busca.js';
import { loadSynopses, readDataJson } from '../dados.js';
import { loadAI, AIError, removeAI } from '../ia.js';
import { $, PAGE, save, load } from './base.js';
import { allShows } from './catalogo.js';
import { trocarLimit, tab } from './estado.js';
import { render } from './tela.js';

// Sinopses e índice só são carregados quando a busca por descrição é usada.
export let details = null;
export let detailsFor = null;
let index = null;
// Sobe quando o índice deixa de valer, para abandonar uma montagem pela metade.
let stale = 0;
let preparing = null;
let loading = null;
// Sobe quando as sinopses são descartadas, para ignorar um pedido antigo.
let edition = 0;
const SLICE = 250;
// Nomes das etiquetas de cada título; lidas junto com as sinopses.
let tagsOf = () => [];
let ai = null;
let meaning = { query: null, ranked: [] };
export const RESULTS = 30;
export function byDescription(shows, query) {
  index ??= buildIndex(allShows(), details ?? {}, tagsOf);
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
export function loadDetails() {
  if (details) return Promise.resolve();
  // Um pedido de cada vez: dois juntos jogariam fora o índice já montado.
  const mine = edition;
  loading ??= Promise.all([
    loadSynopses(allShows().map((s) => s.id)),
    loadTagNames(),
  ])
    .then(([found, tags]) => {
      if (mine !== edition) return;
      tagsOf = tags;
      // Sem internet e sem cópia: busca só por título e gênero, e tenta de novo depois.
      if (Object.keys(found).length) {
        details = found;
        trocarIndex(null);
      }
    })
    .finally(() => {
      if (mine === edition) loading = null;
    });
  return loading;
}
// Sem os arquivos de etiquetas a busca segue só com sinopses e temas.
async function loadTagNames() {
  const [rows, catalog, series, filmes] = await Promise.all(
    ['nomes', 'catalog', 'series', 'filmes'].map((name) =>
      readDataJson(`etiquetas/${name}.json`),
    ),
  );
  const names = new Map((rows ?? []).map(([letter, , name]) => [letter, name]));
  return ({ id }) => {
    const [, movie, number] = /^tmdb-(m?)(\d+)$/.exec(id) ?? [];
    const letters = movie
      ? filmes?.[number]
      : (catalog?.[number] ?? series?.[number]);
    return [...(letters ?? '')].map((l) => names.get(l)).filter(Boolean);
  };
}
// Monta o índice em fatias, com pausas, para a tela continuar respondendo.
async function buildInSlices() {
  const mine = stale;
  const shows = allShows();
  const docs = [];
  const frequency = new Map();
  let length = 0;
  for (let i = 0; i < shows.length; i += SLICE) {
    const part = buildIndex(shows.slice(i, i + SLICE), details ?? {}, tagsOf);
    for (const doc of part.docs) {
      docs.push(doc);
      length += doc.length;
    }
    for (const [term, n] of part.frequency)
      frequency.set(term, (frequency.get(term) ?? 0) + n);
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (mine !== stale) return;
  }
  index = { docs, frequency, average: length / (docs.length || 1) };
}
async function prepareIndex() {
  // Se o catálogo mudar no meio, começa de novo.
  while (!index) {
    preparing ??= buildInSlices().finally(() => {
      preparing = null;
    });
    await preparing;
  }
}
// Quem já usou a busca por descrição a encontra pronta: monta com o app parado.
async function warmUp() {
  if (!allShows().length) return;
  await loadDetails();
  await prepareIndex();
}
let typing = null;
export function describe() {
  clearTimeout(typing);
  trocarLimit(PAGE);
  typing = setTimeout(async () => {
    // A primeira busca leva alguns segundos no celular: avisa antes de travar a tela montando o índice.
    if (!index && $('#query').value.trim() && tab !== 'foryou') {
      $('#count').textContent = 'Preparando a busca…';
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await loadDetails();
    // Ligada a busca, o índice vai sendo montado enquanto a frase é digitada.
    if ($('#by-description').checked && tab !== 'foryou') {
      const ready = prepareIndex();
      if ($('#query').value.trim()) await ready;
    }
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

// Outros módulos só trocam index por aqui.
export function trocarIndex(valor) {
  index = valor;
  stale++;
}

// Outros módulos só trocam details por aqui.
export function trocarDetails(valor) {
  details = valor;
  edition++;
  loading = null;
}

// Outros módulos só trocam detailsFor por aqui.
export function trocarDetailsFor(valor) {
  detailsFor = valor;
}

export function ligarBuscaDescricao() {
  if (load('descricao', false)) setTimeout(warmUp, 5000);
  $('#by-description').onchange = () => {
    describe();
    save('descricao', $('#by-description').checked);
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
}
