// Nomes de países e datas de episódios, usados pelas telas e pelos testes.
import { COUNTRIES } from './lib.js';
import { readDataJson } from './dados.js';

const regions =
  typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['pt-BR'], { type: 'region' })
    : null;

// Perguntar o nome ao navegador é lento para repetir milhares de vezes.
const names = new Map();

// Nome em português de qualquer país. Código estragado fica como veio; sem país, undefined.
export function countryName(code) {
  if (!code) return undefined;
  if (Object.hasOwn(COUNTRIES, code)) return COUNTRIES[code];
  // Só códigos de duas letras têm nome; o resto é arquivo estragado.
  if (!/^[A-Z]{2}$/.test(code)) return undefined;
  if (!names.has(code)) names.set(code, regions?.of(code) ?? code);
  return names.get(code);
}

// Datas dos doramas e das outras séries, cada grupo num arquivo.
export async function loadEpisodes(read = readDataJson) {
  const files = await Promise.all(
    ['episodes.json', 'episodes-series.json'].map((f) => read(f)),
  );
  return Object.assign({}, ...files.map((f) => f?.shows));
}
