'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { load, newEditor, plain } = require('../harness');

// INT-DATA-2 — footprint swaps w/h for non-square parts at 90/270 only
test('INT-DATA-2 footprint swaps w/h at 90/270 for non-square parts', () => {
  const { inst } = newEditor();
  assert.deepStrictEqual(plain(inst.footprint({ part: 'brick4', rot: 0,   x: 1, y: 2 })), { x: 1, y: 2, w: 4, h: 1 });
  assert.deepStrictEqual(plain(inst.footprint({ part: 'brick4', rot: 180, x: 1, y: 2 })), { x: 1, y: 2, w: 4, h: 1 });
  assert.deepStrictEqual(plain(inst.footprint({ part: 'brick4', rot: 90,  x: 1, y: 2 })), { x: 1, y: 2, w: 1, h: 4 });
  assert.deepStrictEqual(plain(inst.footprint({ part: 'brick4', rot: 270, x: 1, y: 2 })), { x: 1, y: 2, w: 1, h: 4 });
  // square part never swaps
  assert.deepStrictEqual(plain(inst.footprint({ part: 'square', rot: 90, x: 0, y: 0 })), { x: 0, y: 0, w: 1, h: 1 });
});

// INT-DATA-3 — overlap true iff footprints intersect; edge-touch is not overlap
test('INT-DATA-3 overlap detects intersection, not edge-touch', () => {
  const { inst } = newEditor();
  const a = { part: 'square', rot: 0, x: 0, y: 0 };
  assert.strictEqual(inst.overlap(a, { part: 'square', rot: 0, x: 0, y: 0 }), true);  // same cell
  assert.strictEqual(inst.overlap(a, { part: 'square', rot: 0, x: 1, y: 0 }), false); // adjacent
  const big = { part: 'brick4', rot: 0, x: 0, y: 0 }; // covers x 0..3
  assert.strictEqual(inst.overlap(big, { part: 'square', rot: 0, x: 3, y: 0 }), true);
  assert.strictEqual(inst.overlap(big, { part: 'square', rot: 0, x: 4, y: 0 }), false);
});

// INT-DATA-4 — serializeDoc has exactly the doc keys and round-trips through applyDoc
test('INT-DATA-4 serializeDoc shape + applyDoc round-trip', () => {
  const { inst } = newEditor({
    tiles: [{ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 3, y: 4, group: null, hidden: false, locked: false }],
    groups: [], groupCounter: 0, studs: 20, plateColor: 'black', showStuds: true, showGrid: false,
  });
  const s = JSON.parse(inst.serializeDoc());
  assert.deepStrictEqual(
    Object.keys(s).sort(),
    ['groupCounter', 'groups', 'plateColor', 'showGrid', 'showStuds', 'studs', 'tiles'],
  );
  // apply a different doc, confirm state reflects it
  const other = JSON.stringify({ tiles: [], groups: [], groupCounter: 5, studs: 8, plateColor: 'red', showStuds: false, showGrid: true });
  inst.applyDoc(other);
  assert.strictEqual(inst.state.studs, 8);
  assert.strictEqual(inst.state.plateColor, 'red');
  assert.strictEqual(inst.state.groupCounter, 5);
});

// INT-DATA-5 — parts catalog: 16 entries, valid shapes, has num/label/full/w/h
test('INT-DATA-5 parts catalog integrity', () => {
  const { inst } = newEditor();
  const keys = Object.keys(inst.PARTS);
  assert.strictEqual(keys.length, 16);
  const shapes = new Set(['square', 'round', 'quarter', 'half', 'stadium', 'corner']);
  for (const k of keys) {
    const p = inst.PARTS[k];
    assert.ok(p.num && p.label && p.full, `${k} has num/label/full`);
    assert.ok(Number.isInteger(p.w) && Number.isInteger(p.h), `${k} has integer w/h`);
    assert.ok(shapes.has(p.shape), `${k} shape ${p.shape} is valid`);
  }
});

// INT-DATA-6 — palette: 9 entries, valid hex, has id/name/lego
test('INT-DATA-6 palette integrity', () => {
  const { inst } = newEditor();
  assert.strictEqual(inst.COLORS.length, 9);
  for (const c of inst.COLORS) {
    assert.ok(c.id && c.name && c.lego, `${c.id} has id/name/lego`);
    assert.match(c.hex, /^#[0-9a-fA-F]{6}$/, `${c.id} hex is #rrggbb`);
  }
});

// INT-DATA-7 — colorHex / colorName resolution
test('INT-DATA-7 colorHex and colorName resolve palette + hex passthrough', () => {
  const { inst } = newEditor();
  const white = inst.COLORS.find((c) => c.id === 'white');
  assert.strictEqual(inst.colorHex('white'), white.hex);
  assert.strictEqual(inst.colorHex('#123456'), '#123456'); // passthrough
  assert.strictEqual(inst.colorName('white'), 'White');
  // custom color resolves by hex
  inst.state.customColors = [{ hex: '#abcdef', name: 'Custom 1' }];
  assert.strictEqual(inst.colorHex('#abcdef'), '#abcdef');
});
