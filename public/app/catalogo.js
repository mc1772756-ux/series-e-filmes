// Catálogo em memória: junção das listas, filtros e sugestões.
import { readDataJson } from '../dados.js';
import { mergeCatalog, byMode, byStreaming, sortShows } from '../lib.js';
import { recommend } from '../recommend.js';
import { trocarIndex } from './busca-descricao.js';
import { castReady, castSlow } from './elenco.js';
import { custom, prefs, tab, wishlist, watched, dismissed } from './estado.js';
import { trocarFilled } from './filtros.js';
import { diary } from './partes.js';

// version muda quando qualquer uma das listas muda; updatedAt é a data mostrada na tela.
export let catalog = { updatedAt: null, version: '', shows: [] };
export let creditsFor = null; // catálogo e salvos para os quais o elenco vale
// O catálogo é grande: junta, filtra e ordena uma vez, não a cada letra digitada.
let merged = null;
let listed = { key: null, list: [] };
export const allShows = () => (merged ??= mergeCatalog(catalog.shows, custom));
// Chamar sempre que o catálogo ou as correções mudarem.
export function forget() {
  merged = null;
  listed = { key: null, list: [] };
  trocarFilled(null);
  trocarIndex(null);
}
// O que o Catálogo e o Para você mostram: os streamings marcados e o modo escolhido em Ajustes.
export const visible = () =>
  byMode(byStreaming(allShows(), prefs.streamings), prefs.doramaOnly);
// Só dá para dizer que um título saiu quando as três listas chegaram.
export let known = null;
export const gone = (show) =>
  Boolean(known) && !show.id.startsWith('manual-') && !known.has(show.id);
export function catalogList(order) {
  const key = [order, prefs.doramaOnly, ...prefs.streamings].join('|');
  if (key !== listed.key) listed = { key, list: sortShows(visible(), order) };
  return listed.list;
}
// "Quero ver" e "Assistidos" mostram tudo o que foi salvo, em qualquer modo.
export const savedShows = () =>
  savedList(tab === 'wishlist' ? wishlist : watched);
export function savedList(saved) {
  const byId = new Map(allShows().map((s) => [s.id, s]));
  // Uma série salva continua na lista mesmo se sair do catálogo.
  return Object.entries(saved).map(
    ([id, w]) => byId.get(id) ?? { ...w.show, id },
  );
}
// Refaz a conta só quando algo que muda o resultado mudou, não a cada letra digitada na busca.
let suggested = { key: null, base: null, hidden: [], list: [] };
export function suggestions() {
  const mine = [watched, wishlist, diary.get(), prefs.streamings];
  // O que muda a lista toda; o resto é o que foi salvo.
  const base = JSON.stringify([
    catalog.version,
    prefs.doramaOnly,
    prefs.streamings,
    custom,
  ]);
  const key = JSON.stringify([base, creditsFor, ...mine]);
  const hidden = Object.keys(dismissed);
  // "Não me interessa" não muda a nota dos outros: tira da lista pronta, sem
  // reorganizar as primeiras.
  // Voltar a sugerir um título pede a conta de novo.
  const back = suggested.hidden.some((id) => !Object.hasOwn(dismissed, id));
  // Salvou ou tirou um título: até o elenco dele chegar, fica a lista anterior.
  // Assim a conta, que é a parte cara, é feita uma vez só.
  const hold = base === suggested.base && !castReady() && !castSlow();
  if (hold && key !== suggested.key && suggested.list.length) {
    return suggested.list.filter(
      ({ show }) =>
        !watched[show.id] &&
        !diary.get()[show.id] &&
        !Object.hasOwn(dismissed, show.id),
    );
  }
  if (key !== suggested.key || back) {
    const list = recommend(
      allShows(),
      ...mine.slice(0, 2),
      mine[3],
      mine[2],
      dismissed,
    );
    suggested = { key, base, hidden, list };
  } else if (hidden.length !== suggested.hidden.length) {
    const list = suggested.list.filter(
      (r) => !Object.hasOwn(dismissed, r.show.id),
    );
    suggested = { key, base, hidden, list };
  }
  return suggested.list;
}
// catalog.json tem os doramas. As três são sempre carregadas, também em "só doramas":
// as listas salvas e a limpeza do que saiu precisam do catálogo inteiro.
export const LISTS = ['catalog.json', 'series.json', 'filmes.json'];
export const lists = {};
export async function loadList(file) {
  // Cópia do aparelho primeiro; o que mudou chega depois, com syncData.
  const next = await readDataJson(file);
  // Arquivo fora do formato é ignorado.
  if (Array.isArray(next?.shows)) lists[file] = next;
}
// Sobe quando uma atualização troca os arquivos, para as listas serem relidas.
export let revision = 0;
// Junta as listas que chegaram. Diz se algo mudou.
export function assemble() {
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
  return true;
}

// Outros módulos só trocam creditsFor por aqui.
export function trocarCreditsFor(valor) {
  creditsFor = valor;
}

// Outros módulos só trocam revision por aqui.
export function trocarRevision(valor) {
  revision = valor;
}
