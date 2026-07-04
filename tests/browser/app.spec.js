'use strict';
// Browser characterization layer — drives the real app in a headless browser.
// Run with: npm run test:browser  (after `npm i` and `npx playwright install chromium`).
//
// These assert the INTENDED behaviors that can only be seen through the runtime
// (render, keyboard end-to-end, confirm dialogs, dead affordances). Known
// divergences are `test.skip(... 'BUG §9-x')`, mirroring the unit layer.

const { test, expect } = require('@playwright/test');

const APP = '/Brick%20Studio.dc.html';

// seed localStorage before the app boots, then load the app
async function boot(page, projects) {
  await page.addInitScript((projs) => {
    localStorage.clear();
    if (projs) localStorage.setItem('brickwork.projects', JSON.stringify(projs));
  }, projects || null);
  await page.goto(APP);
  await page.waitForFunction(() => typeof window.React !== 'undefined' && !document.body.innerText.includes('{{'));
}

const fullDoc = (tiles) => ({ tiles, groups: [], groupCounter: 0, studs: 16, plateColor: 'teal', showStuds: true, showGrid: false });
const T = (o) => Object.assign({ id: 'tx1', part: 'square', color: 'white', rot: 0, x: 2, y: 2, group: null, hidden: false, locked: false }, o);

// INT-RENDER-1 — runtime boots over http, no literal {{ }} left
test('INT-RENDER-1 runtime boots and replaces the template', async ({ page }) => {
  await boot(page);
  await expect(page.locator('body')).not.toContainText('{{');
  expect(await page.evaluate(() => typeof window.React)).not.toBe('undefined');
});

// INT-PLACE-7 — empty-state hint shows only when there are no tiles
test('INT-PLACE-7 empty hint appears for an empty mosaic', async ({ page }) => {
  await boot(page, [{ id: 'p1', name: 'Empty', doc: fullDoc([]), thumb: '', updatedAt: Date.now() }]);
  await page.locator('img[alt="Empty"], [style*="cursor:pointer"]').first().click();
  await expect(page.locator('body')).toContainText('lay your first tile');
});

// INT-RENDER-2 — a restored/opened mosaic renders tiles with their true shape/color
test('INT-RENDER-2 opened mosaic renders the right number of tiles', async ({ page }) => {
  await boot(page, [{ id: 'p1', name: 'Three', doc: fullDoc([
    T({ id: 'tx1', part: 'quarter', color: 'coral', x: 2, y: 2 }),
    T({ id: 'tx2', part: 'corner2', color: 'azure', x: 6, y: 6 }),
    T({ id: 'tx3', part: 'round1', color: 'yellow', x: 10, y: 10 }),
  ]), thumb: '', updatedAt: Date.now() }]);
  await page.locator('img[alt="Three"]').click();
  const count = await page.locator('[data-plate] div[style*="drop-shadow"]').count();
  expect(count).toBe(3);
  // layer labels reflect the true shapes
  await expect(page.locator('body')).toContainText('¼-circle');
  await expect(page.locator('body')).toContainText('2×2 corner');
});

// INT-PERSIST-4 — deleting a project asks for confirmation (dialog), cancel keeps it
test('INT-PERSIST-4 delete project is guarded by a confirm dialog', async ({ page }) => {
  await boot(page, [{ id: 'p1', name: 'Keeper', doc: fullDoc([]), thumb: '', updatedAt: Date.now() }]);
  page.once('dialog', (d) => d.dismiss()); // cancel
  await page.locator('button[title="Delete"]').first().click();
  await expect(page.locator('body')).toContainText('Keeper'); // still there
});

// INT-KEYS-4 — an unhandled browser chord (⌘C) does not mutate the mosaic (end-to-end)
test('INT-KEYS-4 Cmd+C does not change the selected tile', async ({ page }) => {
  await boot(page, [{ id: 'p1', name: 'One', doc: fullDoc([T({ id: 'tx1', part: 'square' })]), thumb: '', updatedAt: Date.now() }]);
  await page.locator('img[alt="One"]').click();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('brickwork.projects'))[0].doc.tiles[0].part);
  await page.keyboard.press('Meta+c');
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('brickwork.projects'))[0].doc.tiles[0].part);
  expect(after).toBe(before);
});

// ---- known divergences (BUG), kept as skips mirroring the unit layer -------

// INT-RENDER-3 — grid should be WYSIWYG in exports. It is screen-only. BUG §9-21.
test.skip('INT-RENDER-3 show-grid appears in PNG export/thumbnail', async () => {
  // BUG §9-21: the stud grid is drawn only in the DOM, never in renderThumb/renderPreview/doExportPNG.
});

// INT-RENDER-4 — no dead affordances. The Share button has no handler and the
// collaborator avatars are decorative in a single-user app. BUG §9-1.
test.skip('INT-RENDER-4 Share button and collaborators are functional or absent', async () => {
  // BUG §9-1: Share has no onClick; the three avatars + "+3" are hardcoded decoration.
});
