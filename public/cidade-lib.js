// Funções puras da cidade: em que bairro cada título mora e quanto cada bairro cresceu.
// Os ids dos gêneros são os mesmos de docs/temas.md (branch visual-generos).

// Na ordem de prioridade: o título mora só no primeiro bairro que servir (o mais específico).
const RULES = [
  {
    id: 'terror',
    genre: /terror|horror/,
    theme: /\b(horror|zombie|ghost|vampire|gore)\b/,
  },
  {
    id: 'historico',
    genre: /hist[oó]ri/,
    theme:
      /\b(joseon|dynasty|historical|costume drama|royal palace|period drama|jidaigeki)\b/,
  },
  {
    id: 'hospital',
    theme:
      /\b(doctor|medical|hospital|surgeon|nurse|medicine|plastic surgery)\b/,
  },
  {
    id: 'escola',
    theme: /\b(high school|school|university|college|student)\b/,
  },
  {
    id: 'ficcao',
    genre: /fic[cç][aã]o cient/,
    theme:
      /\b(science fiction|sci-fi|alien|artificial intelligence|dystopia|virtual reality|time loop|superhero|robot)\b/,
  },
  {
    id: 'fantasia',
    genre: /fantas/,
    theme: /\b(fantasy|supernatural|magic|xianxia|time travel|reincarnation)\b/,
  },
  {
    id: 'misterio',
    genre: /mist[eé]rio|crime/,
    theme:
      /\b(detective|police|murder|investigation|serial killer|lawyer|prosecutor|courtroom)\b/,
  },
  {
    id: 'acao',
    genre: /a[cç][aã]o|action|guerra|war/,
    theme: /\bmartial arts\b/,
  },
  { id: 'comedia', genre: /com[eé]dia|comedy/ },
  { id: 'romance', genre: /romance/, theme: /\b(romance|romcom|romantic)\b/ },
];

// Na ordem em que aparecem no mapa, do fundo para a frente (fileiras de 2, 1, 2, 1, 2, 1, 2).
export const DISTRICTS = [
  { id: 'terror', name: 'Castelo Assombrado' },
  { id: 'fantasia', name: 'Bosque da Fantasia' },
  { id: 'historico', name: 'Palácio Histórico' },
  { id: 'hospital', name: 'Hospital' },
  { id: 'misterio', name: 'Delegacia' },
  { id: 'centro', name: 'Centro' },
  { id: 'romance', name: 'Café do Romance' },
  { id: 'escola', name: 'Escola' },
  { id: 'comedia', name: 'Circo da Comédia' },
  { id: 'ficcao', name: 'Base Espacial' },
  { id: 'acao', name: 'Arena de Ação' },
];

export function districtOf(show) {
  const genres = (show?.genres ?? []).join('|').toLowerCase();
  const themes = (show?.themes ?? []).join('|').toLowerCase();
  return (
    RULES.find((r) => r.genre?.test(genres) || r.theme?.test(themes))?.id ??
    'centro'
  );
}

// Uma casa nova a cada 5 títulos, até caber no quarteirão.
export const HOUSES = 4;
export const houses = (count) => Math.min(HOUSES, Math.floor(count / 5));

// watched e diary: o que o app já salva. shows: catálogo atual, que tem os temas mais novos.
export function buildCity(shows, watched = {}, diary = {}) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  const districts = new Map(
    DISTRICTS.map((d) => [d.id, { ...d, seen: [], watching: [], lanterns: 0 }]),
  );
  const find = (id, saved) =>
    byId.get(id) ?? (saved?.title ? { ...saved, id } : null);

  for (const [id, entry] of Object.entries(watched)) {
    const show = find(id, entry?.show);
    if (!show) continue;
    const district = districts.get(districtOf(show));
    district.seen.push(show);
    if (entry.score >= 9) district.lanterns += 1;
  }
  // Série começada no Diário e ainda não marcada como assistida.
  for (const [id, entry] of Object.entries(diary)) {
    if (watched[id] || !Object.keys(entry?.episodes ?? {}).length) continue;
    const show = find(id, entry.show);
    if (show) districts.get(districtOf(show)).watching.push(show);
  }

  const list = [...districts.values()];
  for (const d of list) d.houses = houses(d.seen.length);
  return {
    districts: list,
    total: list.reduce((sum, d) => sum + d.seen.length, 0),
  };
}

export function nextStep(district) {
  const count = district.seen.length;
  if (!count)
    return district.watching.length
      ? 'Termine uma série para abrir este bairro.'
      : 'Marque um título como assistido para abrir este bairro.';
  if (district.houses >= HOUSES) return 'Bairro completo.';
  const left = 5 - (count % 5);
  return `Falta${left === 1 ? '' : 'm'} ${left} para a próxima casa.`;
}
