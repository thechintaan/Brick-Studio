# Brick Studio — AS-BUILT

**Codebase:** `Vibe Coded/Brick-Studio` (git-tracked, deployed to Vercel as a static site)
**Documented:** 2026-07-03, from source at commit `4d95938`; independently re-verified against the source the same day (flags §9-19…21 added in that pass). Several fixes have since landed on top of `4d95938` in the working tree, each noted inline at its flag: §9-19 keyboard-modifier bug fixed; single-letter shape-swap shortcuts removed (§9-22); destructive delete now confirmed (§9-6); "Open project file" no longer wipes the canvas on a library backup (§9-9); localStorage quota failures now surface a warning banner (§9-10); an unknown tile part no longer crashes the app (§9-23); and restoring a `.brickwork` no longer corrupts its tiles, with existing corrupted projects self-healing on load (§9-24).
**Method:** every source file was read in full — [Brick Studio.dc.html](Brick%20Studio.dc.html) (1,171 lines: template + component class), [support.js](support.js) (generated dc-runtime), [index.html](index.html), [vercel.json](vercel.json), plus the sample `.brickwork` files. This describes what the code *does*, not what it appears intended to do. All ambiguous/dead/contradictory findings are collected in §9.

---

## 1. What the product is

A **browser-based LEGO®-tile mosaic editor**. You design flat tile mosaics on a studded baseplate (4×4 to 64×64 studs) using 16 real LEGO tile shapes and a 9-color LEGO-mapped palette, with a Figma-style editor: layers panel, marquee/group selection, drag/rotate/flip, undo/redo, keyboard shortcuts. Multiple mosaics live in a local project gallery. Exports: a PNG render, a parts list (BOM) with real LEGO part numbers as CSV, a step-by-step build guide (on screen only), and an editable `.brickwork` project file.

**Everything is client-side.** There is no server, no login, no database. All persistence is the browser's `localStorage` plus files the user explicitly downloads/opens. Each visitor to the deployed site has their own private library.

**Architecture:** a single self-contained "DC" app. `Brick Studio.dc.html` holds an HTML template inside `<x-dc>` (using `{{ binding }}`, `<sc-if>`, `<sc-for>` micro-syntax) and one `class Component extends DCLogic` inside a `<script type="text/x-dc">`. `support.js` is a **generated runtime** (header: "GENERATED from dc-runtime/src/*.ts — do not edit") that loads React 18.3.1 UMD from unpkg at runtime, parses the template, evaluates the class, and renders it. `index.html` just redirects the root URL to `Brick Studio.dc.html`. There is no build step, no package.json, no tests.

---

## 2. Views and their states

The app is one React component with a `view` switch: **gallery** (default on load) or **editor**. Plus one modal (**Export**) and several transient popovers.

### 2.1 Project gallery (`view: 'gallery'`, full-screen overlay)
- Header: logo/name; a transient green **backup notice** chip (flashes 2.6 s after backup/restore, e.g. "Backup downloaded", "Restored 3 mosaics", "Unrecognized file", "Could not read file"); **Restore** (file input: `.brick`/`.brickwork`/`.json`); **Back up all** (downloads `brick-studio-backup-YYYY-MM-DD.brick`); **New project**.
- Body: "Your mosaics" + count ("N projects"); helper copy; card grid:
  - A dashed **New project** card (same action as header button).
  - One card per project: canvas-rendered PNG thumbnail on the plate color, name (or an inline rename input — Enter commits, Esc cancels, blur commits), meta ("16×16 · 42 tiles"), relative edit time ("just now" / "N min ago" / "Nh ago" / "N days ago" / date), and hover actions **Rename / Duplicate / Delete**. **Delete is immediate — no confirmation and no undo** (§9-6).
- Empty state: only the New-project card (no dedicated copy).

### 2.2 Editor (`view: 'editor'`)

**Top bar:** logo button and a "Projects" button (both save-with-thumbnail then return to gallery); project title (click → inline rename input, Enter/blur commits, Esc cancels) + plate label ("16×16 studs"); then on the right: **three fake collaborator avatars and a "+3" badge (pure decoration — there are no accounts or collaboration)** and a **Share button with no click handler — it does nothing** (§9-1); **Export** (opens the export sheet).

**Left — Layers panel** (collapsible to a 46 px rail; state is transient):
- Header: Group (⌘G) / Ungroup (⌘⇧G) buttons, collapse.
- Rows built each render: a **Baseplate** row (click = deselect all; its eye/lock icons are decorative no-ops), a **Tiles** folder (expand/collapse, tile count), then each group (color chip from its first tile, count, duplicate/eye/lock actions, expandable) and each ungrouped tile (shape chip, part label, eye = hide, lock = lock). Shift-click toggles group/tile membership in the selection.
- **Only the first 8 tiles of an expanded group are listed, with no "…more" indicator** (§9-13). Drag-handle dots are drawn on every row but **rows are not draggable** — no drag-reorder exists (§9-13).

**Center — Canvas:** dotted background; the plate is a colored rounded square scaled by zoom, with stud bumps (toggleable) and an optional stud grid. Tile divs are absolutely positioned with CSS shapes (border-radius / clip-path / mask for quarter, half, stadium, corner shapes) and a matte-plastic look. Overlays: per-tile selection outlines, dashed multi-select bounding box, corner handles + rotate handle (single tile only; drag rotates in 90° snaps, click = +90°), dashed group box, marquee rectangle, a dark floating toolbar above the selection (color popover / shape-swap popover for single tile / rotate / duplicate / group (multi only) / delete), a dark group toolbar (rotate / duplicate / ungroup / delete), and a right-click context menu (Duplicate ⌘D, Copy ⌘C *or* Group ⌘G, Bring forward, Send backward, Lock, Hide, Delete). Empty state: hint text ("Pick **Place** below and click a stud…") when the mosaic has zero tiles.

**Bottom center — floating tool bar:** Move (V) / Place (P) / Eraser (E) tool buttons; current tile color (popover with 9 built-in + custom colors + a native color-input "add custom color"); current tile shape (popover listing all 16 parts with their single-key shortcuts).

**Bottom right — zoom pill:** −/+ (0.3–2.0 in 0.1 steps), percentage, zoom-to-fit (fit clamps to 0.3–1.4 and also runs on mount, resize, panel collapse, plate-size change).

**Right — Properties panel** (collapsible; transient state) with four mutually exclusive modes chosen by selection type:
1. **Tile** (single tile): shape grid (16 parts), color grid (+custom), rotation segment (0/90/180/270), Flip H / Flip V, X/Y stud steppers, "Layer" picker (assign tile to a group or "Loose tiles").
2. **Multiple** (2+ tiles): count + distinct-color summary; set shape for all; set color for all; set rotation for all; Group / Duplicate / Delete buttons.
3. **Group**: name (read-only here), tile/color counts, Rotate group 90°, Ungroup, and "Replace color across group" (from-swatch → to-swatch, built-in palette only, Apply).
4. **Baseplate / document** (nothing selected): plate-size presets (8/16/24/32/48) + custom size input (4–64, Enter or Apply); plate color palette (built-in + custom with × remove) + native color picker + "Save current color"; **Saved designs** (name + Save stores the *entire current document* as a reusable template; list shows swatch, name, "16×16 · 42 tiles", apply-on-click, delete); Display toggles: Show studs, Show stud grid.

### 2.3 Export sheet (modal over the editor; Esc or Done closes)
Left rail: project name/plate label, four tabs, footer "N tiles · M unique parts". Tabs:
- **PNG render** — live canvas-rendered preview (260×260), **Download PNG** (`mosaic.png`, plate + visible tiles at 2× of the 40 px cell, i.e. an N×40×2 px square). Caption claims "{{studs×64}}px · transparent background available" — **both claims are false** (§9-3).
- **Parts list** — table of part+color rows (real LEGO part numbers, sorted by count) with **Download CSV** (`mosaic-bom.csv`: Part, LEGO Part No., Color, LEGO Color ID, Quantity). Empty state when no tiles. **Hidden tiles are counted** (§9-4).
- **Build guide** — step 1 "Snap together the N×N baseplate" + one step per BOM line, **capped at the top 7 part types with no indication more exist** (§9-13). Display only; not exportable.
- **Project file** — a green "Auto-saved in this browser" banner; **Save project file** (downloads `<slug>.brickwork` JSON); **Open project file** (imports a `.brickwork`/`.json` *into the current project*, replacing its contents — undoable); **Start new** (clears the current mosaic to an empty plate — undoable; it does *not* create a new gallery project).

---

## 3. Every user action and its actual effect

### Tools & placement
| Action | Effect |
|---|---|
| Place tool + click stud | Adds a tile (current shape/color/rotation) at that cell; **silently deletes any unlocked tile it overlaps** (locked tiles are kept and simply overlapped, §9-5); selects the new tile; undoable |
| Eraser + click tile | Deletes topmost unlocked tile at that cell; undoable |
| Move tool + click tile | Figma-style progressive selection: first click on a grouped tile selects the **group**; a second click (without dragging) drills into the individual tile |
| Move tool + drag tile/group | Moves the selection, snapped to studs, clamped to the plate; **no overlap check — tiles can be stacked on top of each other** (§9-5); undoable only if actually moved |
| Alt+drag | Duplicates the selection (deep-copies groups with fresh ids) and drags the copies; undoable |
| Shift+click tile | Toggles it in/out of the multi-selection |
| Drag on empty plate | Marquee select (Shift adds to existing selection); skips hidden/locked tiles |
| Click canvas background | Clears selection |
| Right-click on plate | Context menu (selects the tile under the cursor first if not already selected) |

### Selection operations (floating toolbars, properties, context menu)
| Action | Effect |
|---|---|
| Rotate (R / toolbar / rotate handle) | +90° per tile around its own anchor; **no plate-bounds clamping — a rotated 1×4 near an edge can hang off the plate** (§9-5) |
| Flip H / Flip V | Remaps rotation only (90↔0 / 270↔180 etc.) — correct for the quarter/half shapes it's aimed at |
| Duplicate (⌘D) | Copies selection offset (+1,+1), clamped; groups get fresh group ids |
| Group (⌘G) | Assigns selected tiles a new "Group N"; selects the group |
| Ungroup (⌘⇧G) | Clears members' group and deletes the group record |
| Rotate group 90° | True bounding-box rotation: repositions every member and rotates each tile, then clamps the whole group back onto the plate |
| Replace color across group | Recolors members matching the "from" color |
| Delete (⌫ / buttons) | Deletes selected tiles, or the whole group + its record |
| Set color / shape / rotation | Applies to selection **and** becomes the new Place-tool default |
| Add custom color | Native color picker; deduped by hex; persisted; immediately applied to selection |
| X/Y steppers, arrow keys (Shift = 5) | Move selection, clamped to plate |
| Context: Bring forward / Send backward | **Actually "bring to front" / "send to back"** (moves tiles to the end/start of the array), and **not undoable** (§9-7) |
| Context: Copy (labeled ⌘C) | **Does nothing but close the menu; no clipboard support exists anywhere** (§9-2) |
| Context: Lock / Hide | Sets `locked`/`hidden` on selection (hide also deselects); undoable |
| Layers: eye / lock per tile or group | Toggles visibility/lock; **not undoable** (§9-7) |

### Keyboard map (ignored while typing in inputs; Esc in export closes it)
`V`/`P`/`E` tools · `Esc` clear selection/popovers · `⌘A` select all (skips hidden+locked) · `⌘G`/`⌘⇧G` group/ungroup · `⌘D` duplicate · `⌘Z`/`⌘⇧Z`/`⌘Y` undo/redo · arrows (+Shift×5) move · `Delete`/`Backspace` delete · `R` rotate. **Delete and R work only for tile selections — with a *group* selected they do nothing** (the buttons work) (§9-8). Only ⌘A/G/D/Z/Y are editor combos; **every other ⌘/Ctrl chord returns early and passes through to the browser** (fix for the former §9-19 corruption bug). The listener is still live in the gallery view (§9-20). *(The old single-letter shape-swap shortcuts `S 2 4 O D 3 Q J H K T Y U C X L` were removed post-`4d95938` — see §9-22; shape is now changed only via the popovers/panels.)*

### Document / gallery / files
| Action | Effect |
|---|---|
| Plate size preset or custom (4–64) | Resizes the plate; tiles keep coordinates — **shrinking does not remove or move out-of-bounds tiles; they render hanging off the plate** (`overflow: visible`) (§9-5); undoable |
| Plate color / studs toggle / grid toggle | Document settings; undoable |
| Save design (template) | Snapshot of the whole current doc into `brickwork.templates` |
| Apply design | **Replaces the entire current document** with the template (size, color, tiles); single undo entry |
| New project | Creates "Untitled mosaic" (16×16, teal) at the top of the gallery and opens it |
| Open / rename / duplicate project | As expected; duplicate = "<name> copy" inserted after the original |
| Delete project | **Immediate, no confirm, no undo** (§9-6) |
| Back up all | Downloads a `.brick` JSON of *all* projects + custom colors + templates |
| Restore | Merges a `.brick` backup (or bare projects array, or single mosaic JSON) into the library with fresh ids; merges colors by hex, templates by name; never overwrites |
| Save project file | Downloads the current mosaic as `.brickwork` (compact tile keys `p,c,r,x,y,g`) |
| Open project file (export sheet) | Replaces the *current* mosaic content in place; accepts compact or verbose tile format; **feeding it a `.brick` library backup wipes the canvas to empty** (undoable) (§9-9) |
| Start new (export sheet) | Empties the current mosaic (not a new gallery project); undoable |

### Autosave
On every state change in the editor the document is serialized; if changed it is written to `localStorage` immediately, and a thumbnail re-render is debounced 700 ms. Returning to the gallery forces a final save + thumbnail. There is no "unsaved" state — but see §9-10 on silent quota failure.

---

## 4. Data model (all of it — there is no server)

### In-memory tile object
```
{ id: 'tx<n>', part: <PARTS key>, color: <palette id | '#rrggbb'>,
  rot: 0|90|180|270, x, y (stud coords), group: 'g<n>'|null,
  hidden: bool, locked: bool }
```
`footprint()` swaps w/h at 90°/270° for non-square parts. Group objects are just `{id:'g<n>', name:'Group <n>'}` plus a monotonic `groupCounter`.

### Parts catalog (16 entries, hardcoded)
Each: real LEGO part number, short/full label, w×h, render shape (`square/round/quarter/half/stadium/corner`), keyboard key. E.g. `3070` 1×1 Tile, `98138` 1×1 Round, `25269` ¼-circle, `27925` 2×2 corner, `65474` 6×8 stadium.

### Color palette (9 entries, hardcoded) + custom colors
Each: internal id, display name, hex, LEGO color id. **The internal ids contradict the display names** — `coral`="Bright Orange", `red`="Vibrant Coral", `black`="Dark Pink", `lilac`="Bright Pink" (legacy naming; §9-12). Custom colors are `{hex, name:'Custom N'}` and are stored *by hex string* in `tile.color`.

### Document (one mosaic)
`{ tiles[], groups[], groupCounter, studs (4–64), plateColor, showStuds, showGrid }` — this exact shape is what undo snapshots, templates, and autosave serialize.

### Persistence — what lives where
| Store | Key / file | Contents |
|---|---|---|
| localStorage | `brickwork.projects` | Array of `{id:'p<base36>', name, doc, thumb (base64 PNG data-URL), updatedAt}` — **the entire library, thumbnails included, in one key** (§9-10) |
| localStorage | `brickwork.customColors` | `[{hex, name}]` |
| localStorage | `brickwork.templates` | `[{id:'t<timestamp>', name, doc}]` |
| localStorage | `brickwork.doc` (legacy) | Read once at boot: if no projects exist, migrated into "My first mosaic"; the old key is never deleted |
| Download | `<slug>.brickwork` | `{name, studs, plateColor, showStuds, showGrid, groups, groupCounter, tiles:[{p,c,r,x,y,g}]}` |
| Download | `brick-studio-backup-<date>.brick` | `{app:'brick-studio', kind:'library-backup', version:1, savedAt, projects, customColors, templates}` |
| Download | `mosaic.png`, `mosaic-bom.csv` | Renders/exports (fixed filenames regardless of project name; only the `.brickwork` uses the project slug) |
| Memory only (lost on reload or project switch) | — | undo/redo stacks (max 120), tool, zoom, selection, panel collapse, popovers, marquee, export tab |

Component props (`plateStuds` 16/32, `showStuds`) are declared in `data-props` for the DC host editor; in the deployed standalone app nothing sets them, so they only supply defaults for new blank docs.

### Undo/redo
Snapshot-based: mutating actions push the full serialized doc onto `_undo` (cap 120) and clear `_redo`. Coverage is inconsistent — see §9-7. Stacks reset when a project is opened.

---

## 5. API routes

**None.** There is no backend, no API routes, no serverless functions. `vercel.json` only sets `cleanUrls:false` / `trailingSlash:false`; the deploy is purely static files.

The runtime performs exactly these network requests:
1. `GET unpkg.com/react@18.3.1` + `react-dom@18.3.1` UMD (SRI-pinned) — at every page load.
2. `GET location.href` — support.js re-fetches the page's own source once at boot to parse the raw template.
3. `GET unpkg.com/@babel/standalone@7.26.4` and arbitrary `fetch(url)` — only for `<x-import>` external components, **which this app never uses** (dead capability in the runtime).

---

## 6. External services

| Service | Role |
|---|---|
| **Vercel** | Static hosting; repo deploys as-is (see §9-11 — that includes `uploads/`, `scrap/`, `Project Files/`, `Renders/`) |
| **unpkg.com** | Runtime CDN for React/ReactDOM (hard dependency: **if unpkg is unreachable the app does not render at all** — no offline fallback) |

That's the whole list. No analytics, no error tracking, no auth, no AI, no database. Fonts (Google Sans Flex, 4 TTF weights) are served locally from `fonts/` — note this is a Google proprietary font being self-hosted (§9-14).

---

## 7. The rendering/runtime layer (`support.js`)

Generated dc-runtime (do-not-edit header; source lives in a `dc-runtime` project not present in this repo — §9-15). What it does: hides the raw `<x-dc>` template; loads React UMD; parses the template's `{{ }}` bindings, `<sc-if>`, `<sc-for>`, `style-hover`; evals the component class (exposed as both `DCLogic` and `StreamableLogic`); renders each frame from the object returned by `renderVals()`. It also carries an editor bridge (`__dcUpdate`, `__dcSetProps`, `postMessage('__dc_booted')` to a parent frame, template annotation APIs) used by the DC host tool — inert but active in production (it will postMessage to any embedding parent window).

Repo miscellany that ships but isn't code: `Project Files/` (two sample `.brickwork` exports), `Renders/` (two PNGs), `uploads/` (~25 pasted PNGs from design sessions), `scrap/` (editor screenshots), `Brick Studio.dc.html` also has a 206-byte stub copy in the sibling `Tile Frames` folder (a different project).

---

## 8. Notable implemented details (verified working as coded)

- Progressive (Figma-style) selection: group first, then drill to element on a second stationary click.
- Alt+drag duplication with correct group re-identification.
- Group rotation is a real bbox rotation with per-tile repositioning and plate clamping.
- Marquee honors hidden/locked tiles; drag moves are clamped to the plate and skip locked tiles.
- Legacy single-doc localStorage is migrated to the gallery on first load.
- Restore merges rather than overwrites, deduping colors by hex and templates by name, and accepts three file shapes.
- Custom part shapes (quarter/half/stadium/corner) are drawn consistently in three renderers: DOM (clip-path/mask), canvas thumbnails/preview, and PNG export.

---

## 9. Flags: ambiguous, dead, or contradictory

1. **Share is fake; collaborators are fake.** The top-bar Share button has no click handler, and the three avatar circles + "+3" are hardcoded decoration in a strictly single-user, no-network app.
2. **The context menu's "Copy ⌘C" does nothing** except close the menu. No copy/paste exists anywhere; pressing ⌘C now just falls through to the browser (was a tile-corrupting bug before the §9-19 fix). Duplicate (⌘D) is the only real copy mechanism.
3. **The PNG export caption lies twice.** It shows resolution `studs×64` px, but the export renders at `studs×80` px (cell 40 × scale 2) — 16×16 is claimed as 1024² but downloads as 1280². It also says "transparent background available"; there is no transparency option — the background is always painted with the plate color.
4. **BOM/parts count includes hidden tiles** (and the export sheet's "N tiles" counter does too), while the PNG render excludes them — the parts list can disagree with the picture it accompanies. Custom-color tiles appear in the BOM with the raw hex as the color name and an empty LEGO Color ID.
5. **Overlap rules are inconsistent, and bounds aren't enforced after rotation/resize/shape-swap.** Placement evicts overlapped unlocked tiles (and quietly stacks on locked ones), but drag, duplicate, arrow-move and shape-swap allow arbitrary overlaps. Rotating a non-square tile near an edge, shrinking the plate, or swapping a tile at the edge to a bigger part (1×1 → 6×8 stadium keeps its x/y) can leave tiles hanging off the plate (they stay in the document, render outside the plate, and still count in exports).
6. **~~Deleting a project is one click, silent, and irreversible.~~ FIXED (post-`4d95938`).** Was: no confirmation, no undo. Now `deleteProject` and `deleteTemplate` both show a `window.confirm("Delete \"<name>\"? This cannot be undone.")` and abort on cancel. (Still no undo for gallery actions — the confirm is the safety net.)
7. **Undo coverage is inconsistent.** Undoable: place/erase/move/rotate/duplicate/group/recolor/plate changes/template apply/imports. **Not undoable:** Bring forward / Send backward (z-order), per-tile and per-group eye/lock toggles from the layers panel. Users get one mental model ("⌘Z fixes it") that silently fails for those.
8. **Keyboard actions ignore group selections.** With a group selected (`selGroup` set, `selIds` empty), Delete/Backspace and R do nothing because the handler checks `selIds.length`; arrows work because that check includes `selGroup`. The equivalent buttons all work.
9. **Two import paths with different semantics; the footgun is FIXED (post-`4d95938`).** Gallery "Restore" merges files into the library; the export sheet's "Open project file" replaces the current mosaic. Previously the latter, if handed a `.brick` *library backup* (no top-level `tiles`), "succeeded" by loading an empty tile list and wiped the canvas. Now `openProjectFile` validates: if the file has no top-level `tiles` array it aborts *without touching the canvas* and shows an inline red note in the Project-file tab — with a specific message ("That is a full library backup… use Restore…") when it detects `kind:'library-backup'` or a `projects` array. Invalid JSON is likewise reported instead of silently ignored. The two paths still exist by design; the destructive edge case is gone.
10. **All persistence rides one localStorage key; the silent-failure part is FIXED (post-`4d95938`).** Every project, including every base64 PNG thumbnail, is still serialized into the single `brickwork.projects` key on each edit (the architectural risk remains — one fat key). But `persist()` no longer swallows quota errors: on a failed write it sets `storageFull`, which shows a fixed red top-of-screen banner over every view ("Storage is full — new changes are not being saved. Back up your work…") and clears automatically on the next successful write. So the "Auto-saved" banner can no longer lie about a full quota.
11. **The deploy ships private scratch material.** Because Vercel serves the repo as-is, `uploads/` (~25 pasted screenshots from design sessions), `scrap/`, `Renders/`, and `Project Files/` are all publicly downloadable at the production URL.
12. **The color system contradicts itself.** Internal ids vs display names: `coral`→"Bright Orange", `red`→"Vibrant Coral", `black`→"Dark Pink", `lilac`→"Bright Pink". Harmless at runtime but confusing in code and in exported files (`.brickwork` stores the misleading ids). The CSV's LEGO-color lookup works by *display name*, so it survives — but only for built-in colors. Custom-color naming is also inconsistent: the tile-palette "+" names them `Custom 1/2/…`, while the plate panel's "Save current color" always names them `Custom color`.
13. **Silent truncation in two places.** The layers panel lists only the first 8 tiles of an expanded group; the build guide lists only the top 7 part types — neither indicates anything was omitted.
14. **Dead code in the component** (verified — zero template references): `generate()`/`seedMosaic()` (a DOTS-style starter-mosaic generator, likely left over from the Mosaic Studio predecessor), `size16`/`size32` (+ their styles; superseded by `sizePresets`), `exportPreviewStyle`/`exportPreviewSrc` bindings (superseded by `exportPreviewEl`), and the layer-row `onRotate` action. Also unused runtime capability: the whole `<x-import>`/Babel loader in support.js. Empty groups linger in the layers panel if you delete all of a group's tiles via tile-selection (only ungroup/group-delete clean up the group record). The self-hosted **Google Sans Flex** TTFs are a Google proprietary typeface — worth confirming redistribution is okay for a public site.
15. **support.js is generated but its source isn't in the repo** ("Rebuild with `cd dc-runtime && bun run build`" — no such directory exists here), so the runtime is effectively frozen/unmaintainable from this repo. It also always tries to `postMessage` boot info to any parent frame — meaningless standalone, but it means the app announces itself if ever iframed.
16. **Mouse-only.** All canvas interaction is `mousedown/mousemove/mouseup`; there are no touch/pointer events, so on tablets/phones the editor is effectively unusable (the gallery's plain buttons work).
17. **Hard runtime dependency on unpkg.com at page load.** No local React fallback: CDN down or blocked = blank app, despite the product being otherwise fully offline-capable.
18. **Fixed export filenames** `mosaic.png` / `mosaic-bom.csv` ignore the project name (only the `.brickwork` export uses the slug) — repeated exports of different mosaics overwrite each other in the Downloads folder by default.
19. **~~Browser shortcuts corrupt the selection.~~ FIXED (post-`4d95938`).** Previously the key handler intercepted only ⌘A/G/D/Z/Y as modifier combos; every other ⌘/Ctrl chord fell through to the plain-key branches with the modifier ignored (⌘C → tile became a 2×2 corner, ⌘R rotated the tile *then* reloaded the page and lost the memory-only undo stack, ⌘S/⌘O/⌘X similar). `onKey` now returns early on any unhandled `metaKey||ctrlKey`, so those chords pass through to the browser untouched. Retained here as a record; no longer reproducible in the working tree.
20. **Editor shortcuts stay live in the gallery.** `onKey` never checks the current view, so in the gallery ⌘A/Delete/R/letters still operate on the *last-opened document*, which is invisibly still in state. Nothing is persisted (autosave only runs in editor view) and opening any project resets state from storage, so it's confusion rather than data loss — but e.g. ⌘Z in the gallery visibly does nothing while silently rewriting hidden editor state.
21. **"Show stud grid" is screen-only.** The DOM canvas draws it, but the PNG export, the export preview, and gallery thumbnails never render the grid (they do render studs). Nothing claims otherwise, but if you design against the grid, no export will show it.
22. **~~Single-letter shape-swap shortcuts.~~ REMOVED (post-`4d95938`).** `S 2 4 O D 3 Q J H K T Y U C X L` used to swap the selected tile to that part. Undiscoverable (16 hidden bindings) and the direct cause of the §9-19 fallthrough. Removed by request: the `onKey` shape-swap branch, the key badges shown in both shape popovers, and the now-dead `key` field on every `PARTS` entry are all gone. Shape is now changed only by clicking a shape in the toolbar popover or the properties panel (`swapPartSel` is unchanged). `R` (rotate) and the `V`/`P`/`E` tool keys are kept.
23. **~~An unknown tile part crashed the whole app.~~ FIXED (post-`4d95938`, pre-existing latent bug).** `bom()` did `this.PARTS[t.part].full` (and `footprint`/`tileStyle`/`drawTile`/layer rows/toolbar/properties did the same) with no guard. Any tile whose saved `part` id was not one of the 16 current keys — e.g. stale localStorage or a `.brickwork` from an older build — made the lookup `undefined` and threw `Cannot read properties of undefined (reading 'full')` inside `renderVals()`, blanking the editor *and* gallery thumbnails (this was hit on the live Vercel deploy). Now a single `partDef(name)` helper returns `this.PARTS[name] || this.PARTS.square`, and every tile-data lookup routes through it, so an unknown part renders as a 1×1 square instead of crashing. Verified by seeding a project with bogus part ids: gallery thumbnail, editor, and layers all render.
24. **~~Restoring a `.brickwork` corrupted its tiles.~~ FIXED (post-`4d95938`, pre-existing bug).** Gallery **Restore** of a single-mosaic `.brickwork` stored the file's *compact* tiles (`{p,c,r,x,y,g}`) directly as the project doc, without converting to the internal full form (`{part,color,rot,group,…}`). The stored tiles then had no `part`/`color`/`rot`, so every one rendered via fallback — shape → default/1×1 square, color → grey — i.e. "the tiles change after export+import". (The export itself was always correct; only the restore ingest was wrong. The export-sheet "Open project file" path already converted, so it was unaffected.) Fix: a `normalizeDoc(doc)` helper converts compact-or-full tiles to full form (assigning ids), and it is now applied in `restoreAll` (ingest), `openProject` (defensive), and once in `componentDidMount` (self-heals already-corrupted projects in storage and re-renders their thumbnails). Verified: restoring a file of quarter/corner/round tiles preserves all shapes, colors and rotations; a pre-seeded compact project is healed to full format on load.
