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
  paintGuideButton();
  const filters = Object.fromEntries(
    ['query', 'type', 'platform', 'genre', 'country', 'year'].map((k) => [
      k,
      $('#' + k).value,
    ]),
  );
  filters.tagged = tagFilter();
  paintChosen();
  const forYou = tab === 'foryou';
  $('#marathon').hidden = Boolean(filters.query.trim());
  $('#pick-open').hidden =
    !(tab === 'all' || forYou) ||
    Boolean(filters.query.trim()) ||
    !catalog.shows.length;
  $('#roulette-open').hidden =
    tab !== 'wishlist' || !Object.keys(wishlist).length;
  $('#order').hidden = forYou;
  if (forYou) addCast();
  $('#add').hidden = forYou;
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
  $('#city-open').hidden = tab !== 'watched';
  $('#retro').hidden = tab !== 'watched' || !Object.keys(watched).length;
  $('#medals-open').hidden = tab !== 'watched';
  $('#themes-open').hidden = forYou;
  $('#cards-open').hidden = !forYou || !allShows().length;
  $('#pair-open').hidden = tab !== 'foryou' && tab !== 'wishlist';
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
              : 'O catálogo ainda não foi baixado. Conecte à internet e abra o app de novo, ou adicione um título.';
  shelf.render(
    tab === 'watched' || tab === 'wishlist' ? tab : null,
    found.map((s) => s.id),
  );
}
export function changed() {
  fillFilters();
  render();
}
