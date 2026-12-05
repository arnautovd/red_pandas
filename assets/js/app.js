/**
 * app.js - wires the DOM to PandaCore and the Bootstrap JS API.
 * Dynamic text is always set with textContent (never innerHTML).
 */
(function () {
  'use strict';

  var Core = window.PandaCore;
  var bs = window.bootstrap;
  if (!Core || !bs) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- storage helpers (may throw in private mode / blocked storage) ---------- */
  function readStore(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeStore(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  /* ---------- theme ---------- */
  var themeBtn = $('#themeToggle');
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    if (!themeBtn) return;
    var dark = theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    var icon = $('i', themeBtn);
    if (icon) icon.className = 'bi ' + (dark ? 'bi-sun-fill' : 'bi-moon-stars-fill');
  }
  var prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  applyTheme(Core.resolveTheme(readStore(Core.STORAGE_KEYS.theme), prefersDark));
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      writeStore(Core.STORAGE_KEYS.theme, next);
    });
  }

  /* ---------- tooltips & popovers ---------- */
  $$('[data-bs-toggle="tooltip"]').forEach(function (el) { new bs.Tooltip(el); });
  $$('[data-bs-toggle="popover"]').forEach(function (el) { new bs.Popover(el); });

  /* ---------- animated counters ---------- */
  function runCounter(el) {
    var target = parseInt(el.getAttribute('data-target'), 10);
    if (!isFinite(target)) return;
    if (reduceMotion) { el.textContent = String(target); return; }
    var duration = 1600;
    var start = null;
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / duration);
      el.textContent = String(Core.interpolate(0, target, t));
      if (t < 1) window.requestAnimationFrame(step);
    }
    el.textContent = '0';
    window.requestAnimationFrame(step);
  }
  var counters = $$('.stat-counter');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var counterObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          runCounter(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { counterObserver.observe(el); });
  } else {
    counters.forEach(runCounter);
  }

  /* ---------- gallery: filter, likes, lightbox ---------- */
  var grid = $('#galleryGrid');
  var items = $$('.gallery-item', grid);
  var likes = Core.parseLikes(readStore(Core.STORAGE_KEYS.likes));

  function renderLikes() {
    items.forEach(function (item) {
      var btn = $('.like-btn', item);
      if (!btn) return;
      var on = likes[item.getAttribute('data-id')] === true;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites');
      var icon = $('i', btn);
      if (icon) icon.className = 'bi ' + (on ? 'bi-heart-fill' : 'bi-heart');
    });
    var total = $('#likeTotal');
    if (total) total.textContent = String(Core.countLikes(likes));
  }
  renderLikes();

  $$('.like-btn', grid).forEach(function (btn) {
    btn.addEventListener('click', function () {
      likes = Core.toggleLike(likes, btn.getAttribute('data-id'));
      writeStore(Core.STORAGE_KEYS.likes, Core.serializeLikes(likes));
      renderLikes();
    });
  });

  function itemData(item) {
    return { el: item, tags: (item.getAttribute('data-tags') || '').split(/\s+/).filter(Boolean) };
  }

  var filterBox = $('#galleryFilters');
  if (filterBox) {
    $$('[data-filter]', filterBox).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tag = btn.getAttribute('data-filter');
        var shown = Core.filterByTag(items.map(itemData), tag).map(function (d) { return d.el; });
        items.forEach(function (item) { item.classList.toggle('d-none', shown.indexOf(item) === -1); });
        $$('[data-filter]', filterBox).forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });
  }

  var modalEl = $('#lightboxModal');
  var lightbox = modalEl ? new bs.Modal(modalEl) : null;
  var lbImg = $('#lightboxImage');
  var lbCaption = $('#lightboxCaption');
  var current = -1; // index within the visible list

  function visibleItems() {
    return items.filter(function (it) { return !it.classList.contains('d-none'); });
  }
  function showAt(index) {
    var list = visibleItems();
    var i = Core.wrapIndex(index, list.length);
    if (i < 0) return;
    current = i;
    var item = list[i];
    var img = $('img', item);
    lbImg.src = img.getAttribute('data-full');
    lbImg.alt = img.alt;
    lbCaption.textContent = img.alt + ' - ' + (item.getAttribute('data-credit') || '');
  }
  function onKey(e) {
    if (e.key === 'ArrowLeft') { showAt(current - 1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { showAt(current + 1); e.preventDefault(); }
  }
  if (lightbox) {
    $$('.gallery-open', grid).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = btn.closest('.gallery-item');
        showAt(visibleItems().indexOf(item));
        lightbox.show();
      });
    });
    $('#lightboxPrev').addEventListener('click', function () { showAt(current - 1); });
    $('#lightboxNext').addEventListener('click', function () { showAt(current + 1); });
    modalEl.addEventListener('shown.bs.modal', function () { document.addEventListener('keydown', onKey); });
    modalEl.addEventListener('hidden.bs.modal', function () { document.removeEventListener('keydown', onKey); });
  }

  /* ---------- random fact toast ---------- */
  var factBtn = $('#randomFactBtn');
  var factToastEl = $('#factToast');
  var lastFact = -1;
  if (factBtn && factToastEl) {
    var factToast = bs.Toast.getOrCreateInstance(factToastEl, { delay: 7000 });
    factBtn.addEventListener('click', function () {
      lastFact = Core.pickRandomIndex(Core.FACTS.length, lastFact);
      if (lastFact < 0) return;
      $('#factToastBody').textContent = Core.FACTS[lastFact];
      factToast.show();
    });
  }

  /* ---------- quiz ---------- */
  var quiz = { questions: [], answers: [], index: 0, answered: false };
  var qEl = {
    bar: $('#quizProgress .progress-bar') || $('#quizCard .progress-bar'),
    counter: $('#quizCounter'),
    question: $('#quizQuestion'),
    options: $('#quizOptions'),
    feedback: $('#quizFeedback'),
    next: $('#quizNext'),
    running: $('#quizRunning'),
    result: $('#quizResult'),
    verdict: $('#quizVerdict'),
    score: $('#quizScore'),
    restart: $('#quizRestart')
  };

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  /** Copy a question with its options shuffled and `answer` remapped. */
  function shuffleQuestion(q) {
    var order = shuffle(q.options.map(function (_, i) { return i; }));
    return {
      question: q.question,
      explanation: q.explanation,
      options: order.map(function (i) { return q.options[i]; }),
      answer: order.indexOf(q.answer)
    };
  }
  function setProgress(done) {
    var pct = Math.round((done / quiz.questions.length) * 100);
    qEl.bar.style.width = pct + '%';
    qEl.bar.setAttribute('aria-valuenow', String(pct));
  }
  function renderQuestion() {
    var q = quiz.questions[quiz.index];
    quiz.answered = false;
    qEl.counter.textContent = 'Question ' + (quiz.index + 1) + ' of ' + quiz.questions.length;
    qEl.question.textContent = q.question;
    qEl.feedback.textContent = '';
    qEl.next.disabled = true;
    qEl.next.textContent = quiz.index === quiz.questions.length - 1 ? 'See result' : 'Next';
    qEl.options.textContent = '';
    q.options.forEach(function (text, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-outline-secondary';
      b.textContent = text;
      b.addEventListener('click', function () { answer(i); });
      qEl.options.appendChild(b);
    });
    setProgress(quiz.index);
  }
  function answer(i) {
    if (quiz.answered) return;
    quiz.answered = true;
    var q = quiz.questions[quiz.index];
    quiz.answers[quiz.index] = i;
    $$('button', qEl.options).forEach(function (b, idx) {
      b.disabled = true;
      if (idx === q.answer) { b.classList.remove('btn-outline-secondary'); b.classList.add('correct'); }
      else if (idx === i) { b.classList.remove('btn-outline-secondary'); b.classList.add('wrong'); }
    });
    qEl.feedback.textContent = (i === q.answer ? 'Correct! ' : 'Not quite. ') + q.explanation;
    qEl.next.disabled = false;
  }
  function showResult() {
    var r = Core.scoreQuiz(quiz.questions, quiz.answers);
    setProgress(quiz.questions.length);
    qEl.verdict.textContent = Core.quizVerdict(r.percent);
    qEl.score.textContent = 'You got ' + r.correct + ' of ' + r.total + ' right (' + r.percent + '%).';
    qEl.running.hidden = true;
    qEl.result.hidden = false;
  }
  function startQuiz() {
    quiz.questions = shuffle(Core.QUIZ_QUESTIONS).map(shuffleQuestion);
    quiz.answers = quiz.questions.map(function () { return null; });
    quiz.index = 0;
    qEl.result.hidden = true;
    qEl.running.hidden = false;
    renderQuestion();
  }
  if (qEl.bar && qEl.options && qEl.next && qEl.restart) {
    qEl.next.addEventListener('click', function () {
      if (!quiz.answered) return;
      if (quiz.index >= quiz.questions.length - 1) showResult();
      else { quiz.index++; renderQuestion(); }
    });
    qEl.restart.addEventListener('click', startQuiz);
    startQuiz();
  }

  /* ---------- bamboo calculator ---------- */
  var range = $('#weightRange');
  function updateBamboo() {
    var w = Number(range.value);
    if (!isFinite(w)) w = 1;
    w = Math.min(150, Math.max(1, w));
    var r = Core.bambooRange(w);
    $('#weightValue').textContent = String(w);
    $('#bambooResult').textContent = r.min + '\u2013' + r.max + ' kg';
  }
  if (range) {
    range.addEventListener('input', updateBamboo);
    updateBamboo();
  }

  /* ---------- join form ---------- */
  var form = $('#joinForm');
  if (form) {
    var emailInput = $('#joinEmail');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      // Stricter than the browser's built-in email check.
      emailInput.setCustomValidity(Core.isValidEmail(emailInput.value) ? '' : 'Invalid email');
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
      }
      form.reset();
      form.classList.remove('was-validated');
      bs.Toast.getOrCreateInstance($('#joinToast'), { delay: 5000 }).show();
    });
    emailInput.addEventListener('input', function () {
      emailInput.setCustomValidity(Core.isValidEmail(emailInput.value) ? '' : 'Invalid email');
    });
  }

  /* ---------- back to top ---------- */
  var topBtn = $('#backToTop');
  if (topBtn) {
    var toggleTop = function () { topBtn.hidden = !(window.scrollY > 400); };
    window.addEventListener('scroll', toggleTop, { passive: true });
    toggleTop();
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }
})();
