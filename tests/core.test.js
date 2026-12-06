'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../assets/js/panda-core.js');

test('filterByTag', () => {
  const items = [{ tags: ['a'] }, { tags: ['a', 'b'] }, { tags: ['c'] }];
  const all = C.filterByTag(items, 'all');
  assert.deepEqual(all, items);
  assert.notEqual(all, items);
  assert.equal(C.filterByTag(items, 'a').length, 2);
  assert.equal(C.filterByTag(items, 'b').length, 1);
  assert.deepEqual(C.filterByTag(items, 'zzz'), []);
});

test('wrapIndex', () => {
  assert.equal(C.wrapIndex(0, 3), 0);
  assert.equal(C.wrapIndex(3, 3), 0);
  assert.equal(C.wrapIndex(-1, 3), 2);
  assert.equal(C.wrapIndex(-4, 3), 2);
  assert.equal(C.wrapIndex(5, 0), -1);
  assert.equal(C.wrapIndex(5, -2), -1);
});

test('toggleLike / countLikes', () => {
  const orig = { '01': true };
  const a = C.toggleLike(orig, '02');
  assert.deepEqual(a, { '01': true, '02': true });
  assert.deepEqual(orig, { '01': true });
  const b = C.toggleLike(a, '01');
  assert.deepEqual(b, { '02': true });
  assert.deepEqual(a, { '01': true, '02': true });
  assert.equal(C.countLikes(a), 2);
  assert.equal(C.countLikes({ a: true, b: false, c: 1 }), 1);
  assert.equal(C.countLikes({}), 0);
});

test('parseLikes / serializeLikes', () => {
  assert.deepEqual(C.parseLikes(null), {});
  assert.deepEqual(C.parseLikes('{bad'), {});
  assert.deepEqual(C.parseLikes('[1,2]'), {});
  assert.deepEqual(C.parseLikes('5'), {});
  assert.deepEqual(C.parseLikes('"x"'), {});
  assert.deepEqual(C.parseLikes('null'), {});
  assert.deepEqual(C.parseLikes('{"01":true,"02":false,"03":"true","04":1}'), { '01': true });
  const l = { '01': true, '05': true };
  assert.deepEqual(C.parseLikes(C.serializeLikes(l)), l);
  assert.equal(C.serializeLikes(l), JSON.stringify(l));
});

test('scoreQuiz', () => {
  const q = [{ answer: 0 }, { answer: 1 }, { answer: 2 }];
  assert.deepEqual(C.scoreQuiz(q, [0, 1, 2]), { correct: 3, total: 3, percent: 100 });
  assert.deepEqual(C.scoreQuiz(q, [0, null, 0]), { correct: 1, total: 3, percent: 33 });
  assert.deepEqual(C.scoreQuiz(q, [0]), { correct: 1, total: 3, percent: 33 });
  assert.deepEqual(C.scoreQuiz(q, [0, 1]), { correct: 2, total: 3, percent: 67 });
  assert.deepEqual(C.scoreQuiz([], []), { correct: 0, total: 0, percent: 0 });
});

test('quizVerdict', () => {
  assert.equal(C.quizVerdict(100), 'Red Panda Expert');
  assert.equal(C.quizVerdict(80), 'Red Panda Expert');
  assert.equal(C.quizVerdict(79), 'Bamboo Enthusiast');
  assert.equal(C.quizVerdict(50), 'Bamboo Enthusiast');
  assert.equal(C.quizVerdict(49), 'Curious Cub');
  assert.equal(C.quizVerdict(0), 'Curious Cub');
});

test('bambooRange', () => {
  assert.deepEqual(C.bambooRange(60), { min: 12, max: 18 });
  assert.deepEqual(C.bambooRange(5), { min: 1, max: 1.5 });
  assert.deepEqual(C.bambooRange(7), { min: 1.4, max: 2.1 });
  for (const bad of [NaN, Infinity, -Infinity, 0, -5]) {
    assert.deepEqual(C.bambooRange(bad), { min: 0, max: 0 });
  }
});

test('isValidEmail', () => {
  assert.equal(C.isValidEmail('a@b.co'), true);
  assert.equal(C.isValidEmail('  a@b.co  '), true);
  for (const bad of ['', 'a', 'a@b', 'a@@b.c', 'a b@c.d', '@b.c', 'a@.', null, undefined, 5, {}]) {
    assert.equal(C.isValidEmail(bad), false, String(bad));
  }
});

test('resolveTheme', () => {
  assert.equal(C.resolveTheme('light', true), 'light');
  assert.equal(C.resolveTheme('dark', false), 'dark');
  assert.equal(C.resolveTheme(null, true), 'dark');
  assert.equal(C.resolveTheme(null, false), 'light');
  assert.equal(C.resolveTheme('purple', true), 'dark');
  assert.equal(C.resolveTheme('', false), 'light');
});

test('easeOutCubic / interpolate', () => {
  assert.equal(C.easeOutCubic(0), 0);
  assert.equal(C.easeOutCubic(1), 1);
  assert.ok(Math.abs(C.easeOutCubic(0.5) - 0.875) < 1e-9);
  assert.equal(C.easeOutCubic(-3), 0);
  assert.equal(C.easeOutCubic(9), 1);
  assert.equal(C.interpolate(0, 100, 0), 0);
  assert.equal(C.interpolate(0, 100, 1), 100);
  assert.equal(C.interpolate(0, 100, 0.5), 88);
  assert.equal(C.interpolate(10, 20, 5), 20);
});

test('pickRandomIndex', () => {
  assert.equal(C.pickRandomIndex(0, 0), -1);
  assert.equal(C.pickRandomIndex(1, 0), 0);
  for (let prev = 0; prev < 4; prev++) {
    for (let i = 0; i < 200; i++) {
      const r = C.pickRandomIndex(4, prev);
      assert.ok(Number.isInteger(r) && r >= 0 && r < 4 && r !== prev);
    }
  }
  for (const v of [0, 0.25, 0.5, 0.75, 0.999999]) {
    const r = C.pickRandomIndex(4, 2, () => v);
    assert.ok(Number.isInteger(r) && r >= 0 && r < 4 && r !== 2);
  }
});

test('data', () => {
  assert.ok(C.QUIZ_QUESTIONS.length >= 5);
  for (const q of C.QUIZ_QUESTIONS) {
    assert.ok(q.question);
    assert.equal(q.options.length, 4);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3);
    assert.ok(q.explanation);
  }
  assert.ok(C.FACTS.length >= 8);
  C.FACTS.forEach((f) => assert.ok(typeof f === 'string' && f.trim()));
  assert.deepEqual(C.STORAGE_KEYS, { likes: 'rp-likes', theme: 'rp-theme' });
});

// ---- extracted helpers ----
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('shuffle: permutation, no mutation, deterministic, non-array', () => {
  const input = [1, 2, 3, 4, 5, 6];
  const copy = input.slice();
  for (let s = 1; s < 20; s++) {
    const out = C.shuffle(input, seeded(s));
    assert.deepEqual(out.slice().sort(), copy);
    assert.deepEqual(input, copy);
    assert.notEqual(out, input);
  }
  assert.deepEqual(C.shuffle(input, () => 0), C.shuffle(input, () => 0));
  assert.deepEqual(C.shuffle(input, () => 0), [2, 3, 4, 5, 6, 1]);
  assert.deepEqual(C.shuffle(null), []);
  assert.deepEqual(C.shuffle('abc'), []);
  assert.deepEqual(C.shuffle([]), []);
  assert.equal(C.shuffle([1, 2, 3]).length, 3);
});

test('shuffleQuestion keeps correct answer and does not mutate', () => {
  const q = { question: 'Q', explanation: 'E', options: ['a', 'b', 'c', 'd'], answer: 2 };
  const snap = JSON.stringify(q);
  for (let s = 1; s < 30; s++) {
    const r = C.shuffleQuestion(q, seeded(s));
    assert.equal(r.options[r.answer], 'c');
    assert.deepEqual(r.options.slice().sort(), ['a', 'b', 'c', 'd']);
    assert.equal(r.question, 'Q');
    assert.equal(r.explanation, 'E');
    assert.notEqual(r, q);
  }
  assert.equal(JSON.stringify(q), snap);
});

test('buildQuiz', () => {
  const snap = JSON.stringify(C.QUIZ_QUESTIONS);
  for (let s = 1; s < 10; s++) {
    const quiz = C.buildQuiz(C.QUIZ_QUESTIONS, seeded(s));
    assert.equal(quiz.length, C.QUIZ_QUESTIONS.length);
    quiz.forEach((q) => {
      const orig = C.QUIZ_QUESTIONS.find((o) => o.question === q.question);
      assert.ok(orig);
      assert.equal(q.options[q.answer], orig.options[orig.answer]);
    });
  }
  assert.equal(JSON.stringify(C.QUIZ_QUESTIONS), snap);
  assert.deepEqual(C.buildQuiz(C.QUIZ_QUESTIONS, () => 0), C.buildQuiz(C.QUIZ_QUESTIONS, () => 0));
  assert.deepEqual(C.buildQuiz(undefined), []);
});

test('nextTheme', () => {
  assert.equal(C.nextTheme('dark'), 'light');
  assert.equal(C.nextTheme('light'), 'dark');
  assert.equal(C.nextTheme(undefined), 'dark');
});

test('clampNumber', () => {
  assert.equal(C.clampNumber('60', 1, 150, 1), 60);
  assert.equal(C.clampNumber('abc', 1, 150, 1), 1);
  assert.equal(C.clampNumber('', 1, 150, 1), 1);
  assert.equal(C.clampNumber(999, 1, 150, 1), 150);
  assert.equal(C.clampNumber(-5, 1, 150, 1), 1);
  assert.equal(C.clampNumber(NaN, 1, 150, 7), 7);
  assert.equal(C.clampNumber(Infinity, 1, 150, 7), 7);
});

test('formatBambooRange', () => {
  assert.equal(C.formatBambooRange({ min: 12, max: 18 }), '12\u201318 kg');
});

test('parseTags', () => {
  assert.deepEqual(C.parseTags(' a  b '), ['a', 'b']);
  assert.deepEqual(C.parseTags(''), []);
  assert.deepEqual(C.parseTags(null), []);
  assert.deepEqual(C.parseTags('x\ty\nz'), ['x', 'y', 'z']);
});

test('progressPercent', () => {
  assert.equal(C.progressPercent(3, 6), 50);
  assert.equal(C.progressPercent(1, 3), 33);
  assert.equal(C.progressPercent(6, 6), 100);
  assert.equal(C.progressPercent(1, 0), 0);
  assert.equal(C.progressPercent(9, 6), 100);
  assert.equal(C.progressPercent(-1, 6), 0);
});

test('formatScore', () => {
  assert.equal(C.formatScore({ correct: 4, total: 6, percent: 67 }), 'You got 4 of 6 right (67%).');
});
