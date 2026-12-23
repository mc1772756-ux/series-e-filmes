// Busca notas do IMDb e do Rotten Tomatoes no OMDb (conteúdo CC BY-NC 4.0).
import { ratingsFromOmdb } from '../public/lib.js';

// A chave gratuita permite 1.000 consultas por dia; sobra uma folga para o app.
export const DAILY_BUDGET = 950;
const REFRESH_DAYS = 30;

// Primeiro quem nunca foi consultado (mais recentes antes), depois as notas mais antigas.
export function pickShows(shows, now = new Date(), budget = DAILY_BUDGET) {
  const limit = new Date(now - REFRESH_DAYS * 86400000).toISOString().slice(0, 10);
  return shows
    .filter((s) => s.imdbId && (!s.ratingsAt || s.ratingsAt < limit))
    .sort((a, b) => (a.ratingsAt ?? '').localeCompare(b.ratingsAt ?? '') || (b.year || 0) - (a.year || 0))
    .slice(0, budget);
}

export async function addRatings(shows, key, fetchImpl = fetch, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  let done = 0;
  let failures = 0;
  for (const show of pickShows(shows, now)) {
    const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(show.imdbId)}`;
    let data = null;
    try {
      data = await (await fetchImpl(url)).json();
    } catch { /* falha de rede ou resposta ilegível: tenta de novo outro dia */ }
    const error = data?.Response === 'False' ? String(data.Error) : '';
    if (/limit/i.test(error)) break;
    // A mensagem não inclui o endereço, para a chave nunca aparecer no log.
    if (/api key/i.test(error)) throw new Error(`O OMDb recusou a chave: ${error} Confira se ela foi ativada pelo email.`);
    const unknown = /not found|incorrect imdb/i.test(error);
    if (data?.Response !== 'True' && !unknown) {
      if (++failures >= 10) {
        if (!done) throw new Error('O OMDb não respondeu a nenhuma consulta.');
        break;
      }
      continue;
    }
    failures = 0;
    const { imdb, rt } = unknown ? { imdb: null, rt: null } : ratingsFromOmdb(data);
    Object.assign(show, { imdb, rt, ratingsAt: today });
    done++;
  }
  return done;
}
