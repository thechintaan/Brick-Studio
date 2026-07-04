// Playwright config for the browser characterization layer.
// The app must be served over http (its runtime re-fetches its own source and
// loads React from unpkg), so we boot a static server on :3210.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/browser',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:3210',
    // the app file has a space in its name; tests navigate to the encoded path
  },
  webServer: {
    command: 'npx serve . -p 3210 --no-clipboard',
    url: 'http://localhost:3210/index.html',
    reuseExistingServer: true,
    timeout: 30000,
  },
});
