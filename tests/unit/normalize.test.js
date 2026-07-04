'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor, plain } = require('../harness');

const FULL_KEYS = ['id', 'part', 'color', 'rot', 'x', 'y', 'group', 'hidden', 'locked'].sort();

// INT-NORM-1 — full-form tiles pass through with all fields + id
test('INT-NORM-1 normalizeDoc keeps full-form tiles intact', () => {
  const { inst } = newEditor();
  const doc = { tiles: [{ id: 'tx7', part: 'round1', color: 'coral', rot: 180, x: 5, y: 6, group: 'g2', hidden: true, locked: true }] };
  const out = inst.normalizeDoc(doc).tiles[0];
  assert.deepStrictEqual(Object.keys(out).sort(), FULL_KEYS);
  assert.strictEqual(out.part, 'round1');
  assert.strictEqual(out.color, 'coral');
  assert.strictEqual(out.rot, 180);
  assert.strictEqual(out.group, 'g2');
  assert.strictEqual(out.hidden, true);
  assert.strictEqual(out.locked, true);
  assert.strictEqual(out.id, 'tx7'); // preserved
});

// INT-NORM-2 — compact-form tiles convert to full form
test('INT-NORM-2 normalizeDoc converts compact {p,c,r,g} to full form', () => {
  const { inst } = newEditor();
  const doc = { tiles: [
    { p: 'quarter', c: 'coral', r: 90, x: 2, y: 2, g: null },
    { p: 'corner2', c: 'azure', x: 6, y: 6 }, // missing r and g
  ] };
  const [a, b] = inst.normalizeDoc(doc).tiles;
  assert.deepStrictEqual(Object.keys(a).sort(), FULL_KEYS);
  assert.strictEqual(a.part, 'quarter');
  assert.strictEqual(a.color, 'coral');
  assert.strictEqual(a.rot, 90);
  assert.strictEqual(a.group, null);
  assert.ok(a.id, 'assigned an id');
  // defaults for missing fields
  assert.strictEqual(b.rot, 0);
  assert.strictEqual(b.group, null);
  assert.notStrictEqual(a.id, b.id, 'ids are unique within the doc');
});

// INT-NORM-3 — unknown part never throws in aggregation/render helpers
test('INT-NORM-3 unknown part is tolerated (no throw) and falls back', () => {
  const { inst } = newEditor({
    tiles: [{ id: 'tx1', part: 'no-such-part', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }],
  });
  // footprint, tileStyle, bom, drawTile all resolve the part — none should throw
  assert.doesNotThrow(() => inst.footprint(inst.state.tiles[0]));
  assert.doesNotThrow(() => inst.tileStyle(inst.state.tiles[0]));
  assert.doesNotThrow(() => inst.bom());
  // fallback is the 1×1 square
  assert.deepStrictEqual(plain(inst.footprint(inst.state.tiles[0])), { x: 0, y: 0, w: 1, h: 1 });
});
