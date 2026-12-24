// Recomendador pessoal: aprende com as notas do aparelho. Nada sai do celular.
import { byStreaming, genreLabel } from './lib.js';
import { countryName } from './details.js';

// Quanto cada tipo de semelhança pesa.
const WEIGHTS = {
  theme: 3,
  cast: 3,
  writer: 2,
  director: 2,
  genre: 2,
  country: 1,
  decade: 0.5,
};

// O TMDB só tem os temas em inglês. Tema sem tradução conta na conta, mas não aparece no motivo.
const THEMES = {
  romance: 'romance',
  'romantic comedy': 'comédia romântica',
  'love triangle': 'triângulo amoroso',
  'time travel': 'viagem no tempo',
  reincarnation: 'reencarnação',
  revenge: 'vingança',
  school: 'escola',
  'high school': 'colégio',
  university: 'faculdade',
  'coming of age': 'amadurecimento',
  'office romance': 'romance no trabalho',
  workplace: 'ambiente de trabalho',
  'contract marriage': 'casamento por contrato',
  'fake relationship': 'namoro de mentira',
  'enemies to lovers': 'de inimigos a amantes',
  'first love': 'primeiro amor',
  'friends to lovers': 'de amigos a amantes',
  'slow burn': 'romance lento',
  'age difference': 'diferença de idade',
  historical: 'época',
  'period drama': 'drama de época',
  'joseon dynasty': 'dinastia Joseon',
  royalty: 'realeza',
  wuxia: 'wuxia',
  xianxia: 'xianxia',
  'martial arts': 'artes marciais',
  'palace intrigue': 'intrigas de palácio',
  'based on webcomic or webtoon': 'baseado em webtoon',
  'based on novel or book': 'baseado em livro',
  'based on manga': 'baseado em mangá',
  remake: 'remake',
  fantasy: 'fantasia',
  supernatural: 'sobrenatural',
  ghost: 'fantasmas',
  vampire: 'vampiros',
  zombie: 'zumbis',
  superhero: 'super-heróis',
  'body swap': 'troca de corpos',
  amnesia: 'amnésia',
  doctor: 'médicos',
  hospital: 'hospital',
  lawyer: 'advogados',
  courtroom: 'tribunal',
  police: 'polícia',
  detective: 'detetives',
  'serial killer': 'assassino em série',
  murder: 'assassinato',
  investigation: 'investigação',
  gangster: 'máfia',
  survival: 'sobrevivência',
  chaebol: 'chaebol',
  idol: 'ídolos',
  music: 'música',
  cooking: 'culinária',
  food: 'comida',
  sports: 'esportes',
  family: 'família',
  friendship: 'amizade',
  healing: 'histórias que confortam',
  'slice of life': 'cotidiano',
  "boys' love (bl)": 'BL',
  lgbt: 'LGBT',
};

const list = (v) =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];

function features(show) {
  const decade = show.year ? Math.floor(show.year / 10) * 10 : null;
  return [
    ...list(show.themes).map((v) => ['theme', v]),
    ...list(show.cast).map((v) => ['cast', v]),
    ...list(show.writers).map((v) => ['writer', v]),
    ...list(show.directors).map((v) => ['director', v]),
    ...list(show.genres).map((v) => ['genre', v]),
    ...(show.country ? [['country', show.country]] : []),
    ...(decade ? [['decade', decade]] : []),
  ].map(([kind, value]) => ({ kind, value, key: `${kind}:${value}` }));
}

// Nota 6 é neutra: acima puxa para perto, abaixo afasta.
function signals(shows, watched, wishlist, diary = {}) {
  const byId = new Map(shows.map((s) => [s.id, s]));
  const of = (id, saved, weight, note) => ({
    id,
    show: byId.get(id) ?? { ...saved.show, id },
    weight,
    note,
  });
  // Entrada estragada no aparelho (null etc.) é ignorada em vez de derrubar a tela.
  const entries = (saved) =>
    Object.entries(saved).filter(([, v]) => v && typeof v === 'object');
  return [
    ...entries(watched).map(([id, w]) =>
      typeof w.score === 'number'
        ? of(
            id,
            w,
            w.score - 6,
            ` (sua nota ${String(w.score).replace('.', ',')})`,
          )
        : of(id, w, 0.5, ''),
    ),
    ...entries(wishlist)
      .filter(([id]) => !watched[id] && !diary[id])
      .map(([id, w]) => of(id, w, 1, ' (na sua lista)')),
    // Começou a acompanhar: já é um sinal de que gostou.
    ...entries(diary)
      .filter(([id]) => !watched[id])
      .map(([id, d]) => of(id, d, 1, ' (no seu diário)')),
  ];
}

// Troca os códigos de people.json pelos nomes em cada série do catálogo.
export function addCredits(shows, credits) {
  const names = (ids, max) =>
    (ids ?? [])
      .slice(0, max)
      .map((id) => credits?.people?.[id]?.name)
      .filter(Boolean);
  for (const show of shows) {
    const found = credits?.shows?.[show.id];
    if (found)
      Object.assign(show, {
        cast: names(found.cast, 8),
        writers: names(found.writers, 3),
        directors: names(found.directors, 3),
      });
  }
  return shows;
}

export function hasTaste(watched = {}, wishlist = {}, diary = {}) {
  return signals([], watched, wishlist, diary).some((s) => s.weight > 0);
}

function reason({ kind, value, source }) {
  // Título que já vem com aspas não ganha outras.
  const { title } = source.show;
  const like = `${/[“”"]/.test(title) ? title : `“${title}”`}${source.note}`;
  if (kind === 'cast') return `Com ${value}, de ${like}`;
  if (kind === 'writer') return `Roteiro de ${value}, como ${like}`;
  if (kind === 'director') return `Direção de ${value}, como ${like}`;
  if (kind === 'theme')
    return `Tema ${THEMES[value.toLowerCase()]}, como ${like}`;
  if (kind === 'genre') return `${genreLabel(value)}, como ${like}`;
  if (kind === 'country')
    return `Também de ${countryName(value)}, como ${like}`;
  return `Também dos anos ${value}, como ${like}`;
}

// Devolve [{ show, reasons }] da melhor para a pior. Só entra o que ainda não foi assistido nem começado.
export function recommend(
  shows,
  watched = {},
  wishlist = {},
  streamings = [],
  diary = {},
  dismissed = {},
) {
  const liked = new Map();
  for (const signal of signals(shows, watched, wishlist, diary)) {
    for (const { key } of features(signal.show)) {
      if (!liked.has(key)) liked.set(key, []);
      liked.get(key).push(signal);
    }
  }
  const frequency = new Map();
  for (const show of shows) {
    for (const { key } of features(show))
      frequency.set(key, (frequency.get(key) ?? 0) + 1);
  }
  // O raro diz mais sobre o gosto: quase tudo é "Drama", poucas têm o mesmo ator.
  const rarity = (key) =>
    Math.log((shows.length + 1) / ((frequency.get(key) ?? 0) + 1)) /
    Math.log(shows.length + 1);

  const found = [];
  for (const show of byStreaming(shows, streamings)) {
    if (watched[show.id] || diary[show.id]) continue;
    // "Não me interessa" só esconde: não muda a nota das outras.
    if (Object.hasOwn(dismissed, show.id)) continue;
    const parts = [];
    for (const feature of features(show)) {
      // A própria série (na lista "Quero ver") não conta a favor dela mesma.
      const from = (liked.get(feature.key) ?? []).filter(
        (s) => s.id !== show.id,
      );
      if (!from.length) continue;
      const affinity =
        from.reduce((sum, s) => sum + s.weight, 0) / (from.length + 1);
      const source = from.reduce((best, s) =>
        s.weight > best.weight ? s : best,
      );
      parts.push({
        ...feature,
        source,
        points: WEIGHTS[feature.kind] * rarity(feature.key) * affinity,
      });
    }
    parts.sort((a, b) => b.points - a.points);
    // No máximo três semelhanças de cada tipo, para uma ficha muito cheia não vencer só pelo tamanho.
    const used = {};
    const points = parts
      .filter((p) => {
        const slot = p.kind + (p.points > 0);
        used[slot] = (used[slot] ?? 0) + 1;
        return used[slot] <= 3;
      })
      .reduce((sum, p) => sum + p.points, 0);
    if (points <= 0) continue;
    const reasons = parts
      .filter(
        (p) =>
          p.points > 0 &&
          (p.kind !== 'theme' || Object.hasOwn(THEMES, p.value.toLowerCase())),
      )
      .slice(0, 2)
      .map(reason);
    found.push({ show, points, reasons });
  }
  const imdb = (s) => Number(s.imdb) || 0;
  found.sort(
    (a, b) =>
      b.points - a.points ||
      imdb(b.show) - imdb(a.show) ||
      (b.show.year || 0) - (a.show.year || 0),
  );
  return found.map(({ show, reasons }) => ({ show, reasons }));
}
