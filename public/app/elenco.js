// Elenco para o "Para você": as pessoas do que está salvo, procuradas no catálogo inteiro.
import { loadCast, loadCredits } from '../dados.js';
import { addLikedCredits } from '../recommend.js';
import { catalog, creditsFor, trocarCreditsFor, forget } from './catalogo.js';
import { watched, wishlist, tab, custom } from './estado.js';
import { diary } from './partes.js';
import { render } from './tela.js';

const savedIds = () =>
  [...new Set([watched, wishlist, diary.get()].flatMap(Object.keys))].sort();
const castKey = (ids) => `${catalog.version}#${ids.join(',')}`;

// Diz se o elenco já vale para o que está salvo agora.
export const castReady = () => creditsFor === castKey(savedIds());

// Os arquivos de elenco do catálogo inteiro são lidos uma vez por catálogo.
let cast = { version: null, shows: null };
async function allCast() {
  const { version, shows } = catalog;
  if (cast.version !== version) {
    cast = { version, shows: await loadCast(shows.map((s) => s.id)) };
  }
  return cast.shows;
}

let loading = false;
// Só roda com a aba aberta. No fim redesenha, e o desenho chama de novo se algo mudou.
export async function addCast() {
  if (loading || tab !== 'foryou' || !catalog.version || castReady()) return;
  loading = true;
  const ids = savedIds();
  const key = castKey(ids);
  try {
    if (ids.length) {
      const [shows, saved] = await Promise.all([allCast(), loadCredits(ids)]);
      addLikedCredits(catalog.shows, shows, saved.people, ids);
      // As cópias com correções precisam receber o elenco também.
      if (Object.keys(custom).length) forget();
    }
  } catch {
    /* sem elenco as sugestões continuam; tenta de novo quando algo mudar */
  } finally {
    loading = false;
  }
  trocarCreditsFor(key);
  render();
}
