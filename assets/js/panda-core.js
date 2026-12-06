/**
 * panda-core.js - pure logic and data for the Red Panda Lovers site.
 * No DOM access. UMD: module.exports in Node, window.PandaCore in browsers.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.PandaCore = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STORAGE_KEYS = Object.freeze({ likes: 'rp-likes', theme: 'rp-theme' });

  /** Quiz questions. `answer` is the index of the correct option. */
  var QUIZ_QUESTIONS = [
    {
      question: 'What is the scientific name of the red panda?',
      options: ['Ailurus fulgens', 'Ailuropoda melanoleuca', 'Procyon lotor', 'Ursus arctos'],
      answer: 0,
      explanation: 'Ailurus fulgens means "shining cat-like animal". Ailuropoda melanoleuca is the giant panda.'
    },
    {
      question: 'What do red pandas mainly eat?',
      options: ['Fish', 'Bamboo', 'Insects', 'Honey'],
      answer: 1,
      explanation: 'Bamboo leaves and shoots make up the bulk of their diet.'
    },
    {
      question: 'Which family do red pandas belong to?',
      options: ['Bears (Ursidae)', 'Raccoons (Procyonidae)', 'Red panda family (Ailuridae)', 'Cats (Felidae)'],
      answer: 2,
      explanation: 'Red pandas are the only living member of their own family, Ailuridae. They are not bears.'
    },
    {
      question: 'What is the IUCN conservation status of the red panda?',
      options: ['Least Concern', 'Vulnerable', 'Extinct in the Wild', 'Endangered'],
      answer: 3,
      explanation: 'The species is listed as Endangered because its population keeps shrinking.'
    },
    {
      question: 'What is the red panda\'s "false thumb"?',
      options: [
        'An enlarged wrist bone used to grip bamboo',
        'A claw on the tail',
        'A sixth toe on the hind foot',
        'A fold of skin on the nose'
      ],
      answer: 0,
      explanation: 'The radial sesamoid bone of the wrist works like an extra thumb.'
    },
    {
      question: 'When is International Red Panda Day celebrated?',
      options: ['First Sunday of January', 'Third Saturday of September', 'Last day of June', 'Fourth of July'],
      answer: 1,
      explanation: 'It is held every year on the third Saturday of September.'
    }
  ];

  /** Short facts for the random-fact toast. */
  var FACTS = [
    'Red pandas were described scientifically in 1825, about 40 years before the giant panda.',
    'A red panda\'s bushy ringed tail can be almost as long as its body and keeps it warm like a scarf.',
    'Red pandas spend most of their lives in trees and can climb down headfirst by rotating their ankles.',
    'Bamboo is hard to digest, so red pandas eat for up to 13 hours a day.',
    'The red panda\'s "false thumb" is an extended wrist bone that helps it hold bamboo.',
    'Red pandas are crepuscular: most active at dawn and dusk.',
    'Red pandas live in the temperate forests of the Himalayas and south-western China, at 2,200 to 4,800 metres.',
    'Cubs are born in summer, usually one to four at a time, and stay in a tree-hole or rock den at first.',
    'Red pandas leave a scent from glands on their feet to mark their territory.',
    'Red pandas are the only living species of the family Ailuridae.'
  ];

  /** Items whose tags include `tag`; 'all' returns a shallow copy of everything. */
  function filterByTag(items, tag) {
    if (!Array.isArray(items)) return [];
    if (tag === 'all') return items.slice();
    return items.filter(function (it) {
      return it && Array.isArray(it.tags) && it.tags.indexOf(tag) !== -1;
    });
  }

  /** Wrap index into [0, length). Returns -1 when length <= 0. */
  function wrapIndex(index, length) {
    if (!(length > 0)) return -1;
    return ((index % length) + length) % length;
  }

  /** New object holding only the keys of `obj` whose value is exactly true. */
  function copyTrueFlags(obj) {
    var out = {};
    Object.keys(obj).forEach(function (k) {
      if (obj[k] === true) out[k] = true;
    });
    return out;
  }

  /** `rng` when it is a function, otherwise Math.random. */
  function resolveRng(rng) {
    return typeof rng === 'function' ? rng : Math.random;
  }

  /** Return a new likes object with `id` toggled. Never mutates input. */
  function toggleLike(likes, id) {
    var next = copyTrueFlags(likes && typeof likes === 'object' ? likes : {});
    if (Object.prototype.hasOwnProperty.call(next, id)) {
      delete next[id];
    } else {
      next[id] = true;
    }
    return next;
  }

  /** Number of keys whose value is exactly true. */
  function countLikes(likes) {
    if (!likes || typeof likes !== 'object') return 0;
    return Object.keys(likes).filter(function (k) { return likes[k] === true; }).length;
  }

  /** Safely parse stored likes; anything unexpected becomes {}. */
  function parseLikes(raw) {
    if (typeof raw !== 'string') return {};
    var data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return {};
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    return copyTrueFlags(data);
  }

  function serializeLikes(likes) {
    return JSON.stringify(likes);
  }

  /** Score quiz answers. Missing/null answers count as wrong. */
  function scoreQuiz(questions, answers) {
    var total = Array.isArray(questions) ? questions.length : 0;
    var given = Array.isArray(answers) ? answers : [];
    var correct = 0;
    for (var i = 0; i < total; i++) {
      if (given[i] !== null && given[i] !== undefined && given[i] === questions[i].answer) correct++;
    }
    var percent = total === 0 ? 0 : Math.round((correct / total) * 100);
    return { correct: correct, total: total, percent: percent };
  }

  function quizVerdict(percent) {
    if (percent >= 80) return 'Red Panda Expert';
    if (percent >= 50) return 'Bamboo Enthusiast';
    return 'Curious Cub';
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  /** Daily bamboo estimate: 20-30 % of body weight, in kg. */
  function bambooRange(weightKg) {
    var w = Number(weightKg);
    if (!isFinite(w) || w <= 0) return { min: 0, max: 0 };
    return { min: round1(w * 0.2), max: round1(w * 0.3) };
  }

  function isValidEmail(value) {
    if (typeof value !== 'string') return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  function resolveTheme(stored, prefersDark) {
    if (stored === 'light' || stored === 'dark') return stored;
    return prefersDark ? 'dark' : 'light';
  }

  function clamp01(t) {
    t = Number(t);
    if (!isFinite(t)) return 0;
    return Math.min(1, Math.max(0, t));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp01(t), 3);
  }

  function interpolate(from, to, t) {
    return Math.round(from + (to - from) * easeOutCubic(t));
  }

  /** Random index in [0, length), different from `previous` when length > 1. */
  function pickRandomIndex(length, previous, rng) {
    var random = resolveRng(rng);
    if (!(length > 0)) return -1;
    if (length === 1) return 0;
    var idx = Math.min(length - 1, Math.floor(random() * length));
    if (idx === previous) idx = (idx + 1) % length;
    return idx;
  }

  /** Fisher-Yates shuffle on a copy; `rng` defaults to Math.random. */
  function shuffle(arr, rng) {
    if (!Array.isArray(arr)) return [];
    var random = resolveRng(rng);
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** Copy a question with its options shuffled and `answer` remapped. */
  function shuffleQuestion(q, rng) {
    var indices = q.options.map(function (_, i) { return i; });
    var order = shuffle(indices, rng);
    return {
      question: q.question,
      explanation: q.explanation,
      options: order.map(function (i) { return q.options[i]; }),
      answer: order.indexOf(q.answer)
    };
  }

  /** Shuffled copy of the questions, each with shuffled options. */
  function buildQuiz(questions, rng) {
    if (!Array.isArray(questions)) return [];
    return shuffle(questions, rng).map(function (q) { return shuffleQuestion(q, rng); });
  }

  /** The theme a toggle should switch to. */
  function nextTheme(current) {
    return current === 'dark' ? 'light' : 'dark';
  }

  /** Coerce to a finite number (else `fallback`) and clamp to [min, max]. */
  function clampNumber(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) n = fallback;
    return Math.min(max, Math.max(min, n));
  }

  /** "min-max kg" text for a bamboo range. */
  function formatBambooRange(range) {
    return range.min + '\u2013' + range.max + ' kg';
  }

  /** Split on whitespace, dropping empty parts. */
  function parseTags(str) {
    if (typeof str !== 'string') return [];
    return str.split(/\s+/).filter(Boolean);
  }

  /** Rounded percentage clamped to 0..100; 0 when total is not positive. */
  function progressPercent(done, total) {
    if (!(total > 0)) return 0;
    return Math.min(100, Math.max(0, Math.round(done / total * 100)));
  }

  /** Sentence describing a scoreQuiz() result. */
  function formatScore(result) {
    return 'You got ' + result.correct + ' of ' + result.total + ' right (' + result.percent + '%).';
  }

  return {
    filterByTag: filterByTag,
    wrapIndex: wrapIndex,
    toggleLike: toggleLike,
    countLikes: countLikes,
    parseLikes: parseLikes,
    serializeLikes: serializeLikes,
    scoreQuiz: scoreQuiz,
    quizVerdict: quizVerdict,
    bambooRange: bambooRange,
    isValidEmail: isValidEmail,
    resolveTheme: resolveTheme,
    easeOutCubic: easeOutCubic,
    interpolate: interpolate,
    pickRandomIndex: pickRandomIndex,
    QUIZ_QUESTIONS: QUIZ_QUESTIONS,
    FACTS: FACTS,
    shuffle: shuffle,
    shuffleQuestion: shuffleQuestion,
    buildQuiz: buildQuiz,
    nextTheme: nextTheme,
    clampNumber: clampNumber,
    formatBambooRange: formatBambooRange,
    parseTags: parseTags,
    progressPercent: progressPercent,
    formatScore: formatScore,
    STORAGE_KEYS: STORAGE_KEYS
  };
});
