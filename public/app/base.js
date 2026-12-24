// Utilidades: seletor, dados salvos no aparelho e criação de elementos.
import { cleanSaved, dropSeen, moveRepeated } from '../lib.js';

export const $ = (sel) => document.querySelector(sel);
export const PAGE = 60;
export const load = (key, fallback) => {
  let raw = null;
  try {
    raw = localStorage.getItem('doramas.' + key);
    const parsed = JSON.parse(raw) ?? fallback;
    let value = moveRepeated(key, parsed);
    if (key === 'wishlist') value = dropSeen(value, load('watched', {}));
    const clean = cleanSaved(key, value);
    if (JSON.stringify(clean) !== JSON.stringify(value)) keepDamaged(key, raw);
    if (JSON.stringify(value) !== JSON.stringify(parsed))
      keepOriginal(key, raw);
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
// Antes de juntar títulos repetidos: guarda o original uma vez só.
function keepOriginal(key, raw) {
  const name = 'doramas.' + key + '.antes-repetidos';
  try {
    if (raw && !localStorage.getItem(name)) localStorage.setItem(name, raw);
  } catch {
    /* sem espaço */
  }
}
export const save = (key, value) => {
  try {
    localStorage.setItem('doramas.' + key, JSON.stringify(value));
    return true;
  } catch {
    alert('Não foi possível salvar neste aparelho.');
    return false;
  }
};
// Cria elementos sem innerHTML, para nenhum texto externo virar código.
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(
    ...children.filter((c) => c !== null && c !== undefined && c !== false),
  );
  return node;
}
export function field(label, input) {
  return el('label', {}, label, input);
}
