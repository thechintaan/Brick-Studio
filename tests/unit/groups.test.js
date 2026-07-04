'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);

// INT-GROUP-1 — group assigns a new group id + record; ungroup clears + removes record
test('INT-GROUP-1 group creates a record, ungroup removes it', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' }), tile({ id: 'tx2', x: 1 })], selIds: ['tx1', 'tx2'], groupCounter: 0 });
  inst.groupSel();
  const gid = inst.state.selGroup;
  assert.ok(gid, 'a group is selected');
  assert.strictEqual(inst.state.groups.length, 1);
  assert.ok(inst.state.tiles.every((t) => t.group === gid));
  inst.ungroupSel();
  assert.strictEqual(inst.state.groups.length, 0);
  assert.ok(inst.state.tiles.every((t) => t.group === null));
});

// INT-GROUP-2 — deleting all of a group's tiles (via tile selection) should remove the empty group record.
// It does not — the record lingers. BUG (AS-BUILT §9-14 / empty-group orphan).
test('INT-GROUP-2 empty group record is cleaned up after its tiles are deleted', { skip: 'BUG §9-14: deleting all of a group\'s tiles via tile-selection leaves an orphan group record. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({
    tiles: [tile({ id: 'tx1', group: 'g1' }), tile({ id: 'tx2', x: 1, group: 'g1' })],
    groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1, selIds: ['tx1', 'tx2'],
  });
  inst.delSel(); // deletes both tiles as a tile-selection
  assert.strictEqual(inst.state.groups.length, 0, 'no orphan group remains');
});

// INT-GROUP-3 — rotate-group repositions members and clamps onto the plate
test('INT-GROUP-3 rotate group repositions members and stays on the plate', () => {
  const { inst } = newEditor({
    studs: 8,
    tiles: [
      tile({ id: 'tx1', part: 'brick4', x: 0, y: 0, group: 'g1' }),  // 1×4 horizontal
      tile({ id: 'tx2', part: 'square', x: 0, y: 1, group: 'g1' }),
    ],
    groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1, selGroup: 'g1',
  });
  inst.rotateGroup();
  for (const t of inst.state.tiles) {
    const f = inst.footprint(t);
    assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 8 && f.y + f.h <= 8, `${t.id} within plate after group rotate`);
  }
});

// INT-GROUP-4 — replace-color only recolors members matching the "from" color
test('INT-GROUP-4 replace-color across group affects only matching color', () => {
  const { inst } = newEditor({
    tiles: [
      tile({ id: 'tx1', color: 'white', group: 'g1' }),
      tile({ id: 'tx2', x: 1, color: 'coral', group: 'g1' }),
    ],
    groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1, selGroup: 'g1',
    replaceFrom: 'white', replaceTo: 'azure',
  });
  inst.applyReplace();
  assert.strictEqual(inst.state.tiles.find((t) => t.id === 'tx1').color, 'azure');
  assert.strictEqual(inst.state.tiles.find((t) => t.id === 'tx2').color, 'coral'); // untouched
});

// INT-GROUP-5 — group visibility/lock toggles set all members
test('INT-GROUP-5 group hide/lock toggles set all members', () => {
  const { inst } = newEditor({
    tiles: [tile({ id: 'tx1', group: 'g1' }), tile({ id: 'tx2', x: 1, group: 'g1' })],
    groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1,
  });
  inst.toggleGroupVis('g1');
  assert.ok(inst.state.tiles.every((t) => t.hidden === true));
  inst.toggleGroupLock('g1');
  assert.ok(inst.state.tiles.every((t) => t.locked === true));
});
