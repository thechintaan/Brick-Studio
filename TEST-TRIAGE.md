# Characterization test triage

Tests were written to every behavior in [INTENDED.md](INTENDED.md) and run against
the current code **with zero app changes**. Each intended behavior resolves to one of:

- **PASS** — code matches intent; the test pins it.
- **BUG** — code diverges from intent. The app was **not** changed; the test is kept as a
  `skip` annotated with the bug id, and the divergence is listed below (cross-referenced to
  `AS-BUILT.md §9`).
- **TEST-INFRA** — the *test/harness* (not the app, not the intent) was initially wrong; I
  corrected the test infrastructure. Listed for transparency.

**Result:** unit layer **48 pass / 0 fail / 8 skip**; browser layer 5 active + 2 skip.
No app code was modified to make anything pass.

Run: `npm test` (unit). Browser: `npm i && npx playwright install chromium && npm run test:browser`.

---

## PASS — characterized (code matches intent)

| ID | Behavior | Layer |
|----|----------|-------|
| INT-DATA-2 | footprint swaps w/h at 90/270 for non-square parts | unit |
| INT-DATA-3 | overlap = footprint intersection, not edge-touch | unit |
| INT-DATA-4 | serializeDoc key set + applyDoc round-trip | unit |
| INT-DATA-5 | 16 parts, valid shapes/labels/dims | unit |
| INT-DATA-6 | 9 palette colors, valid hex | unit |
| INT-DATA-7 | colorHex / colorName resolution + hex passthrough | unit |
| INT-NORM-1 | normalizeDoc keeps full-form tiles | unit |
| INT-NORM-2 | normalizeDoc converts compact `{p,c,r,g}` → full | unit |
| INT-NORM-3 | unknown part tolerated (no throw), falls back to 1×1 | unit |
| INT-PLACE-1 | place adds current shape/color, selects it | unit |
| INT-PLACE-2 | placement past the edge is rejected | unit |
| INT-PLACE-3 | placement evicts an overlapped unlocked tile | unit |
| INT-PLACE-4 | locked tile survives placement/erase | unit |
| INT-PLACE-5 | eraser removes the tile at the cell | unit |
| INT-PLACE-7 | empty hint shows only at 0 tiles | browser |
| INT-SEL-1 | rotate cycles +90 | unit |
| INT-SEL-2 | flip H/V remap rotation | unit |
| INT-SEL-3 | duplicate offsets +1,+1, fresh ids + group id | unit |
| INT-SEL-4 | set color applies to selection + place default | unit |
| INT-SEL-5 | arrow-move clamps; off-plate is a no-op | unit |
| INT-SEL-6 | delete removes selected tiles | unit |
| INT-SEL-7 | selectAll skips hidden + locked | unit |
| INT-SEL-8 | custom color dedupes by hex, persists, applies | unit |
| INT-GROUP-1 | group creates record; ungroup removes it | unit |
| INT-GROUP-3 | rotate-group repositions + clamps onto plate | unit |
| INT-GROUP-4 | replace-color affects only matching color | unit |
| INT-GROUP-5 | group hide/lock toggles set all members | unit |
| INT-DOC-1 | setSize clamps 4..64 | unit |
| INT-DOC-3 | plate color / studs / grid live in the doc | unit |
| INT-UNDO-1 | place is undoable + redoable | unit |
| INT-UNDO-3 | history capped at 120; reset on open | unit |
| INT-UNDO-4 | a new action clears redo | unit |
| INT-PERSIST-1 | persist writes to localStorage | unit |
| INT-PERSIST-2 | legacy `brickwork.doc` migrates | unit |
| INT-PERSIST-3 | create/duplicate/rename semantics | unit |
| INT-PERSIST-4 | delete is confirmed (unit: confirm stub; browser: dialog) | unit + browser |
| INT-PERSIST-5 | quota failure → `storageFull`, clears on success | unit |
| INT-PERSIST-6 | opening a compact-tile project heals it | unit |
| INT-IO-1 | export `.brickwork` = compact tiles + metadata | unit |
| INT-IO-2 | export→open round-trip is loss-free | unit |
| INT-IO-3 | restore merges without overwriting | unit |
| INT-IO-4 | restore normalizes compact → full (no corruption) | unit |
| INT-IO-5 | open rejects a library backup, keeps the canvas | unit |
| INT-IO-6 | backup-all bundles projects+colors+templates | unit |
| INT-KEYS-1 | V/P/E + Esc | unit |
| INT-KEYS-2 | R rotates, Delete removes (tile selection) | unit |
| INT-KEYS-4 | unhandled ⌘ chords don't mutate (unit + browser) | unit + browser |
| INT-KEYS-5a | shortcuts inert while typing in an input | unit |
| INT-GALLERY-1 | relTime thresholds | unit |
| INT-RENDER-1 | runtime boots over http, no literal `{{ }}` | browser |
| INT-RENDER-2 | opened mosaic renders true shapes/colors | browser |

## BUG — code diverges from intent (app left unchanged; test kept as annotated skip)

| ID | Intended | Actual | AS-BUILT |
|----|----------|--------|----------|
| INT-PLACE-6 | no tile ends up off-plate after any op | rotate / plate-resize / shape-swap don't clamp — tiles hang off the plate, stay in the doc, count in exports | §9-5 |
| INT-DOC-2 | shrinking the plate removes/repositions out-of-bounds tiles | tiles keep coords and render off the plate | §9-5 |
| INT-GROUP-2 | deleting all of a group's tiles removes the empty group record | deleting via a *tile* selection leaves an orphan group in the layers list | §9-14 |
| INT-UNDO-2 | z-order + layer eye/lock toggles are undoable | bring-forward/send-backward and per-tile/per-group eye/lock skip `pushHistory`; ⌘Z can't revert them | §9-7 |
| INT-IO-7 | BOM counts the visible pieces a builder places | `bom()` counts hidden tiles too; the parts list can disagree with the picture | §9-4 |
| INT-IO-8 | PNG caption states the true resolution / real options | caption says `studs×64` + "transparent background available"; export is `studs×80` and always opaque | §9-3 |
| INT-KEYS-3 | Delete/R act on a group selection | gated behind `selIds.length`; a group selection is ignored (only toolbar buttons work) | §9-8 |
| INT-KEYS-5b | shortcuts inert in the gallery view | `onKey` ignores `state.view`; editor shortcuts still fire on the hidden last-opened doc | §9-20 |
| INT-RENDER-3 | grid is WYSIWYG in exports (or documented screen-only) | grid drawn only in the DOM, never in thumbnails/preview/PNG. *Borderline:* AS-BUILT documents it, so this is "documented screen-only", the weaker of the two intents | §9-21 |
| INT-RENDER-4 | no dead affordances (Share works or is absent) | Share button has no `onClick`; three collaborator avatars + "+3" are decoration in a single-user app (verified: `onClick` is undefined) | §9-1 |

## TEST-INFRA — the harness was initially wrong (app untouched)

These are not app bugs and not intent errors — my first test scaffolding was wrong and I fixed
the *tests*, per the rule (never the app):

- **id collision** — fixtures used `id:'tx1'` while the harness left `_id=0`, so `nextId()`
  regenerated `tx1` and collided (broke INT-PLACE-4 erase, INT-SEL-3 dup ids). Fix: the harness
  now derives `_id` from the seeded tiles, exactly as `openProject` does. Not an app change.
- **cross-realm equality** — objects created inside the `vm` sandbox have a different realm
  prototype, so `deepStrictEqual` reported "same structure but not reference-equal"
  (INT-DATA-2, INT-KEYS-1, INT-NORM-3, INT-PLACE-1). Fix: a `plain()` helper JSON-normalizes the
  value into the test realm before comparison.

## Notes on two borderline BUGs (your call, not clear-cut defects)

- **INT-IO-7 (BOM counts hidden).** Whether the parts list should include hidden tiles is a
  product decision. Testing to "what a builder places" made it a BUG; if the intent is "all
  pieces you designed, visible or not", the current behavior is correct and this reclassifies to
  a WRONG-TEST. Flagging for you to decide.
- **INT-RENDER-3 (grid screen-only).** INTENDED allowed "…or documented as screen-only", which
  AS-BUILT does. Kept as a (minor) BUG on WYSIWYG grounds; downgrade to acceptable if you're
  happy with it being documented-only.
