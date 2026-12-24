import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHRASES,
  LANGUAGES,
  themeFor,
  currentSeries,
  dailyPhrase,
  pickVoice,
} from '../public/phrases.js';

test('toda frase tem tradução, escrita e leitura nos quatro idiomas', () => {
  for (const row of Object.values(PHRASES).flat()) {
    assert.equal(row.length, 10, row[0]);
    assert.ok(
      row.every((v) => v.trim()),
      row[0],
    );
    for (const [i, script] of [
      [1, /\p{Script=Hangul}/u],
      [3, /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u],
      [5, /\p{Script=Han}/u],
      [6, /\p{Script=Han}/u],
      [8, /\p{Script=Thai}/u],
    ]) {
      assert.match(row[i], script, row[0]);
    }
  }
});

test('o gênero mais específico define o tema', () => {
  assert.equal(themeFor(['Drama', 'Comédia', 'Crime']), 'misterio');
  assert.equal(themeFor(['Drama', 'Comédia']), 'comedia');
  assert.equal(themeFor(['Drama']), 'drama');
  assert.equal(themeFor(undefined), 'drama');
});

test('usa a série em andamento e, sem ela, a última assistida', () => {
  const show = (title, country = 'KR') => ({ show: { title, country } });
  const seen = (title, updatedAt) => ({
    ...show(title),
    updatedAt,
    episodes: { '1x1': {} },
  });
  assert.equal(currentSeries({}, {}), null);
  assert.equal(currentSeries({}, { a: show('A'), b: show('B') }).title, 'B');
  assert.equal(
    currentSeries({}, { a: { ...show('A'), at: '2026-12-01' }, b: show('B') })
      .title,
    'A',
  );
  assert.equal(
    currentSeries({}, { a: show('A') }, [
      { id: 'a', title: 'Corrigida', country: 'KR' },
    ]).title,
    'Corrigida',
  );
  const diary = { c: seen('C', '2026-12-02'), d: seen('D', '2026-12-01') };
  assert.equal(currentSeries(diary, { a: show('A') }).title, 'C');
  // Série já marcada como assistida não está mais em andamento.
  assert.equal(currentSeries(diary, { c: show('C') }).title, 'D');
  // Título em idioma sem frases não muda a frase.
  const mixed = {
    a: { ...show('A'), at: '2026-12-01' },
    e: { ...show('E', 'US'), at: '2026-12-05' },
  };
  assert.equal(currentSeries({}, mixed).title, 'A');
  assert.equal(currentSeries({}, { e: show('E', 'US') }), null);
});

test('uma frase por dia, no idioma da série, sem repetir no ciclo', () => {
  const series = { country: 'JP', genres: ['Comédia'] };
  const day = (n, h = 12) => dailyPhrase(series, new Date(2027, 0, n, h));
  assert.equal(day(1, 0).text, day(1, 23).text);
  const cycle = PHRASES.comedia.length + PHRASES.geral.length;
  assert.equal(
    new Set(Array.from({ length: cycle }, (_, i) => day(i + 1).text)).size,
    cycle,
  );
  assert.equal(day(1).code, 'ja-JP');
  for (const [country, { code }] of Object.entries(LANGUAGES))
    assert.equal(dailyPhrase({ country }).code, code);
  assert.equal(dailyPhrase(null).code, 'ko-KR');
});

test('escolhe a voz certa e reconhece quando não há', () => {
  const v = (lang, localService = true) => ({ lang, localService });
  assert.equal(pickVoice([], 'ko-KR'), undefined);
  assert.equal(pickVoice([v('pt-BR')], 'ko-KR'), null);
  assert.equal(pickVoice([v('ko_KR')], 'ko-KR').lang, 'ko_KR');
  assert.equal(pickVoice([v('zh-HK')], 'zh-CN'), null);
  assert.equal(pickVoice([v('zh-CN'), v('zh-TW')], 'zh-TW').lang, 'zh-TW');
  assert.equal(
    pickVoice([v('ja-JP', false), v('ja-JP')], 'ja-JP').localService,
    true,
  );
});
