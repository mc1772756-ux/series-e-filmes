// Dados que só parte dos títulos tem em arquivo próprio (ver docs/formato-catalogo.md).
import { COUNTRIES } from './lib.js';

const regions = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['pt-BR'], { type: 'region' }) : null;

// Nome em português de qualquer país. Código estragado fica como veio; sem país, undefined.
export function countryName(code) {
  if (!code) return undefined;
  if (Object.hasOwn(COUNTRIES, code)) return COUNTRIES[code];
  // Só códigos de duas letras têm nome; o resto é arquivo estragado.
  if (!/^[A-Z]{2}$/.test(code)) return undefined;
  return regions?.of(code) ?? code;
}

async function json(path) {
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // sem internet e sem cópia salva
  }
}

// Datas dos doramas e das outras séries, cada grupo num arquivo.
export async function loadEpisodes(get = json) {
  const files = await Promise.all(['data/episodes.json', 'data/episodes-series.json'].map((f) => get(f)));
  return Object.assign({}, ...files.map((f) => f?.shows));
}

// Sinopses para a busca por descrição: as dos doramas (base) e as dos demais títulos.
export async function loadSynopses(titles, base = {}, get = json) {
  const missing = titles.filter((t) => t?.tmdbId && !base[t.id]);
  const shards = [...new Set(missing.map((t) => t.tmdbId % 128))];
  const files = await Promise.all(shards.map((k) => get(`data/detalhes/${k}.json`)));
  const found = Object.assign({}, ...files.map((f) => f?.shows));
  return { ...base, ...Object.fromEntries(missing.filter((t) => found[t.id]).map((t) => [t.id, { o: found[t.id].o }])) };
}

// Elenco: os doramas estão em people.json (base); os demais, divididos em 128 arquivos.
// Devolve uma cópia de base acrescida dos títulos pedidos, sem alterar a original.
export async function loadCredits(titles, base = null, get = json) {
  const missing = titles.filter((t) => t?.tmdbId && !base?.shows?.[t.id]);
  const shards = [...new Set(missing.map((t) => t.tmdbId % 128))];
  const files = await Promise.all(shards.map((k) => get(`data/detalhes/${k}.json`)));
  const merged = { people: { ...base?.people }, shows: { ...base?.shows } };
  files.forEach((file) => {
    Object.assign(merged.people, file?.people);
    for (const t of missing) if (file?.shows?.[t.id]) merged.shows[t.id] = file.shows[t.id];
  });
  return merged;
}
