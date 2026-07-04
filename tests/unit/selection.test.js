'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);

// INT-SEL-1 — rotate cycles +90
test('INT-SEL-1 rotate turns +90 each press, cycling', () => {
  const { inst } = newEditor({ tiles: [tile({ rot: 270 })], selIds: ['tx1'] });
  inst.rotateSel();
  assert.strictEqual(inst.state.tiles[0].rot, 0);
});

// INT-SEL-2 — flip H/V remap rotation
test('INT-SEL-2 flip H and flip V remap rotation', () => {
  const mk = (rot) => newEditor({ tiles: [tile({ rot })], selIds: ['tx1'] }).inst;
  let i = mk(0); i.flipH(); assert.strictEqual(i.state.tiles[0].rot, 90);
  i = mk(180); i.flipH(); assert.strictEqual(i.state.tiles[0].rot, 270);
  i = mk(0); i.flipV(); assert.strictEqual(i.state.tiles[0].rot, 270);
  i = mk(90); i.flipV(); assert.strictEqual(i.state.tiles[0].rot, 180);
});

// INT-SEL-3 — duplicate offsets (+1,+1), clamps, fresh ids, fresh group id
test('INT-SEL-3 duplicate offsets +1,+1 with fresh ids and group id', () => {
  const { inst } = newEditor({
    tiles: [tile({ id: 'tx1', x: 2, y: 2, group: 'g1' })],
    groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1, selIds: ['tx1'],
  });
  inst.dupSel();
  assert.strictEqual(inst.state.tiles.length, 2);
  const copy = inst.state.tiles[1];
  assert.deepStrictEqual([copy.x, copy.y], [3, 3]);
  assert.notStrictEqual(copy.id, 'tx1');
  assert.notStrictEqual(copy.group, 'g1'); // fresh group id
});

// INT-SEL-4 — set shape/color/rotation applies to selection AND becomes place default
test('INT-SEL-4 set color applies to selection and updates place default', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' }), tile({ id: 'tx2', x: 1 })], selIds: ['tx1', 'tx2'] });
  inst.setColorSel('coral');
  assert.ok(inst.state.tiles.every((t) => t.color === 'coral'));
  assert.strictEqual(inst.state.placeColor, 'coral');
});

// INT-SEL-5 — arrow-move clamps; leaving the plate is a no-op
test('INT-SEL-5 move clamps to plate and no-ops when it would leave', () => {
  const { inst } = newEditor({ studs: 8, tiles: [tile({ id: 'tx1', x: 0, y: 0 })], selIds: ['tx1'] });
  inst.moveSel(-1, 0); // already at edge -> no-op
  assert.strictEqual(inst.state.tiles[0].x, 0);
  inst.moveSel(3, 2);
  assert.deepStrictEqual([inst.state.tiles[0].x, inst.state.tiles[0].y], [3, 2]);
});

// INT-SEL-6 — delete removes selected tiles
test('INT-SEL-6 delete removes the selected tiles', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' }), tile({ id: 'tx2', x: 1 })], selIds: ['tx1'] });
  inst.delSel();
  assert.deepStrictEqual(inst.state.tiles.map((t) => t.id), ['tx2']);
});

// INT-SEL-7 — selectAll skips hidden + locked
test('INT-SEL-7 selectAll skips hidden and locked tiles', () => {
  const { inst } = newEditor({ tiles: [
    tile({ id: 'tx1' }),
    tile({ id: 'tx2', x: 1, hidden: true }),
    tile({ id: 'tx3', x: 2, locked: true }),
  ] });
  inst.selectAll();
  assert.deepStrictEqual(inst.state.selIds, ['tx1']);
});

// INT-SEL-8 — custom color dedupes by hex, persists, applies to selection
test('INT-SEL-8 addBrickColor dedupes by hex, persists, applies', () => {
  const { inst, storage } = newEditor({ tiles: [tile({ id: 'tx1' })], selIds: ['tx1'], customColors: [] });
  inst.addBrickColor({ target: { value: '#abcdef' } });
  assert.strictEqual(inst.state.tiles[0].color, '#abcdef');
  assert.strictEqual(inst.state.customColors.length, 1);
  // adding same hex again does not duplicate
  inst.addBrickColor({ target: { value: '#ABCDEF' } });
  assert.strictEqual(inst.state.customColors.length, 1);
  assert.ok(JSON.parse(storage.getItem('brickwork.customColors')).length === 1);
});
