import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pipocaSVG, reaction, tabLine } from '../public/webtoon.js';
import { parsePrefs } from '../public/lib.js';

test('a Pipoca reage conforme a nota', () => {
  const mood = (s) => reaction(s).mood;
  assert.deepEqual([10, 9, 8.9, 7, 6.9, 5, 4.9, 0].map(mood), [
    'love',
    'love',
    'happy',
    'happy',
    'think',
    'think',
    'sad',
    'sad',
  ]);
  assert.equal(mood(null), 'happy');
  assert.equal(mood(undefined), 'happy');
});

test('cada aba tem uma fala', () => {
  for (const tab of [
    'all',
    'foryou',
    'wishlist',
    'watched',
    'diary',
    'settings',
  ])
    assert.ok(tabLine(tab));
  assert.match(tabLine('diary', { news: 1 }), /1 série!/);
  assert.match(tabLine('diary', { news: 3 }), /3 séries/);
});

test('desenho usa a cor escolhida e cada humor é diferente', () => {
  const drawings = ['happy', 'love', 'think', 'sad'].map(pipocaSVG);
  assert.equal(new Set(drawings).size, 4);
  for (const svg of drawings) assert.match(svg, /var\(--accent\)/);
});

test('a aparência webtoon fica salva', () => {
  assert.equal(parsePrefs({ look: 'webtoon' }).look, 'webtoon');
});
