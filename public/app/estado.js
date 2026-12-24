// Listas da pessoa, ajustes e posição na tela.
import { cleanDismissed, parsePrefs } from '../lib.js';
import { load, PAGE } from './base.js';

export let watched = load('watched', {});
export let custom = load('custom', {});
export let wishlist = load('wishlist', {});
export let dismissed = cleanDismissed(load('dismissed', {}));
export let prefs = parsePrefs(load('prefs', {}));
export let tab = 'all';
// Até a primeira tentativa de leitura terminar, lista vazia não é falha.
export let starting = true;
export let limit = PAGE;

// Outros módulos só trocam dismissed por aqui.
export function trocarDismissed(valor) {
  dismissed = valor;
}

// Outros módulos só trocam limit por aqui.
export function trocarLimit(valor) {
  limit = valor;
}

// Outros módulos só trocam watched por aqui.
export function trocarWatched(valor) {
  watched = valor;
}

// Outros módulos só trocam custom por aqui.
export function trocarCustom(valor) {
  custom = valor;
}

// Outros módulos só trocam wishlist por aqui.
export function trocarWishlist(valor) {
  wishlist = valor;
}

// Outros módulos só trocam prefs por aqui.
export function trocarPrefs(valor) {
  prefs = valor;
}

// Outros módulos só trocam tab por aqui.
export function trocarTab(valor) {
  tab = valor;
}

// Outros módulos só trocam starting por aqui.
export function trocarStarting(valor) {
  starting = valor;
}
