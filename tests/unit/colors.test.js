'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor, plain } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);
const evt = (o) => Object.assign({ preventDefault(){}, stopPropagation(){} }, o);

// promoteColor — the shared "add to library + drop from suggestions" operation
test('promoteColor adds a new hex to the library and persists it', () => {
  const { inst, storage } = newEditor({ customColors: [] });
  inst.promoteColor('#abcdef', 'My Color');
  assert.deepStrictEqual(plain(inst.state.customColors), [{ hex: '#abcdef', name: 'My Color' }]);
  assert.deepStrictEqual(JSON.parse(storage.getItem('brickwork.customColors')), [{ hex: '#abcdef', name: 'My Color' }]);
});

test('promoteColor dedupes by hex (case-insensitive), keeping the existing entry', () => {
  const { inst } = newEditor({ customColors: [{ hex: '#ABCDEF', name: 'Existing' }] });
  inst.promoteColor('#abcdef', 'New name');
  assert.strictEqual(inst.state.customColors.length, 1);
  assert.strictEqual(inst.state.customColors[0].name, 'Existing');
});

test('promoteColor removes the promoted color from suggestedColors', () => {
  const { inst } = newEditor({ customColors: [], suggestedColors: [{ hex: '#abcdef', name: 'Suggested' }] });
  inst.promoteColor('#abcdef', 'Suggested');
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});

// openColorSavePopover — Figma-style right-click-to-save entry point
test('openColorSavePopover opens with a default Custom N name and closes other popovers', () => {
  const { inst } = newEditor({ customColors: [{ hex: '#111111', name: 'A' }], colorPopOpen: true, barColorOpen: true });
  inst.openColorSavePopover(evt({ clientX: 40, clientY: 60 }), '#abcdef');
  assert.deepStrictEqual(plain(inst.state.colorSavePopover), { x: 40, y: 60, hex: '#abcdef', name: 'Custom 2' });
  assert.strictEqual(inst.state.colorPopOpen, false);
  assert.strictEqual(inst.state.barColorOpen, false);
});

test('openColorSavePopover ignores non-hex values', () => {
  const { inst } = newEditor();
  inst.openColorSavePopover(evt({ clientX: 0, clientY: 0 }), 'coral');
  assert.strictEqual(inst.state.colorSavePopover, null);
});

// commitColorSave / cancelColorSave
test('commitColorSave promotes the popover color with its edited name', () => {
  const { inst, storage } = newEditor({ customColors: [] });
  inst.setState({ colorSavePopover: { x: 0, y: 0, hex: '#abcdef', name: 'Sunset' } });
  inst.commitColorSave();
  assert.deepStrictEqual(plain(inst.state.customColors), [{ hex: '#abcdef', name: 'Sunset' }]);
  assert.strictEqual(inst.state.colorSavePopover, null);
  assert.deepStrictEqual(JSON.parse(storage.getItem('brickwork.customColors')), [{ hex: '#abcdef', name: 'Sunset' }]);
});

test('commitColorSave falls back to a default name when the name is blank', () => {
  const { inst } = newEditor({ customColors: [] });
  inst.setState({ colorSavePopover: { x: 0, y: 0, hex: '#abcdef', name: '   ' } });
  inst.commitColorSave();
  assert.strictEqual(inst.state.customColors[0].name, 'Custom 1');
});

test('cancelColorSave closes the popover without saving', () => {
  const { inst } = newEditor({ customColors: [] });
  inst.setState({ colorSavePopover: { x: 0, y: 0, hex: '#abcdef', name: 'X' } });
  inst.cancelColorSave();
  assert.strictEqual(inst.state.colorSavePopover, null);
  assert.strictEqual(inst.state.customColors.length, 0);
});

// applySuggestedColor / applySuggestedPlateColor — left-click-to-promote
test('applySuggestedColor applies to the selection and promotes into the library', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' })], selIds: ['tx1'], customColors: [], suggestedColors: [{ hex: '#abcdef', name: 'Fresh' }] });
  inst.applySuggestedColor({ hex: '#abcdef', name: 'Fresh' });
  assert.strictEqual(inst.state.tiles[0].color, '#abcdef');
  assert.deepStrictEqual(plain(inst.state.customColors), [{ hex: '#abcdef', name: 'Fresh' }]);
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});

test('applySuggestedPlateColor sets the plate color and promotes into the library', () => {
  const { inst } = newEditor({ customColors: [], suggestedColors: [{ hex: '#abcdef', name: 'Fresh' }] });
  inst.applySuggestedPlateColor({ hex: '#abcdef', name: 'Fresh' });
  assert.strictEqual(inst.state.plateColor, '#abcdef');
  assert.deepStrictEqual(plain(inst.state.customColors), [{ hex: '#abcdef', name: 'Fresh' }]);
});

// suggestedColors must not leak across projects/documents
test('openProject clears any stale suggestedColors from a previously opened file', () => {
  const { inst } = newEditor({ suggestedColors: [{ hex: '#abcdef', name: 'Stale' }] });
  inst._projects = [{ id: 'p1', name: 'P', doc: { tiles: [], groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false } }];
  inst.openProject('p1');
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});

test('backToGallery clears suggestedColors', () => {
  const { inst } = newEditor({ suggestedColors: [{ hex: '#abcdef', name: 'Stale' }], currentId: null });
  inst._projects = [];
  inst.backToGallery();
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});

test('newDoc clears suggestedColors', () => {
  const { inst } = newEditor({ suggestedColors: [{ hex: '#abcdef', name: 'Stale' }] });
  inst.newDoc();
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});

test('applyTemplate clears suggestedColors', () => {
  const { inst } = newEditor({
    suggestedColors: [{ hex: '#abcdef', name: 'Stale' }],
    templates: [{ id: 't1', name: 'T', doc: { tiles: [], groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false } }],
  });
  inst.applyTemplate('t1');
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});
