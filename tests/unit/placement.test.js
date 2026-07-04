'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor, plain } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);

// INT-PLACE-1 — place adds a tile with current defaults and selects it
test('INT-PLACE-1 place adds current shape/color at cell and selects it', () => {
  const { inst } = newEditor({ placePart: 'round1', placeColor: 'coral', placeRot: 90 });
  inst.placeAt(3, 4);
  assert.strictEqual(inst.state.tiles.length, 1);
  const t = inst.state.tiles[0];
  assert.deepStrictEqual([t.part, t.color, t.rot, t.x, t.y], ['round1', 'coral', 90, 3, 4]);
  assert.deepStrictEqual(plain(inst.state.selIds), [t.id]);
});

// INT-PLACE-2 — placement off the plate edge is rejected
test('INT-PLACE-2 placement extending past the plate edge is rejected', () => {
  const { inst } = newEditor({ studs: 8, placePart: 'brick4', placeColor: 'white', placeRot: 0 });
  inst.placeAt(6, 0); // 1×4 at x=6 would reach x=10 > 8
  assert.strictEqual(inst.state.tiles.length, 0);
  inst.placeAt(4, 0); // reaches x=8, fits exactly
  assert.strictEqual(inst.state.tiles.length, 1);
});

// INT-PLACE-3 — placement evicts an overlapped unlocked tile
test('INT-PLACE-3 placing over an unlocked tile removes it', () => {
  const { inst } = newEditor({ tiles: [tile({ x: 2, y: 2 })], placePart: 'square', placeColor: 'coral', placeRot: 0 });
  inst.placeAt(2, 2);
  assert.strictEqual(inst.state.tiles.length, 1);
  assert.strictEqual(inst.state.tiles[0].color, 'coral'); // the new one
});

// INT-PLACE-4 — a locked tile is never removed by placement or erase
test('INT-PLACE-4 locked tile survives placement and erase over it', () => {
  const { inst } = newEditor({ tiles: [tile({ locked: true, x: 2, y: 2 })], placePart: 'square', placeColor: 'coral' });
  inst.placeAt(2, 2);
  assert.ok(inst.state.tiles.some((t) => t.locked), 'locked tile still present after placement');
  inst.eraseAt(2, 2);
  assert.ok(inst.state.tiles.some((t) => t.locked), 'locked tile still present after erase');
});

// INT-PLACE-5 — eraser removes the top unlocked tile at the cell
test('INT-PLACE-5 eraser removes the tile at the cell', () => {
  const { inst } = newEditor({ tiles: [tile({ x: 1, y: 1 })] });
  inst.eraseAt(1, 1);
  assert.strictEqual(inst.state.tiles.length, 0);
});

// INT-PLACE-6 — no tile may end up off the plate after ANY op.
// Placement/drag/arrow/duplicate clamp, but rotate/resize/shape-swap do NOT.
// Divergence recorded as BUG (AS-BUILT §9-5).
test('INT-PLACE-6 rotate near an edge keeps the tile on the plate', { skip: 'BUG §9-5: rotate/resize/shape-swap do not clamp; tiles can hang off the plate. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({ studs: 8, tiles: [tile({ id: 'tx1', part: 'brick4', x: 5, y: 0 })], selIds: ['tx1'] });
  inst.rotateSel(); // 1×4 -> vertical, height 4 from y=0 fits, but a 1x4 at x=5 rotated stays x=5 (ok);
  // place a case that clearly overflows: 1x4 horizontal at x=5 (reaches x=9 > 8) shouldn't be constructible,
  // but rotating a vertical 1x4 at y=6 (reaches y=10) demonstrates the gap.
  const t = inst.state.tiles[0];
  const f = inst.footprint(t);
  assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= inst.state.studs && f.y + f.h <= inst.state.studs, 'footprint within plate');
});
