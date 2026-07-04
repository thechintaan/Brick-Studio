// Characterization-test harness.
//
// Loads the *real* `class Component` out of "Brick Studio.dc.html" (so the tests
// track the shipped code, not a copy) and runs it in Node against minimal shims
// for the browser APIs it touches. No app changes; nothing here patches behavior.
//
// The DCLogic base gives a synchronous setState so state transitions can be
// asserted directly. Everything else (React, canvas, localStorage, FileReader…)
// is a no-op/in-memory stub sufficient for the logic under test.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HTML = path.join(__dirname, '..', 'Brick Studio.dc.html');

// ---- browser API shims (installed on the sandbox global) -------------------

function makeLocalStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => m.clear(),
    _map: m,
    _throwOnSet: false,
  };
}

// a canvas 2d context whose every method is a no-op and every property is settable
function fakeCtx() {
  return new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'canvas') return undefined;
      return () => {};
    },
    set: () => true,
  });
}
function fakeCanvas() {
  return {
    width: 0, height: 0,
    getContext: () => fakeCtx(),
    toDataURL: () => 'data:image/png;base64,AAAA',
    toBlob: (cb) => cb({ /* fake blob */ }),
  };
}

function makeDocument() {
  return {
    createElement: (tag) => {
      if (tag === 'canvas') return fakeCanvas();
      return { style: {}, setAttribute() {}, appendChild() {}, removeChild() {}, click() {}, remove() {}, href: '', download: '' };
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    body: { appendChild() {}, removeChild() {} },
  };
}

// FileReader that reads a fake File carrying `__text`
class FakeFileReader {
  readAsText(file) {
    this.result = file && file.__text != null ? file.__text : '';
    if (this.onload) this.onload({ target: this });
  }
}

function makeSandbox() {
  const storage = makeLocalStorage();
  const origSet = storage.setItem;
  storage.setItem = (k, v) => {
    if (storage._throwOnSet) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
    return origSet(k, v);
  };
  const sandbox = {
    console,
    setTimeout: (fn) => { /* swallow deferred fit()/thumb timers in unit tests */ return 0; },
    clearTimeout: () => {},
    Date, Math, JSON, Object, Array, Set, Map, String, Number, Boolean, parseInt, parseFloat, isNaN, RegExp, Error,
    React: { createElement: (type, props, ...kids) => ({ __react: true, type, props, kids }) },
    document: makeDocument(),
    window: { addEventListener() {}, removeEventListener() {} },
    localStorage: storage,
    URL: { createObjectURL: () => 'blob:fake', revokeObjectURL() {} },
    Blob: class { constructor(parts, opts) { this.parts = parts; this.opts = opts; } },
    FileReader: FakeFileReader,
    DOMException: class extends Error { constructor(msg, name) { super(msg); this.name = name; } },
  };
  sandbox.globalThis = sandbox;
  sandbox._storage = storage;
  return sandbox;
}

// ---- extract and evaluate the component class ------------------------------

function extractComponentSource() {
  const html = fs.readFileSync(HTML, 'utf8');
  const m = html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('could not find <script type="text/x-dc"> in the .dc.html');
  return m[1];
}

const DCLOGIC_BASE = `
class DCLogic {
  constructor(){ this.props = {}; }
  setState(partial, cb){
    const next = (typeof partial === 'function') ? partial(this.state) : partial;
    this.state = Object.assign({}, this.state, next);
    if (cb) cb();
    return this.state;
  }
}
`;

// Build a fresh Component class + sandbox for each test (isolated state/storage).
function load() {
  const sandbox = makeSandbox();
  const src = `${DCLOGIC_BASE}\n${extractComponentSource()}\n;globalThis.__Component = Component;`;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'Brick Studio.dc.html#component' });
  const Component = sandbox.__Component;
  return { Component, sandbox, storage: sandbox._storage };
}

// Convenience: an instance with a fresh empty editor doc, ready for mutation tests.
function newEditor(overrides) {
  const { Component, sandbox, storage } = load();
  const inst = new Component();
  inst._projects = inst._projects || [];
  Object.assign(inst.state, {
    tiles: [], groups: [], groupCounter: 0,
    selIds: [], selGroup: null,
    studs: 16, plateColor: 'teal',
    tool: 'place', placePart: 'square', placeColor: 'white', placeRot: 0,
  }, overrides || {});
  // mirror the app: the id counter is derived from existing tile ids so nextId() never collides
  inst._id = (inst.state.tiles || []).reduce(
    (m, t) => Math.max(m, parseInt(String(t.id).replace(/\D/g, ''), 10) || 0), 0);
  return { inst, sandbox, storage };
}

// Bring a value created inside the vm realm into this realm as a plain object/array,
// so node:assert deepStrictEqual (which checks prototype identity) can compare it.
function plain(x) { return JSON.parse(JSON.stringify(x)); }

module.exports = { load, newEditor, plain };
