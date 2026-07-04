'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor, plain } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);
const key = (o) => Object.assign({ key: '', metaKey: false, ctrlKey: false, shiftKey: false, target: { tagName: 'DIV' }, preventDefault() {} }, o);

// INT-KEYS-1 — tool keys + Esc
test('INT-KEYS-1 V/P/E switch tools and Esc clears selection', () => {
  const { inst } = newEditor({ selIds: ['tx1'], tiles: [tile()] });
  inst.onKey(key({ key: 'p' })); assert.strictEqual(inst.state.tool, 'place');
  inst.onKey(key({ key: 'e' })); assert.strictEqual(inst.state.tool, 'eraser');
  inst.onKey(key({ key: 'v' })); assert.strictEqual(inst.state.tool, 'select');
  inst.onKey(key({ key: 'Escape' })); assert.deepStrictEqual(plain(inst.state.selIds), []);
});

// INT-KEYS-2 — core editor combos act on a tile selection
test('INT-KEYS-2 R rotates and Delete removes a tile selection', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1', rot: 0 })], selIds: ['tx1'] });
  inst.onKey(key({ key: 'r' }));
  assert.strictEqual(inst.state.tiles[0].rot, 90);
  inst.onKey(key({ key: 'Delete' }));
  assert.strictEqual(inst.state.tiles.length, 0);
});

// INT-KEYS-3 — Delete and R should also act on a GROUP selection.
// The key handler gates them behind selIds.length, so a group selection is ignored. BUG (AS-BUILT §9-8).
test('INT-KEYS-3 Delete/R act on a group selection', { skip: 'BUG §9-8: Delete and R do nothing when a group (not tiles) is selected; only the toolbar buttons work. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({
    tiles: [tile({ id: 'tx1', group: 'g1' }), tile({ id: 'tx2', x: 1, group: 'g1' })],
    groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1, selGroup: 'g1', selIds: [],
  });
  inst.onKey(key({ key: 'Delete' }));
  assert.strictEqual(inst.state.tiles.length, 0, 'group deleted via keyboard');
});

// INT-KEYS-4 — an unhandled ⌘/Ctrl chord passes through and does not mutate the mosaic
test('INT-KEYS-4 Cmd+C (and other browser chords) do not mutate the tile', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1', part: 'square' })], selIds: ['tx1'] });
  inst.onKey(key({ key: 'c', metaKey: true }));
  inst.onKey(key({ key: 's', metaKey: true }));
  inst.onKey(key({ key: 'r', ctrlKey: true }));
  assert.strictEqual(inst.state.tiles[0].part, 'square', 'part unchanged by browser chords');
});

// INT-KEYS-5a — shortcuts are inert while typing in an input
test('INT-KEYS-5a shortcuts are ignored while typing in an input', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' })], selIds: ['tx1'] });
  inst.onKey(key({ key: 'Delete', target: { tagName: 'INPUT' } }));
  assert.strictEqual(inst.state.tiles.length, 1, 'Delete ignored inside an input');
});

// INT-KEYS-5b — shortcuts should be inert in the gallery view.
// onKey never checks the view, so it still mutates the last-opened doc. BUG (AS-BUILT §9-20).
test('INT-KEYS-5b shortcuts are inert in the gallery view', { skip: 'BUG §9-20: onKey ignores state.view, so editor shortcuts still fire (on hidden last-opened doc) in the gallery. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({ view: 'gallery', tiles: [tile({ id: 'tx1' })], selIds: ['tx1'] });
  inst.onKey(key({ key: 'Delete' }));
  assert.strictEqual(inst.state.tiles.length, 1, 'Delete does nothing in gallery');
});
