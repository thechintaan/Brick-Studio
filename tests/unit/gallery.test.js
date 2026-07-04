'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { newEditor } = require('../harness');

// INT-GALLERY-1 — relTime thresholds
test('INT-GALLERY-1 relTime renders the right relative labels', () => {
  const { inst } = newEditor();
  const now = Date.now();
  assert.strictEqual(inst.relTime(0), 'just now');            // falsy ts
  assert.strictEqual(inst.relTime(now - 5 * 1000), 'just now'); // < 60s
  assert.strictEqual(inst.relTime(now - 5 * 60 * 1000), '5 min ago');
  assert.strictEqual(inst.relTime(now - 3 * 60 * 60 * 1000), '3h ago');
  assert.strictEqual(inst.relTime(now - 1 * 24 * 60 * 60 * 1000), '1 day ago');
  assert.strictEqual(inst.relTime(now - 3 * 24 * 60 * 60 * 1000), '3 days ago');
  // older than a week -> a date string (not one of the relative forms)
  const old = inst.relTime(now - 30 * 24 * 60 * 60 * 1000);
  assert.doesNotMatch(old, /ago|just now/);
});
