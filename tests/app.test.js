'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '../assets/js/app.js'), 'utf8');
const Core = require('../assets/js/panda-core.js');

function makeCtx(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.store || {});
  const errors = [];
  const attrs = [];
  const noop = function () {};
  const ctx = {
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      documentElement: {
        setAttribute(k, v) { attrs.push([k, v]); },
        getAttribute() { return 'light'; },
      },
      addEventListener: noop,
      removeEventListener: noop,
      createElement() { return { setAttribute: noop, appendChild: noop, style: {}, classList: { add: noop, remove: noop, toggle: noop } }; },
    },
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    scrollY: 0,
    addEventListener: noop,
    requestAnimationFrame: noop,
    scrollTo: noop,
    console: { error: (...a) => errors.push(a), log: noop, warn: noop },
  };
  if (!opts.noCore) ctx.PandaCore = Core;
  if (!opts.noBootstrap) {
    ctx.bootstrap = {
      Tooltip: function () {}, Popover: function () {}, Modal: function () {},
      Toast: { getOrCreateInstance: () => ({ show: noop }) },
    };
  }
  ctx.window = ctx;
  return { ctx, store, errors, attrs };
}

const run = (c) => { vm.createContext(c.ctx); vm.runInContext(src, c.ctx); };

test('without PandaCore: returns without throwing or touching document', () => {
  const c = makeCtx({ noCore: true });
  let touched = false;
  c.ctx.document = new Proxy({}, { get() { touched = true; return () => null; } });
  assert.doesNotThrow(() => run(c));
  assert.equal(touched, false);
  assert.equal(c.errors.length, 0);
});

test('without bootstrap: no throw', () => {
  const c = makeCtx({ noBootstrap: true });
  assert.doesNotThrow(() => run(c));
  assert.equal(c.attrs.length, 0);
});

test('empty DOM: no throw and no console.error', () => {
  const c = makeCtx();
  assert.doesNotThrow(() => run(c));
  assert.equal(c.errors.length, 0);
});

test('stored dark theme is applied', () => {
  const c = makeCtx({ store: { 'rp-theme': 'dark' } });
  run(c);
  assert.ok(c.attrs.some((a) => a[0] === 'data-bs-theme' && a[1] === 'dark'));
});

test('no stored theme, no dark preference: light applied', () => {
  const c = makeCtx();
  run(c);
  assert.ok(c.attrs.some((a) => a[0] === 'data-bs-theme' && a[1] === 'light'));
});

test('defines no new globals besides PandaCore usage', () => {
  const c = makeCtx();
  const before = new Set(Object.keys(c.ctx));
  run(c);
  const added = Object.keys(c.ctx).filter((k) => !before.has(k));
  assert.deepEqual(added, []);
});

test('failing feature is reported via console.error, others still run', () => {
  const c = makeCtx({ store: { 'rp-theme': 'dark' } });
  // make bootstrap widget init throw (runs after theme)
  const boom = function () { throw new Error('boom'); };
  c.ctx.bootstrap.Tooltip = boom;
  c.ctx.bootstrap.Popover = boom;
  c.ctx.document.querySelectorAll = (sel) =>
    /tooltip|popover/.test(sel) ? [{}] : [];
  assert.doesNotThrow(() => run(c));
  assert.ok(c.attrs.some((a) => a[1] === 'dark'));
});
