'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { load, newEditor } = require('../harness');

const doc = (tiles) => ({ tiles: tiles || [], groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false });

// INT-PERSIST-1 — persist writes to localStorage under the documented key
test('INT-PERSIST-1 persist writes projects to localStorage', () => {
  const { inst, storage } = newEditor();
  inst.persist('brickwork.projects', [{ id: 'p1', name: 'X' }]);
  assert.strictEqual(JSON.parse(storage.getItem('brickwork.projects'))[0].id, 'p1');
});

// INT-PERSIST-2 — legacy single-doc migrates to a first project
test('INT-PERSIST-2 legacy brickwork.doc migrates into a first project', () => {
  const { Component, sandbox, storage } = load();
  storage.setItem('brickwork.doc', JSON.stringify(doc([{ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 1, y: 1, group: null, hidden: false, locked: false }])));
  const inst = new Component();
  inst.componentDidMount();
  assert.strictEqual(inst._projects.length, 1);
  assert.strictEqual(inst._projects[0].name, 'My first mosaic');
});

// INT-PERSIST-3 — new/duplicate/rename semantics
test('INT-PERSIST-3 create/duplicate/rename project semantics', () => {
  const { inst } = newEditor();
  inst._projects = [];
  inst.createProject();
  assert.strictEqual(inst._projects.length, 1);
  assert.strictEqual(inst._projects[0].name, 'Untitled mosaic');
  const id = inst._projects[0].id;
  inst.duplicateProject(id);
  assert.strictEqual(inst._projects.length, 2);
  assert.match(inst._projects[1].name, /copy$/); // inserted after original
  // rename trims; blank keeps old
  inst.state.renamingId = id; inst.state.renameVal = '  Hello  ';
  inst.commitRename();
  assert.strictEqual(inst._projects.find((p) => p.id === id).name, 'Hello');
  inst.state.renamingId = id; inst.state.renameVal = '   ';
  inst.commitRename();
  assert.strictEqual(inst._projects.find((p) => p.id === id).name, 'Hello'); // unchanged
});

// INT-PERSIST-4 — delete requires confirmation (guard against accidental single click)
test('INT-PERSIST-4 delete project is confirmed (cancel keeps it, confirm removes it)', () => {
  const { inst, sandbox } = newEditor();
  inst._projects = [{ id: 'p1', name: 'Keep', doc: doc() }];
  sandbox.window.confirm = () => false; // user cancels
  inst.deleteProject('p1');
  assert.strictEqual(inst._projects.length, 1, 'cancel keeps the project');
  sandbox.window.confirm = () => true; // user confirms
  inst.deleteProject('p1');
  assert.strictEqual(inst._projects.length, 0, 'confirm removes it');
});

// INT-PERSIST-5 — quota failure surfaces a warning that clears on the next success
test('INT-PERSIST-5 quota failure sets storageFull; success clears it', () => {
  const { inst, storage } = newEditor();
  storage._throwOnSet = true;
  inst.persist('brickwork.projects', [{ id: 'p1' }]);
  assert.strictEqual(inst.state.storageFull, true);
  storage._throwOnSet = false;
  inst.persist('brickwork.projects', [{ id: 'p1' }]);
  assert.strictEqual(inst.state.storageFull, false);
});

// INT-PERSIST-6 — opening a compact-tile (corrupted) project heals it to full form
test('INT-PERSIST-6 opening a compact-tile project heals tiles to full form', () => {
  const { inst } = newEditor();
  inst._projects = [{ id: 'p1', name: 'Corrupt', doc: { tiles: [{ p: 'quarter', c: 'coral', r: 90, x: 3, y: 3, g: null }], groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false } }];
  inst.openProject('p1');
  const t = inst.state.tiles[0];
  assert.strictEqual(t.part, 'quarter');
  assert.strictEqual(t.color, 'coral');
  assert.strictEqual(t.rot, 90);
  assert.ok(t.id, 'has an id');
});
