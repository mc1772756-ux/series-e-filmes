// Busca notas do IMDb e do Rotten Tomatoes no OMDb (conteúdo CC BY-NC 4.0).
import { ratingsFromOmdb } from '../public/lib.js';

// A chave gratuita permite 1.000 consultas por dia; sobra uma folga para o app.
export const DAILY_BUDGET = 950;
// Enquanto há título nunca consultado, só esta parte do dia vai para notas antigas.
export const REFRESH_SHARE = 100;
const REFRESH_DAYS = 30;
// Quem não tem nota raramente ganha uma: espera mais, a não ser que seja lançamento.
const EMPTY_DAYS = 120;
const DORAMA_COUNTRIES = ['KR', 'JP', 'CN', 'TW', 'TH'];

const day = (date) => date.toISOString().slice(0, 10);
const daysBefore = (date, days) => day(new Date(date - days * 86400000));
const isDorama = (s) => s.dorama ?? DORAMA_COUNTRIES.includes(s.country);
const byPopularity = (a, b) =>
  (b.popularity || 0) - (a.popularity || 0) || (b.year || 0) - (a.year || 0);

function isStale(s, now) {
  const recent = (s.year || 0) >= now.getUTCFullYear() - 1;
  const days = s.imdb || s.rt || recent ? REFRESH_DAYS : EMPTY_DAYS;
  return s.ratingsAt < daysBefore(now, days);
}

// Ordem do dia: doramas nunca consultados, depois o resto por popularidade,
// e uma parte para renovar as notas mais antigas.
export function pickShows(shows, now = new Date(), budget = DAILY_BUDGET) {
  const seen = new Set();
  const unique = shows.filter(
    (s) => s.imdbId && !seen.has(s.imdbId) && seen.add(s.imdbId),
  );
  const fresh = unique
    .filter((s) => !s.ratingsAt)
    .sort((a, b) => isDorama(b) - isDorama(a) || byPopularity(a, b));
  const stale = unique
    .filter((s) => s.ratingsAt && isStale(s, now))
    .sort(
      (a, b) => a.ratingsAt.localeCompare(b.ratingsAt) || byPopularity(a, b),
    );
  const reserved = Math.min(
    stale.length,
    REFRESH_SHARE,
    Math.floor(budget / 2),
  );
  const first = fresh.slice(0, budget - reserved);
  return [...first, ...stale.slice(0, budget - first.length)];
}

// A memória guarda o que já foi consultado, mesmo que o título saia do catálogo e volte.
// Formato: { tt123: [imdb, rt, data] }. Vale sempre a consulta mais recente.
export function syncMemory(shows, memory) {
  for (const s of shows) {
    if (!s.imdbId || !s.ratingsAt) continue;
    const known = memory[s.imdbId];
    if (!known || known[2] < s.ratingsAt)
      memory[s.imdbId] = [s.imdb ?? null, s.rt ?? null, s.ratingsAt];
  }
  let changed = 0;
  for (const s of shows) {
    const known = memory[s.imdbId];
    if (!known || (s.ratingsAt && s.ratingsAt >= known[2])) continue;
    [s.imdb, s.rt, s.ratingsAt] = known;
    changed++;
  }
  return changed;
}

export async function addRatings(
  shows,
  key,
  fetchImpl = fetch,
  now = new Date(),
) {
  const today = day(now);
  const sameId = Map.groupBy(
    shows.filter((s) => s.imdbId),
    (s) => s.imdbId,
  );
  let done = 0;
  let failures = 0;
  let answered = false;
  let limited = false;
  // Títulos em que o OMDb respondeu com erro. Só contam como consultados depois que
  // outra resposta mostra que o serviço está funcionando.
  const broken = [];
  const mark = (show, fields) => {
    for (const item of sameId.get(show.imdbId))
      Object.assign(item, fields, { ratingsAt: today });
    done++;
  };
  for (const show of pickShows(shows, now)) {
    const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(show.imdbId)}`;
    let data = null;
    try {
      data = await (
        await fetchImpl(url, { signal: AbortSignal.timeout(15000) })
      ).json();
    } catch {
      /* falha de rede ou resposta ilegível: tenta de novo outro dia */
    }
    const error = data?.Response === 'False' ? String(data.Error) : '';
    limited = /limit/i.test(error);
    if (limited) break;
    // A mensagem não inclui o endereço, para a chave nunca aparecer no log.
    if (/api key/i.test(error)) {
      // No meio da carga, guarda o que já veio; amanhã a primeira consulta acusa o erro.
      if (done) break;
      throw new Error(
        'O OMDb recusou a chave. Confira se ela foi ativada pelo email.',
      );
    }
    const unknown = /not found|incorrect imdb/i.test(error);
    if (error && !unknown) {
      // Não apaga a nota antiga, e o título não volta ao topo da fila todo dia.
      broken.push(show);
      if (!answered && broken.length >= 50) break;
    } else if (data?.Response !== 'True' && !unknown) {
      if (++failures >= 10) break;
      continue;
    } else {
      answered = true;
      mark(show, unknown ? { imdb: null, rt: null } : ratingsFromOmdb(data));
    }
    failures = 0;
    if (answered) for (const item of broken.splice(0)) mark(item, {});
  }
  if (!done && !limited && (failures >= 10 || broken.length >= 10))
    throw new Error('O OMDb não respondeu a nenhuma consulta.');
  return done;
}
