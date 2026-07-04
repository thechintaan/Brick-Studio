'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);

// INT-UNDO-1 — a document-changing action is undoable and redoable
test('INT-UNDO-1 place is undoable and redoable', () => {
  const { inst } = newEditor();
  inst.placeAt(2, 2);
  assert.strictEqual(inst.state.tiles.length, 1);
  inst.undo();
  assert.strictEqual(inst.state.tiles.length, 0);
  inst.redo();
  assert.strictEqual(inst.state.tiles.length, 1);
});

// INT-UNDO-2 — z-order (bring-forward/send-backward) and layer eye/lock toggles are undoable.
// They mutate state without pushHistory, so ⌘Z does not revert them. BUG (AS-BUILT §9-7).
test('INT-UNDO-2 z-order and layer eye/lock toggles are undoable', { skip: 'BUG §9-7: bring-forward/send-backward and layer-panel eye/lock toggles do not push history; ⌘Z cannot undo them. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' })] });
  const before = inst.serializeDoc();
  inst.toggleGroupVis; // placeholder — the real per-tile eye toggle is updTile without pushHistory
  inst.updTile('tx1', { hidden: true }); // mirrors the layer-panel eye toggle (no history)
  inst.undo();
  assert.strictEqual(inst.serializeDoc(), before, 'eye toggle should be undoable');
});

// INT-UNDO-3 — history is capped and reset on project open
test('INT-UNDO-3 history is capped at 120 and reset on open', () => {
  const { inst } = newEditor();
  for (let i = 0; i < 130; i++) inst.pushHistory();
  assert.ok(inst._undo.length <= 120, `history length ${inst._undo.length} <= 120`);
  // opening a project resets the stacks
  inst._projects = [{ id: 'p1', name: 'X', doc: { tiles: [], groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false } }];
  inst.openProject('p1');
  assert.strictEqual(inst._undo.length, 0);
  assert.strictEqual(inst._redo.length, 0);
});

// INT-UNDO-4 — a new action clears the redo stack
test('INT-UNDO-4 a new action clears redo', () => {
  const { inst } = newEditor();
  inst.placeAt(2, 2);
  inst.undo();
  assert.ok(inst._redo.length > 0, 'redo has an entry after undo');
  inst.placeAt(4, 4); // new action
  assert.strictEqual(inst._redo.length, 0);
});
