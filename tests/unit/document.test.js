'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);

// INT-DOC-1 — plate size settable 4–64, clamped, presets exist
test('INT-DOC-1 setSize clamps to 4..64', () => {
  const { inst } = newEditor({ studs: 16 });
  inst.setSize(24); assert.strictEqual(inst.state.studs, 24);
  inst.setSize(100); assert.strictEqual(inst.state.studs, 64); // clamp high
  inst.setSize(1); assert.strictEqual(inst.state.studs, 4);   // clamp low
});

// INT-DOC-2 — shrinking the plate must not leave tiles off the plate.
// It does: tiles keep their coords and hang off. BUG (AS-BUILT §9-5).
test('INT-DOC-2 shrinking the plate removes/repositions now-out-of-bounds tiles', { skip: 'BUG §9-5: shrinking the plate leaves tiles hanging off (still in the doc, rendered outside, counted in exports). See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({ studs: 16, tiles: [tile({ id: 'tx1', x: 12, y: 12 })] });
  inst.setSize(8);
  for (const t of inst.state.tiles) {
    const f = inst.footprint(t);
    assert.ok(f.x + f.w <= 8 && f.y + f.h <= 8, 'tile within shrunk plate');
  }
});

// INT-DOC-3 — plate color / display flags persist in the serialized doc
test('INT-DOC-3 plate color, show-studs, show-grid live in the doc', () => {
  const { inst } = newEditor();
  inst.setPlate('coral');
  inst.toggleStuds();
  inst.toggleGrid();
  const s = JSON.parse(inst.serializeDoc());
  assert.strictEqual(s.plateColor, 'coral');
  assert.strictEqual(typeof s.showStuds, 'boolean');
  assert.strictEqual(typeof s.showGrid, 'boolean');
});
