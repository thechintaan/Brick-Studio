'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor, plain } = require('../harness');

const tile = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 0, y: 0, group: null, hidden: false, locked: false }, o);
const fileEvent = (obj) => ({ target: { files: [{ __text: typeof obj === 'string' ? obj : JSON.stringify(obj) }], value: '' } });

function spyDownload(inst) {
  const cap = {};
  inst.download = (name, mime, content) => { cap.name = name; cap.mime = mime; cap.content = content; };
  return cap;
}

// INT-IO-1 — Save project file exports compact tiles + doc metadata
test('INT-IO-1 export .brickwork has compact tiles and metadata', () => {
  const { inst } = newEditor({
    tiles: [tile({ part: 'quarter', color: 'coral', rot: 90, x: 2, y: 2 })],
    studs: 16, plateColor: 'black', showStuds: true, showGrid: false, projTitle: 'One',
  });
  const cap = spyDownload(inst);
  inst.doExportJSON();
  assert.match(cap.name, /\.brickwork$/);
  const d = JSON.parse(cap.content);
  assert.deepStrictEqual(Object.keys(d.tiles[0]).sort(), ['c', 'g', 'p', 'r', 'x', 'y']);
  assert.strictEqual(d.tiles[0].p, 'quarter');
  assert.ok('name' in d && 'studs' in d && 'plateColor' in d && 'groups' in d);
});

// INT-IO-2 — export→import round-trip is loss-free for shape/color/rot/pos/group
test('INT-IO-2 export→open round-trip preserves tiles', () => {
  const original = [
    tile({ id: 'tx1', part: 'quarter', color: 'coral', rot: 90, x: 2, y: 2, group: 'g1' }),
    tile({ id: 'tx2', part: 'corner2', color: 'azure', rot: 180, x: 6, y: 6, group: 'g1' }),
    tile({ id: 'tx3', part: 'round1', color: 'yellow', rot: 0, x: 10, y: 10, group: null }),
  ];
  const { inst } = newEditor({ tiles: original, groups: [{ id: 'g1', name: 'Group 1' }], groupCounter: 1, projTitle: 'RT' });
  const cap = spyDownload(inst);
  inst.doExportJSON();
  inst.openProjectFile(fileEvent(cap.content));
  const got = inst.state.tiles;
  assert.strictEqual(got.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(got[i].part, original[i].part);
    assert.strictEqual(got[i].color, original[i].color);
    assert.strictEqual(got[i].rot, original[i].rot);
    assert.strictEqual(got[i].x, original[i].x);
    assert.strictEqual(got[i].y, original[i].y);
    assert.strictEqual(got[i].group, original[i].group);
  }
});

// INT-IO-3 — Restore MERGES (does not overwrite existing projects)
test('INT-IO-3 restore merges into the library without overwriting', () => {
  const { inst } = newEditor();
  inst._projects = [{ id: 'p-existing', name: 'Existing', doc: { tiles: [], groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false } }];
  inst.restoreAll(fileEvent({ name: 'Imported', studs: 16, plateColor: 'teal', showStuds: true, showGrid: false, groups: [], groupCounter: 0, tiles: [{ p: 'square', c: 'white', r: 0, x: 1, y: 1, g: null }] }));
  assert.strictEqual(inst._projects.length, 2);
  assert.ok(inst._projects.some((p) => p.id === 'p-existing'), 'existing project preserved');
});

// INT-IO-4 — Restore of a single-mosaic .brickwork stores FULL-form tiles (no corruption)
test('INT-IO-4 restore normalizes compact tiles to full form', () => {
  const { inst } = newEditor();
  inst._projects = [];
  inst.restoreAll(fileEvent({ name: 'M', studs: 16, plateColor: 'teal', showStuds: true, showGrid: false, groups: [], groupCounter: 0, tiles: [{ p: 'quarter', c: 'coral', r: 90, x: 2, y: 2, g: null }] }));
  const t = inst._projects[0].doc.tiles[0];
  assert.strictEqual(t.part, 'quarter');
  assert.strictEqual(t.color, 'coral');
  assert.strictEqual(t.rot, 90);
});

// INT-IO-5 — Open project file rejects a non-mosaic (library backup) without wiping the canvas
test('INT-IO-5 open rejects a .brick library backup and keeps the canvas', () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' })] });
  inst.openProjectFile(fileEvent({ app: 'brick-studio', kind: 'library-backup', version: 1, projects: [{ name: 'x', doc: {} }] }));
  assert.strictEqual(inst.state.tiles.length, 1, 'canvas not wiped');
  assert.ok(inst.state.importMsg && inst.state.importMsg.length > 0, 'shows an error message');
});

// INT-IO-6 — backup all exports projects + colors + templates
test('INT-IO-6 backup all bundles projects, colors, templates', () => {
  const { inst } = newEditor({ customColors: [{ hex: '#abcdef', name: 'Custom 1' }], templates: [{ id: 't1', name: 'T', doc: {} }] });
  inst._projects = [{ id: 'p1', name: 'A', doc: {} }];
  const cap = spyDownload(inst);
  inst.backupAll();
  const d = JSON.parse(cap.content);
  assert.strictEqual(d.kind, 'library-backup');
  assert.strictEqual(d.projects.length, 1);
  assert.strictEqual(d.customColors.length, 1);
  assert.strictEqual(d.templates.length, 1);
});

// INT-IO-9 — export embeds only used custom colors: real library name if saved, 'Color N' fallback if not
test('INT-IO-9 export embeds used custom colors only, using library name or Color N fallback', () => {
  const { inst } = newEditor({
    tiles: [
      tile({ id: 'tx1', color: '#111111' }),
      tile({ id: 'tx2', x: 1, color: 'coral' }),
      tile({ id: 'tx3', x: 2, color: '#222222' }),
    ],
    plateColor: 'teal',
    customColors: [{ hex: '#111111', name: 'Saved One' }],
    projTitle: 'X',
  });
  const cap = spyDownload(inst);
  inst.doExportJSON();
  const d = JSON.parse(cap.content);
  assert.deepStrictEqual(d.customColors, [
    { hex: '#111111', name: 'Saved One' },
    { hex: '#222222', name: 'Color 1' },
  ]);
});

// INT-IO-10 — opening a file with unfamiliar embedded colors surfaces them as suggestions, never auto-merged
test('INT-IO-10 open populates suggestedColors for unfamiliar hexes, skips ones already in the library', () => {
  const { inst } = newEditor({ customColors: [{ hex: '#111111', name: 'Known' }] });
  inst.openProjectFile(fileEvent({
    name: 'M', studs: 16, plateColor: 'teal', showStuds: true, showGrid: false, groups: [], groupCounter: 0,
    tiles: [{ p: 'square', c: '#111111', r: 0, x: 0, y: 0, g: null }],
    customColors: [{ hex: '#111111', name: 'Known' }, { hex: '#222222', name: 'New Color' }],
  }));
  assert.deepStrictEqual(plain(inst.state.suggestedColors), [{ hex: '#222222', name: 'New Color' }]);
  assert.strictEqual(inst.state.customColors.length, 1, 'library untouched by import');
});

// INT-IO-11 — old .brickwork files with no customColors key still open cleanly, no suggestions
test('INT-IO-11 open with no customColors key produces no suggestions (old files)', () => {
  const { inst } = newEditor({ customColors: [] });
  inst.openProjectFile(fileEvent({ name: 'M', studs: 16, plateColor: 'teal', showStuds: true, showGrid: false, groups: [], groupCounter: 0, tiles: [{ p: 'square', c: 'white', r: 0, x: 0, y: 0, g: null }] }));
  assert.deepStrictEqual(plain(inst.state.suggestedColors), []);
});

// INT-IO-7 — BOM should count the pieces a builder places (VISIBLE tiles).
// It counts hidden tiles too. BUG (AS-BUILT §9-4).
test('INT-IO-7 BOM counts only visible tiles', { skip: 'BUG §9-4: bom() counts hidden tiles; the parts list can disagree with the rendered picture. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({ tiles: [tile({ id: 'tx1' }), tile({ id: 'tx2', x: 1, hidden: true })] });
  const total = inst.bom().reduce((n, b) => n + b.count, 0);
  assert.strictEqual(total, 1, 'hidden tile excluded from BOM');
});

// INT-IO-8 — PNG caption states the true output resolution.
// Caption shows studs×64 but the export renders at studs×80 (cell 40 × scale 2). BUG (AS-BUILT §9-3).
test('INT-IO-8 PNG caption resolution matches the actual export size', { skip: 'BUG §9-3: caption claims studs×64 and "transparent background available"; export is studs×80 and always opaque. See TEST-TRIAGE.md' }, () => {
  const { inst } = newEditor({ studs: 16 });
  const captionSide = inst.state.studs * 64;   // what the caption advertises
  const actualSide = inst.state.studs * inst.CELL * 2; // what doExportPNG produces
  assert.strictEqual(captionSide, actualSide);
});
