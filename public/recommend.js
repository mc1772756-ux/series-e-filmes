// Recomendador pessoal: aprende com as notas do aparelho. Nada sai do celular.
import { byStreaming, genreLabel } from './lib.js';
import { countryName } from './details.js';

// Quanto cada tipo de semelhança pesa.
const WEIGHTS = {
  theme: 3,
  cast: 3,
  writer: 2,
  director: 2,
  genre: 3,
  country: 1,
  decade: 0.5,
};
// Quantas semelhanças de cada tipo contam, para uma ficha cheia não vencer só pelo tamanho.
const LIMIT = {
  theme: 5,
  cast: 3,
  writer: 3,
  director: 3,
  genre: 3,
  country: 3,
  decade: 3,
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

// Filmes e séries usam nomes de gênero diferentes no TMDB; aqui viram um só.
const SAME_GENRE = {
  'Action & Adventure': ['Ação', 'Aventura'],
  'Sci-Fi & Fantasy': ['Ficção científica', 'Fantasia'],
  'War & Politics': ['Guerra'],
  Kids: ['Família'],
};
const genresOf = (show) => [
  ...new Set(list(show.genres).flatMap((g) => SAME_GENRE[g] ?? [g])),
];

// Quantas das primeiras sugestões são reorganizadas para variar o motivo.
const HEAD = 60;

// Quanto o ajuste geral conta. Cada um é 0 (não conta) a 1.
const TUNING = {
  type: 0.7,
  country: 0.5,
  animation: 0.6,
  popular: 0.5,
  coverage: 2,
  repeat: 0.85,
  close: 1,
};

// Liga aos títulos só as pessoas do que está salvo: leve mesmo com o catálogo inteiro.
export function addLikedCredits(shows, cast, people, savedIds) {
  const names = new Map();
  for (const id of savedIds) {
    const found = cast?.[id];
    if (!found) continue;
    for (const person of [
      ...(found.cast ?? []).slice(0, 8),
      ...(found.writers ?? []).slice(0, 3),
      ...(found.directors ?? []).slice(0, 3),
    ]) {
      if (people?.[person]?.name) names.set(person, people[person].name);
    }
  }
  const pick = (ids, max) => {
    const out = [];
    for (let i = 0; i < Math.min(ids?.length ?? 0, max); i++)
      if (names.has(ids[i])) out.push(names.get(ids[i]));
    return out;
  };
  for (const show of shows) {
    const found = cast?.[show.id];
    if (!found) continue;
    keep(show, 'cast', pick(found.cast, 8));
    keep(show, 'writers', pick(found.writers, 3));
    keep(show, 'directors', pick(found.directors, 3));
  }
  return shows;
}

// Lista igual à anterior fica a mesma, para a ficha pronta do título continuar valendo.
function keep(show, field, names) {
  const old = show[field];
  const same =
    old?.length === names.length && names.every((n, i) => old[i] === n);
  if (!same) show[field] = names;
}

const list = (v) =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];

// Cada semelhança é um objeto só, dividido por todos os títulos que a têm.
const interned = new Map();
function feature(kind, value) {
  const key = `${kind}:${value}`;
  let found = interned.get(key);
  if (!found) interned.set(key, (found = { kind, value, key }));
  return found;
}
// Montar a ficha de milhares de títulos é lento: faz uma vez, e de novo se ela mudar.
const sheets = new WeakMap();
const FIELDS = [
  'themes',
  'cast',
  'writers',
  'directors',
  'genres',
  'country',
  'year',
];
function features(show) {
  const known = sheets.get(show);
  if (known && FIELDS.every((f, i) => known.from[i] === show[f]))
    return known.list;
  const decade = show.year ? Math.floor(show.year / 10) * 10 : null;
  const found = [
    ...list(show.themes).map((v) => ['theme', v]),
    ...list(show.cast).map((v) => ['cast', v]),
    ...list(show.writers).map((v) => ['writer', v]),
    ...list(show.directors).map((v) => ['director', v]),
    ...genresOf(show).map((v) => ['genre', v]),
    ...(show.country ? [['country', show.country]] : []),
    ...(decade ? [['decade', decade]] : []),
  ].map(([kind, value]) => feature(kind, value));
  sheets.set(show, { from: FIELDS.map((f) => show[f]), list: found });
  return found;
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

// O que o gosto diz de cada semelhança, somado uma vez só e não a cada título.
function tally(all, shows) {
  const liked = new Map();
  for (const signal of all) {
    for (const { key } of features(signal.show)) {
      if (!liked.has(key)) liked.set(key, { from: [], frequency: 0 });
      liked.get(key).from.push(signal);
    }
  }
  for (const show of shows) {
    for (const { key } of features(show)) {
      const entry = liked.get(key);
      if (entry) entry.frequency++;
    }
  }
  const whole = Math.log(shows.length + 1);
  for (const entry of liked.values()) {
    Object.assign(entry, sum(entry.from));
    // O raro diz mais sobre o gosto: quase tudo é "Drama", poucas têm o mesmo ator.
    entry.rarity = Math.log((shows.length + 1) / (entry.frequency + 1)) / whole;
  }
  return liked;
}

function sum(from) {
  let total = 0;
  let positive = 0;
  for (const s of from) {
    total += s.weight;
    if (s.weight > 0) positive++;
  }
  return { total, positive, size: from.length };
}

// Quanto cada semelhança do título pesa, da que mais puxa para a que menos.
function compare(show, liked, own, count) {
  const parts = [];
  // A própria série (na lista "Quero ver") não conta a favor dela mesma.
  const self = own.has(show.id);
  for (const item of features(show)) {
    const entry = liked.get(item.key);
    if (!entry) continue;
    const from = self ? entry.from.filter((s) => s.id !== show.id) : entry.from;
    if (!from.length) continue;
    const { total, positive, size } = self ? sum(from) : entry;
    const affinity = total / (size + 1);
    // Muitos gostos em comum valem mais que um só.
    const coverage = 1 + TUNING.coverage * (positive / count);
    parts.push({
      kind: item.kind,
      value: item.value,
      from,
      points: WEIGHTS[item.kind] * entry.rarity * affinity * coverage,
    });
  }
  return parts.sort((a, b) => b.points - a.points);
}

// O motivo cita o título salvo mais parecido com este, não sempre o de maior nota.
function explain(parts) {
  const shared = new Map();
  for (const p of parts)
    for (const s of p.from)
      shared.set(s, (shared.get(s) ?? 0) + Math.abs(p.points));
  const closeness = (s) => s.weight * (1 + TUNING.close * shared.get(s));
  for (const p of parts) {
    let best = p.from[0];
    let most = closeness(best);
    for (const s of p.from) {
      const value = closeness(s);
      if (value > most) {
        best = s;
        most = value;
      }
    }
    p.source = best;
  }
  const told = parts.filter(
    (p) =>
      p.points > 0 &&
      (p.kind !== 'theme' || Object.hasOwn(THEMES, p.value.toLowerCase())),
  );
  const reasons = joinCast(told).slice(0, 2).map(reason);
  return { reasons, source: parts.find((p) => p.points > 0)?.source.id };
}

// Dois atores do mesmo título salvo viram um motivo só, e sobra lugar para outro.
function joinCast([first, second, ...rest]) {
  if (first?.kind !== 'cast' || second?.kind !== 'cast')
    return [first, second, ...rest].filter(Boolean);
  if (first.source !== second.source) return [first, second, ...rest];
  const value = `${first.value} e ${second.value}`;
  return [{ ...first, value }, ...rest];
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
  const all = signals(shows, watched, wishlist, diary);
  const liked = tally(all, shows);
  const own = new Set(all.map((s) => s.id));
  const fit = tasteFit(all);
  const found = [];
  for (const show of byStreaming(shows, streamings)) {
    if (watched[show.id] || diary[show.id]) continue;
    // "Não me interessa" só esconde: não muda a nota das outras.
    if (Object.hasOwn(dismissed, show.id)) continue;
    const used = {};
    let points = 0;
    for (const p of compare(show, liked, own, fit.count)) {
      const slot = p.points > 0 ? p.kind : `-${p.kind}`;
      used[slot] = (used[slot] ?? 0) + 1;
      if (used[slot] <= LIMIT[p.kind]) points += p.points;
    }
    if (points <= 0) continue;
    found.push({ show, points: points * fit.of(show) });
  }
  const imdb = (s) => Number(s.imdb) || 0;
  found.sort(
    (a, b) =>
      b.points - a.points ||
      imdb(b.show) - imdb(a.show) ||
      (b.show.year || 0) - (a.show.year || 0),
  );
  // Procurar o título parecido é a parte cara: só para quem a tela mostrar.
  const why = (show) => explain(compare(show, liked, own, fit.count));
  for (const item of found.slice(0, HEAD * 3))
    Object.assign(item, why(item.show));
  return spread(found).map((item) => {
    let { reasons } = item;
    return {
      show: item.show,
      get reasons() {
        return (reasons ??= why(item.show).reasons);
      },
    };
  });
}

// O jeito do que a pessoa gosta: filme ou série, de onde, desenho ou não.
function tasteFit(all) {
  const liked = all.filter((s) => s.weight > 0);
  const total = liked.reduce((sum, s) => sum + s.weight, 0) || 1;
  const share = (test) =>
    liked.reduce((sum, s) => sum + (test(s.show) ? s.weight : 0), 0) / total;
  const kind = (show) => (show.type === 'movie' ? 'movie' : 'tv');
  const animated = (show) => list(show.genres).includes('Animação');
  const movies = share((s) => kind(s) === 'movie');
  const cartoons = share(animated);
  const countries = new Map();
  for (const s of liked)
    countries.set(
      s.show.country,
      (countries.get(s.show.country) ?? 0) + s.weight / total,
    );
  const soften = (strength, value) => 1 - strength + strength * value;
  return {
    count: liked.length || 1,
    of(show) {
      const type = kind(show) === 'movie' ? movies : 1 - movies;
      const country = countries.get(show.country) ?? 0;
      const style = animated(show) ? cartoons : 1 - cartoons;
      const known = Math.min(
        1,
        Math.log1p(Number(show.popularity) || 0) / Math.log(21),
      );
      return (
        soften(TUNING.type, Math.sqrt(type)) *
        soften(TUNING.country, Math.sqrt(country)) *
        soften(TUNING.animation, Math.sqrt(style)) *
        soften(TUNING.popular, known)
      );
    },
  };
}

// Entre as primeiras, evita que um mesmo título salvo explique quase todas.
function spread(found, head = HEAD) {
  const pool = found.slice(0, head * 3);
  const used = new Map();
  const out = [];
  while (out.length < head && pool.length) {
    let best = 0;
    let bestPoints = -1;
    for (let i = 0; i < pool.length; i++) {
      const points =
        pool[i].points * TUNING.repeat ** (used.get(pool[i].source) ?? 0);
      if (points > bestPoints) {
        best = i;
        bestPoints = points;
      }
    }
    const [next] = pool.splice(best, 1);
    used.set(next.source, (used.get(next.source) ?? 0) + 1);
    out.push(next);
  }
  return [...out, ...pool, ...found.slice(head * 3)];
}
