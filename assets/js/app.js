/**
 * app.js - wires the DOM to PandaCore and the Bootstrap JS API.
 * Each feature lives in its own null-safe init function; a failure in one
 * feature is reported but never stops the others.
 * Dynamic text is always set with textContent (never innerHTML).
 */
(function () {
  'use strict';

  var Core = window.PandaCore;
  var bs = window.bootstrap;
  if (!Core || !bs) return;

  var CONFIG = {
    COUNTER_DURATION_MS: 1600,
    COUNTER_THRESHOLD: 0.4,
    FACT_TOAST_DELAY_MS: 7000,
    JOIN_TOAST_DELAY_MS: 5000,
    BACK_TO_TOP_OFFSET_PX: 400,
    WEIGHT_MIN: 1,
    WEIGHT_MAX: 150,
    WEIGHT_FALLBACK: 1
  };

  /* ---------- helpers (all safe to call with null) ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function on(el, type, fn, opts) { if (el) el.addEventListener(type, fn, opts); }
  function setText(el, text) { if (el) el.textContent = text; }
  function setIcon(el, iconClass) {
    var icon = el ? $('i', el) : null;
    if (icon) icon.className = 'bi ' + iconClass;
  }
  function readStore(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeStore(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }
  function mediaMatches(query) {
    return !!(window.matchMedia && window.matchMedia(query).matches);
  }

  function reduceMotion() { return mediaMatches('(prefers-reduced-motion: reduce)'); }

  /* ---------- theme ---------- */
  function initTheme() {
    var themeBtn = $('#themeToggle');
    function applyTheme(theme) {
      document.documentElement.setAttribute('data-bs-theme', theme);
      if (!themeBtn) return;
      var dark = theme === 'dark';
      themeBtn.setAttribute('aria-pressed', String(dark));
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      setIcon(themeBtn, dark ? 'bi-sun-fill' : 'bi-moon-stars-fill');
    }
    var prefersDark = mediaMatches('(prefers-color-scheme: dark)');
    applyTheme(Core.resolveTheme(readStore(Core.STORAGE_KEYS.theme), prefersDark));
    on(themeBtn, 'click', function () {
      var next = Core.nextTheme(document.documentElement.getAttribute('data-bs-theme'));
      applyTheme(next);
      writeStore(Core.STORAGE_KEYS.theme, next);
    });
  }

  /* ---------- tooltips & popovers ---------- */
  function initBootstrapWidgets() {
    $$('[data-bs-toggle="tooltip"]').forEach(function (el) { new bs.Tooltip(el); });
    $$('[data-bs-toggle="popover"]').forEach(function (el) { new bs.Popover(el); });
  }

  /* ---------- animated counters ---------- */
  function initCounters() {
    var reduced = reduceMotion();
    function runCounter(el) {
      var target = parseInt(el.getAttribute('data-target'), 10);
      if (!isFinite(target)) return;
      if (reduced) { el.textContent = String(target); return; }
      var start = null;
      function step(ts) {
        if (start === null) start = ts;
        var t = Math.min(1, (ts - start) / CONFIG.COUNTER_DURATION_MS);
        el.textContent = String(Core.interpolate(0, target, t));
        if (t < 1) window.requestAnimationFrame(step);
      }
      el.textContent = '0';
      window.requestAnimationFrame(step);
    }
    var counters = $$('.stat-counter');
    if (!counters.length) return;
    if ('IntersectionObserver' in window && !reduced) {
      var observer = new window.IntersectionObserver(function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            runCounter(entry.target);
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: CONFIG.COUNTER_THRESHOLD });
      counters.forEach(function (el) { observer.observe(el); });
    } else {
      counters.forEach(runCounter);
    }
  }

  /* ---------- gallery: likes, filters, lightbox ---------- */
  function initLikes(items, grid) {
    var likes = Core.parseLikes(readStore(Core.STORAGE_KEYS.likes));
    function renderLikes() {
      items.forEach(function (item) {
        var btn = $('.like-btn', item);
        if (!btn) return;
        var liked = likes[item.getAttribute('data-id')] === true;
        btn.setAttribute('aria-pressed', String(liked));
        btn.setAttribute('aria-label', liked ? 'Remove from favourites' : 'Add to favourites');
        setIcon(btn, liked ? 'bi-heart-fill' : 'bi-heart');
      });
      setText($('#likeTotal'), String(Core.countLikes(likes)));
    }
    renderLikes();
    $$('.like-btn', grid).forEach(function (btn) {
      on(btn, 'click', function () {
        likes = Core.toggleLike(likes, btn.getAttribute('data-id'));
        writeStore(Core.STORAGE_KEYS.likes, Core.serializeLikes(likes));
        renderLikes();
      });
    });
  }

  function initFilters(items) {
    var filterBox = $('#galleryFilters');
    if (!filterBox) return;
    var buttons = $$('[data-filter]', filterBox);
    // Tags are static markup, so parse them once rather than on every click.
    var itemData = items.map(function (item) {
      return { el: item, tags: Core.parseTags(item.getAttribute('data-tags') || '') };
    });
    buttons.forEach(function (btn) {
      on(btn, 'click', function () {
        var tag = btn.getAttribute('data-filter');
        var shown = Core.filterByTag(itemData, tag).map(function (d) { return d.el; });
        items.forEach(function (item) { item.classList.toggle('d-none', shown.indexOf(item) === -1); });
        buttons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });
  }

  function initLightbox(items, grid) {
    var modalEl = $('#lightboxModal');
    var lbImg = $('#lightboxImage');
    var lbCaption = $('#lightboxCaption');
    if (!modalEl || !lbImg) return;
    var lightbox = new bs.Modal(modalEl);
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
      if (!img) return;
      lbImg.src = img.getAttribute('data-full');
      lbImg.alt = img.alt;
      setText(lbCaption, img.alt + ' - ' + (item.getAttribute('data-credit') || ''));
    }
    function onKey(e) {
      if (e.key === 'ArrowLeft') { showAt(current - 1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { showAt(current + 1); e.preventDefault(); }
    }
    $$('.gallery-open', grid).forEach(function (btn) {
      on(btn, 'click', function () {
        var item = btn.closest('.gallery-item');
        showAt(visibleItems().indexOf(item));
        lightbox.show();
      });
    });
    on($('#lightboxPrev'), 'click', function () { showAt(current - 1); });
    on($('#lightboxNext'), 'click', function () { showAt(current + 1); });
    on(modalEl, 'shown.bs.modal', function () { document.addEventListener('keydown', onKey); });
    on(modalEl, 'hidden.bs.modal', function () { document.removeEventListener('keydown', onKey); });
  }

  function initGallery() {
    var grid = $('#galleryGrid');
    var items = $$('.gallery-item', grid);
    initLikes(items, grid);
    initFilters(items);
    initLightbox(items, grid);
  }

  /* ---------- random fact toast ---------- */
  function initFactToast() {
    var factBtn = $('#randomFactBtn');
    var toastEl = $('#factToast');
    if (!factBtn || !toastEl) return;
    var toast = bs.Toast.getOrCreateInstance(toastEl, { delay: CONFIG.FACT_TOAST_DELAY_MS });
    var last = -1;
    on(factBtn, 'click', function () {
      last = Core.pickRandomIndex(Core.FACTS.length, last);
      if (last < 0) return;
      setText($('#factToastBody'), Core.FACTS[last]);
      toast.show();
    });
  }

  /* ---------- quiz ---------- */
  function initQuiz() {
    var quiz = { questions: [], answers: [], index: 0, answered: false };
    var qEl = {
      bar: $('#quizProgress .progress-bar'),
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
    if (!qEl.bar || !qEl.options || !qEl.next || !qEl.restart ||
        !qEl.running || !qEl.result) return;

    function setProgress(done) {
      var pct = Core.progressPercent(done, quiz.questions.length);
      qEl.bar.style.width = pct + '%';
      qEl.bar.setAttribute('aria-valuenow', String(pct));
    }
    function renderQuestion() {
      var q = quiz.questions[quiz.index];
      var last = quiz.index === quiz.questions.length - 1;
      quiz.answered = false;
      setText(qEl.counter, 'Question ' + (quiz.index + 1) + ' of ' + quiz.questions.length);
      setText(qEl.question, q.question);
      setText(qEl.feedback, '');
      qEl.next.disabled = true;
      qEl.next.textContent = last ? 'See result' : 'Next';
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
        var mark = idx === q.answer ? 'correct' : (idx === i ? 'wrong' : null);
        if (mark) { b.classList.remove('btn-outline-secondary'); b.classList.add(mark); }
      });
      setText(qEl.feedback, (i === q.answer ? 'Correct! ' : 'Not quite. ') + q.explanation);
      qEl.next.disabled = false;
    }
    function showResult() {
      var r = Core.scoreQuiz(quiz.questions, quiz.answers);
      setProgress(quiz.questions.length);
      setText(qEl.verdict, Core.quizVerdict(r.percent));
      setText(qEl.score, Core.formatScore(r));
      qEl.running.hidden = true;
      qEl.result.hidden = false;
    }
    function startQuiz() {
      quiz.questions = Core.buildQuiz(Core.QUIZ_QUESTIONS);
      quiz.answers = quiz.questions.map(function () { return null; });
      quiz.index = 0;
      qEl.result.hidden = true;
      qEl.running.hidden = false;
      renderQuestion();
    }
    on(qEl.next, 'click', function () {
      if (!quiz.answered) return;
      if (quiz.index >= quiz.questions.length - 1) showResult();
      else { quiz.index++; renderQuestion(); }
    });
    on(qEl.restart, 'click', startQuiz);
    startQuiz();
  }

  /* ---------- bamboo calculator ---------- */
  function initBambooCalculator() {
    var range = $('#weightRange');
    if (!range) return;
    function update() {
      var w = Core.clampNumber(range.value, CONFIG.WEIGHT_MIN, CONFIG.WEIGHT_MAX, CONFIG.WEIGHT_FALLBACK);
      setText($('#weightValue'), String(w));
      setText($('#bambooResult'), Core.formatBambooRange(Core.bambooRange(w)));
    }
    on(range, 'input', update);
    update();
  }

  /* ---------- join form ---------- */
  function initJoinForm() {
    var form = $('#joinForm');
    var emailInput = $('#joinEmail');
    if (!form) return;
    // Stricter than the browser's built-in email check.
    function syncEmailValidity() {
      if (emailInput) emailInput.setCustomValidity(Core.isValidEmail(emailInput.value) ? '' : 'Invalid email');
    }
    on(form, 'submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      syncEmailValidity();
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
      }
      form.reset();
      form.classList.remove('was-validated');
      var toastEl = $('#joinToast');
      if (toastEl) bs.Toast.getOrCreateInstance(toastEl, { delay: CONFIG.JOIN_TOAST_DELAY_MS }).show();
    });
    on(emailInput, 'input', syncEmailValidity);
  }

  /* ---------- back to top ---------- */
  function initBackToTop() {
    var topBtn = $('#backToTop');
    if (!topBtn) return;
    function toggleTop() { topBtn.hidden = !(window.scrollY > CONFIG.BACK_TO_TOP_OFFSET_PX); }
    window.addEventListener('scroll', toggleTop, { passive: true });
    toggleTop();
    on(topBtn, 'click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    });
  }

  /* ---------- bootstrapping ---------- */
  function safeRun(fn) {
    try { fn(); } catch (err) { console.error('[red-pandas] ' + fn.name + ' failed', err); }
  }

  [
    initTheme,
    initBootstrapWidgets,
    initCounters,
    initGallery,
    initFactToast,
    initQuiz,
    initBambooCalculator,
    initJoinForm,
    initBackToTop
  ].forEach(safeRun);
})();
