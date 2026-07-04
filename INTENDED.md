# Brick Studio — INTENDED behavior

**Purpose.** This is a statement of what Brick Studio *should* do — the intended
contract, grounded in the app's own UI affordances (buttons, labels, tooltips,
captions) and the evident product intent of a LEGO-tile mosaic editor. It is
**not** a description of what the code currently does (that is `AS-BUILT.md`).

Each behavior has a stable id (e.g. `INT-PLACE-3`). The characterization test
suite references these ids. Every intended behavior is tagged with the layer
that tests it:

- **[unit]** — pure/logic behavior, tested in Node against the extracted component class.
- **[browser]** — render/interaction behavior, tested by driving the real app.

**Triage rule (per the task).** Tests are written to these intents and run against
the current code with **zero app changes**. For each behavior the outcome is one of:

- **PASS** — code matches intent; the test pins it (a true characterization test).
- **WRONG TEST** — the test mis-stated the intent; the intent line is corrected here
  and the test rewritten to pass.
- **BUG** — code genuinely diverges from this intent. The app is **not** changed;
  the divergence is recorded in `TEST-TRIAGE.md` (cross-referenced to `AS-BUILT.md §9`),
  and the test is kept as a `skip`/pending test annotated with the bug id.

The triage outcome for every id lives in `TEST-TRIAGE.md`.

---

## 1. Data model & serialization  `INT-DATA`

- **INT-DATA-1** [unit] A tile is an object `{id, part, color, rot, x, y, group, hidden, locked}`. `part` is a key of the 16-entry parts catalog; `color` is a palette id or a `#rrggbb` string; `rot ∈ {0,90,180,270}`; `x,y` are integer stud coordinates; `group` is a group id or `null`.
- **INT-DATA-2** [unit] `footprint(t)` returns the tile's occupied box `{x,y,w,h}` in studs. For a non-square part at `rot` 90 or 270, width and height swap; at 0/180 they do not.
- **INT-DATA-3** [unit] `overlap(a,b)` is true iff the two tiles' footprints intersect (edge-touching only is *not* overlap).
- **INT-DATA-4** [unit] `serializeDoc()` emits exactly `{tiles, groups, groupCounter, studs, plateColor, showStuds, showGrid}` and nothing else; it round-trips through `applyDoc()` to an equal document.
- **INT-DATA-5** [unit] The parts catalog has 16 entries; each has a real LEGO part number (`num`), a `label`, a `full` name, `w`, `h`, and a `shape` in `{square,round,quarter,half,stadium,corner}`.
- **INT-DATA-6** [unit] The built-in palette has 9 entries; each has an `id`, display `name`, `hex`, and LEGO color id (`lego`). Every hex is a valid `#rrggbb`.
- **INT-DATA-7** [unit] `colorHex(id)` returns the hex for a palette id, returns the input unchanged if it is already a `#hex`, and resolves a custom-color hex; `colorName(id)` returns the display name for a palette id.

## 2. Tiles catalog import normalization  `INT-NORM`

- **INT-NORM-1** [unit] `normalizeDoc(doc)` accepts tiles in the internal full form (`{part,color,rot,group}`) and returns them unchanged in meaning, with every tile carrying `part`, `color`, `rot`, `x`, `y`, `group`, `hidden`, `locked`, and an `id`.
- **INT-NORM-2** [unit] `normalizeDoc(doc)` accepts tiles in the compact export form (`{p,c,r,x,y,g}`) and converts them to full form: `p→part`, `c→color`, `r→rot` (missing ⇒ 0), `g→group` (missing ⇒ null), assigning a fresh id.
- **INT-NORM-3** [unit] A tile with an unrecognized `part` is tolerated by rendering/aggregation code — it never throws — and is treated as a safe fallback shape.

## 3. Placement & tools  `INT-PLACE`

- **INT-PLACE-1** [unit] Placing with the Place tool at an in-bounds cell adds one tile with the current shape/color/rotation at that cell and selects it.
- **INT-PLACE-2** [unit] A placement whose footprint would extend past the plate edge (`x+w>studs` or `y+h>studs`) is rejected — no tile is added.
- **INT-PLACE-3** [unit] Placing a tile onto cells occupied by an existing **unlocked** tile removes that overlapped tile (a stud holds one tile).
- **INT-PLACE-4** [unit] A **locked** tile is never removed or modified by placement, erase, drag, or delete.
- **INT-PLACE-5** [unit] The Eraser removes the top-most unlocked tile at the clicked cell and nothing else.
- **INT-PLACE-6** [unit] No tile may exist partly or wholly off the plate: after any operation (place, drag, duplicate, arrow-move, rotate, shape-swap, plate-resize) every tile's footprint is fully within `0..studs`.
- **INT-PLACE-7** [browser] The empty-state hint appears only when the mosaic has zero tiles.

## 4. Selection operations  `INT-SEL`

- **INT-SEL-1** [unit] Rotate turns the selected tile(s) by +90° each, cycling `0→90→180→270→0`.
- **INT-SEL-2** [unit] Flip H and Flip V remap a tile's rotation (H: `0↔90`, `180↔270`; V: `0↔270`, `90↔180`).
- **INT-SEL-3** [unit] Duplicate copies the selection offset by (+1,+1), clamped onto the plate, with fresh tile ids; duplicated grouped tiles receive a fresh group id.
- **INT-SEL-4** [unit] Setting shape/color/rotation on a selection applies to every selected tile and also updates the Place-tool default.
- **INT-SEL-5** [unit] Arrow-move shifts the selection by 1 stud (5 with Shift), clamped to the plate; a move that would leave the plate is a no-op.
- **INT-SEL-6** [unit] Delete removes the selected tiles (or, for a group selection, the whole group and its record).
- **INT-SEL-7** [unit] `selectAll` selects every tile that is neither hidden nor locked.
- **INT-SEL-8** [unit] Adding a custom color dedupes by hex, persists it, and applies it to the current selection.

## 5. Groups & layers  `INT-GROUP`

- **INT-GROUP-1** [unit] Grouping assigns the selected tiles a new group id and a `Group N` record; ungrouping clears members' group and deletes the record.
- **INT-GROUP-2** [unit] Deleting all of a group's tiles also removes the now-empty group record (no orphan groups linger in the layers list).
- **INT-GROUP-3** [unit] Rotate-group rotates the whole group about its bounding box (repositioning every member) and clamps the result fully onto the plate.
- **INT-GROUP-4** [unit] Replace-color-across-group recolors only the members whose current color equals the "from" color.
- **INT-GROUP-5** [unit] Group visibility/lock toggles set `hidden`/`locked` on all members.

## 6. Document / baseplate  `INT-DOC`

- **INT-DOC-1** [unit] Plate size is settable to any integer 4–64; out-of-range input is clamped; the presets are 8/16/24/32/48.
- **INT-DOC-2** [unit] Shrinking the plate must not leave tiles off the plate (consistent with INT-PLACE-6): tiles outside the new bounds are removed or repositioned onto the plate.
- **INT-DOC-3** [unit] Plate color, Show-studs, and Show-grid are document settings that persist with the mosaic.

## 7. Undo / redo  `INT-UNDO`

- **INT-UNDO-1** [unit] Every action that changes the document is undoable, and redoable after an undo.
- **INT-UNDO-2** [unit] The set of undoable actions includes: place, erase, move/drag, rotate, flip, duplicate, group, ungroup, recolor, plate size/color/display changes, template apply, file import, z-order (bring-forward/send-backward), and layer-panel eye/lock toggles.
- **INT-UNDO-3** [unit] Undo history is capped (does not grow without bound) and is reset when a project is opened.
- **INT-UNDO-4** [unit] A new action clears the redo stack.

## 8. Keyboard  `INT-KEYS`

- **INT-KEYS-1** [browser] Tool keys `V`/`P`/`E` switch tools; `Esc` clears selection and popovers.
- **INT-KEYS-2** [browser] `⌘A` select-all, `⌘G`/`⌘⇧G` group/ungroup, `⌘D` duplicate, `⌘Z`/`⌘⇧Z`/`⌘Y` undo/redo, arrows move (Shift ×5), Delete/Backspace delete, `R` rotate.
- **INT-KEYS-3** [browser] Delete and R operate on the current selection whether it is a set of tiles **or** a group.
- **INT-KEYS-4** [browser] A browser shortcut chord that is not a defined editor shortcut (e.g. ⌘C, ⌘R, ⌘S) is passed through to the browser and must not mutate the mosaic.
- **INT-KEYS-5** [browser] Keyboard shortcuts are inert while typing in a text input and while in the gallery view.

## 9. Persistence & projects  `INT-PERSIST`

- **INT-PERSIST-1** [unit] Projects, custom colors, and templates persist across reloads in localStorage under `brickwork.projects` / `brickwork.customColors` / `brickwork.templates`.
- **INT-PERSIST-2** [unit] A legacy single-document (`brickwork.doc`) is migrated into a first gallery project on first load.
- **INT-PERSIST-3** [unit] New project creates an "Untitled mosaic" (16×16) at the top of the gallery; duplicate inserts a "<name> copy" after the original; rename trims and keeps the old name if blank.
- **INT-PERSIST-4** [browser] Deleting a project or a saved design requires confirmation and cannot be triggered accidentally by a single stray click.
- **INT-PERSIST-5** [unit] When a localStorage write fails (quota), the app surfaces a visible warning rather than silently claiming the work is saved; the warning clears once a write succeeds.
- **INT-PERSIST-6** [unit] Opening a project loads a project whose stored tiles are already-corrupted compact form and heals them to full form.

## 10. Import / export  `INT-IO`

- **INT-IO-1** [unit] `Save project file` exports the current mosaic as `<slug>.brickwork` JSON with compact tiles `{p,c,r,x,y,g}` plus `name/studs/plateColor/showStuds/showGrid/groups/groupCounter`.
- **INT-IO-2** [unit] Export→import of a `.brickwork` is loss-free for tile shape, color, rotation, position, and grouping (a full round-trip yields an equivalent mosaic).
- **INT-IO-3** [unit] "Open project file" replaces the current mosaic; "Restore" merges files into the library with fresh ids, never overwriting existing projects.
- **INT-IO-4** [unit] Restore accepts three shapes — a full library backup, a bare projects array, and a single-mosaic export — and never corrupts tiles (restored tiles render with their true shape/color).
- **INT-IO-5** [unit] "Open project file" given a non-mosaic file (e.g. a `.brick` library backup with no top-level tiles) rejects it with a message and does **not** wipe the current canvas.
- **INT-IO-6** [unit] `backup all` exports every project plus custom colors and templates as a `.brick` library backup.
- **INT-IO-7** [unit] The parts list (BOM) aggregates tiles by part+color, sorted by count descending, using real LEGO part numbers; it counts the pieces a builder would actually place — i.e. **visible** tiles.
- **INT-IO-8** [unit] The PNG export caption states the true output resolution and only advertises options the export actually provides.

## 11. Rendering  `INT-RENDER`

- **INT-RENDER-1** [browser] The runtime boots when served over http and replaces the raw template with rendered output (no literal `{{ }}` visible).
- **INT-RENDER-2** [browser] Gallery thumbnails and the editor render each tile with its true shape and color.
- **INT-RENDER-3** [browser] Show-grid, when on, appears in exports/thumbnails the same as on screen (WYSIWYG), or is documented as screen-only.
- **INT-RENDER-4** [browser] The three top-bar collaborator avatars / Share button imply collaboration; in a single-user app either they function or they are absent (no dead affordances).

## 12. Gallery meta  `INT-GALLERY`

- **INT-GALLERY-1** [unit] `relTime(ts)` renders "just now" / "N min ago" / "Nh ago" / "N days ago" / a date, at the right thresholds.
- **INT-GALLERY-2** [unit] The project count label agrees with the number of projects ("1 project" vs "N projects").
