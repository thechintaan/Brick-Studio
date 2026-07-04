# Brick Studio — characterization tests

Two layers, both driving the **real** app (the `class Component` inside
`Brick Studio.dc.html`) with **zero changes to app code**.

- **Unit** (`tests/unit/`) — loads the component class in Node with browser shims
  (`tests/harness.js`) and exercises pure/logic behavior. Fast, no browser.
- **Browser** (`tests/browser/`) — Playwright drives the running app for
  render/interaction behaviors that can't be unit-tested.

Every test id maps to a behavior in [`../INTENDED.md`](../INTENDED.md); outcomes
(PASS / BUG / TEST-INFRA) are in [`../TEST-TRIAGE.md`](../TEST-TRIAGE.md).

## Run

```bash
# unit layer — no install needed (uses Node's built-in test runner)
npm test

# browser layer — one-time setup, then run
npm install
npx playwright install chromium
npm run test:browser
```

## Conventions

- Tests are named by intent id, e.g. `INT-PLACE-3`.
- A behavior where the code diverges from intent is a **BUG**: kept as
  `test('…', { skip: 'BUG §9-x …' }, …)` so the suite stays green while the
  divergence stays visible. Never change app code to make a test pass — if a test
  can't pass without an app change, it's either a wrong test (fix the test) or a
  bug (skip + record in TEST-TRIAGE.md).
- The harness never patches app behavior; it only shims browser APIs
  (React/canvas/localStorage/FileReader) enough to run the logic.
