// Notas da pessoa, do IMDb e do Rotten Tomatoes.

// Nota vazia vira null; aceita vírgula; fora de 0 a 10 é recusada (undefined).
export function parseScore(text) {
  const clean = String(text ?? '')
    .trim()
    .replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : undefined;
}

// Vale a nota mais recente: a buscada no aparelho ou a do catálogo.
export function bestRatings(show, mine) {
  const newer =
    Boolean(mine?.ratedAt) && mine.ratedAt >= (show.ratingsAt ?? '');
  const [first, second] =
    newer || !show.ratingsAt ? [mine, show] : [show, mine];
  return {
    imdb: first?.imdb || second?.imdb || null,
    rt: first?.rt || second?.rt || null,
  };
}

// O OMDb responde em inglês.
export function omdbError(error) {
  if (/api key/i.test(error))
    return 'O OMDb recusou a chave. Confira em Ajustes e veja se ela foi ativada pelo email.';
  if (/limit/i.test(error))
    return 'O limite diário do OMDb acabou. Tente de novo amanhã.';
  if (/not found|incorrect imdb/i.test(error))
    return 'O OMDb não tem esta série.';
  return 'O OMDb não respondeu: ' + error;
}

export function ratingsFromOmdb(data) {
  const imdb =
    data?.imdbRating && data.imdbRating !== 'N/A' ? data.imdbRating : null;
  const rt =
    data?.Ratings?.find((r) => r.Source === 'Rotten Tomatoes')?.Value ?? null;
  return { imdb, rt };
}
