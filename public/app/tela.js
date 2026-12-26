// Desenha a aba atual.
import { manterFoco } from '../acessibilidade.js';
import { isMovie, filterShows, byMode, sortShows } from '../lib.js';
import { hasTaste } from '../recommend.js';
import { addCast } from './elenco.js';
import { paintGuide, tabLine } from '../webtoon.js';
import { paintDismissed } from './ajustes.js';
import { paintTheme } from './aparencia.js';
import { paintNotices } from './avisos.js';
import { $ } from './base.js';
import { byDescription, RESULTS } from './busca-descricao.js';
import { paintSpace } from './capas.js';
import { card } from './cartao.js';
import {
  catalog,
  suggestions,
  allShows,
  visible,
  savedShows,
  catalogList,
} from './catalogo.js';
import { prefs, watched, wishlist, tab, limit, starting } from './estado.js';
import { paintChosen, tagFilter } from './etiquetas.js';
import { fillFilters } from './filtros.js';
import { renderPhrase } from './frase.js';
import { paintGuideButton } from './guia.js';
import { diary, shelf, medalsScreen, pair } from './partes.js';

// Abas do rodapé que têm mais de uma seção.
export const GROUPS = {
  inicio: ['all', 'foryou'],
  minha: ['wishlist', 'watched'],
};

function paintTabs() {
  const group = Object.keys(GROUPS).find((g) => GROUPS[g].includes(tab));
  for (const button of document.querySelectorAll('nav button')) {
    const on = group
      ? button.dataset.group === group
      : button.dataset.tab === tab;
    button.classList.toggle('on', on);
    if (on) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  for (const button of $('#sections').children) {
    const its = button.dataset.tab;
    button.hidden = !GROUPS[group]?.includes(its) && !(group === 'minha' && !its);
    if (its) button.setAttribute('aria-pressed', String(its === tab));
  }
}
// Quantos filtros estão ligados, para não ficarem escondidos sem aviso.
function paintFilterCount() {
  const on =
    ['type', 'platform', 'genre', 'country', 'year'].filter(
      (id) => $('#' + id).value,
    ).length +
    (tab !== 'foryou' && $('#by-description').checked ? 1 : 0);
  $('#filters-open').textContent = on ? `Filtros (${on})` : 'Filtros';
}
function paintSpaceMenu() {
  $('#retro').hidden = !Object.keys(watched).length;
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
export function paintTopGuide() {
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
export function render() {
  // Antes de o catálogo chegar, faltariam dados para a conta.
  if (!starting) medalsScreen.later();
  paintBadge();
  paintTheme();
  paintTopGuide();
  paintNotices();
  pair.refresh();
  paintTabs();
  paintGuideButton();
  $('#list-view').hidden = tab === 'settings' || tab === 'diary';
  $('#settings-view').hidden = tab !== 'settings';
  $('#diary-view').hidden = tab !== 'diary';
  if (tab === 'diary') {
    manterFoco($('#diary-view'), () =>
      $('#diary-view').replaceChildren(...diary.view()),
    );
    return;
  }
  if (tab === 'settings') {
    paintSpaceMenu();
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
  paintFilterCount();
  const filters = Object.fromEntries(
    ['query', 'type', 'platform', 'genre', 'country', 'year'].map((k) => [
      k,
      $('#' + k).value,
    ]),
  );
  filters.tagged = tagFilter();
  paintChosen();
  const forYou = tab === 'foryou';
  $('#pick-open').hidden =
    tab === 'watched' ||
    Boolean(filters.query.trim()) ||
    !(catalog.shows.length || Object.keys(wishlist).length);
  $('#order').hidden = forYou;
  if (forYou) addCast();
  // O motivo só é calculado para os cartões que aparecem.
  const why = new Map(forYou ? suggestions().map((r) => [r.show.id, r]) : []);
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
  let found = forYou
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
  const preparing = found === null;
  found ??= [];
  // As sugestões saem na ordem do recomendador, não na do catálogo.
  if (forYou) {
    const rank = new Map([...why.keys()].map((id, i) => [id, i]));
    found.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    // Quase tudo se parece um pouco; só as melhores são sugestão de verdade.
    found.splice(30);
  }
  manterFoco($('#list'), () =>
    $('#list').replaceChildren(
      ...found.slice(0, limit).map((s) => card(s, why.get(s.id)?.reasons)),
    ),
  );
  const noun = forYou ? ['sugestão', 'sugestões'] : nouns(filters.type);
  $('#count').textContent =
    `${found.length.toLocaleString('pt-BR')} ${noun[found.length === 1 ? 0 : 1]}`;
  // A busca por descrição mostra só as mais parecidas; sem avisar, pareceria que não há outras.
  if (describing && filters.query.trim() && found.length === RESULTS)
    $('#count').textContent = `Os ${RESULTS} títulos mais parecidos`;
  if (preparing) $('#count').textContent = 'Preparando a busca…';
  const rated = Object.values(watched).filter(
    (w) => typeof w?.score === 'number',
  ).length;
  if (forYou && found.length && rated < 5)
    $('#count').textContent += ' · dê mais notas para acertar mais';
  $('#more').hidden = found.length <= limit;
  $('#empty').hidden = preparing || found.length > 0;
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
              : 'O catálogo ainda não foi baixado. Conecte à internet e abra o app de novo, ou adicione um título na aba Você.';
  shelf.render(
    tab === 'watched' || tab === 'wishlist' ? tab : null,
    found.map((s) => s.id),
  );
}
export function changed() {
  fillFilters();
  render();
}
