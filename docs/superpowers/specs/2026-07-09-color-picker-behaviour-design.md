# Color Picker Behaviour — design

**Date:** 2026-07-09
**Status:** Approved (design), pending implementation plan
**Source:** Notion/PDF "Color Picker Bhaviour" (Brick Studio Tasks). Reference UI is
Figma's color picker & fill panel (aesthetic reference, not a literal feature list).
**Approach:** A — behavior-first; keep the native `<input type="color">` as the raw
chooser and rebuild the model + popover around it. (Approach B, a custom HSV widget, is
a deliberate follow-up.)

## Problem

Today the color path uses a native `<input type="color">` inside four near-duplicate
popovers, backed by `state.customColors` (persisted to `brickwork.customColors`).
`addBrickColor` fires on the input's `onChange` and **immediately persists and dedupes
every value**, so scrubbing the picker dumps junk colors into the library and suggests
them (the reported bug). There is no distinction between a color you merely *applied* and
one you deliberately *saved*, and no way to carry a mosaic's own colors when a file is
shared.

## Intended behaviour (the contract)

Two tiers of color:

1. **Applied → file-level.** Any color you pick (hex or native picker) is applied to the
   selected tile(s) and travels *with the mosaic*. It is **not** added to the reusable
   library and **not** suggested.
2. **Saved → account-level Library.** Only an explicit `+ Save to Library` (with a name)
   adds a color to `customColors`, which is cross-file.

Scrubbing/hovering colors persists nothing. Opening a shared file surfaces its unfamiliar
colors as *suggestions*, never auto-merged.

## Scope

**In:** two-tier color model; hex-default input; `+ Save to Library` (named); scrubbing
fix (apply-only); export embeds used colors; import surfaces suggestions; consolidation of
the four duplicate swatch popovers.

**Out (Figma chrome not adopted):** per-tile opacity/alpha, gradient/image fills, the
`Stroke` section, multiple fills per tile, team `Libraries` tab, the `AA` contrast badge.
A tile remains one solid, opaque color.

**Deliberate follow-ups:** Approach B (custom HSV spectrum widget to pixel-match the
mockup); per-tile opacity — both easy to add on top of this model.

## Color model

- **Tile data unchanged.** `tile.color` stays a palette id (`'coral'`) or a `#rrggbb`
  string. No `opacity` field. The only mosaic-file change is an additive top-level
  `customColors` array (see Export).
- **Built-ins** — the existing 9 `COLORS`, always shown, unchanged.
- **Library** — `state.customColors` = `[{hex, name}]`, persisted to
  `brickwork.customColors` (unchanged key). Named, cross-file, "account-level".
- **In this mosaic** (the mockup's "On this page") — **derived, never stored separately**:
  the distinct custom hexes currently used by the mosaic's tiles, each named from the
  Library if saved, else from an import suggestion, else `Color N`.

## Picker popover

A single popover structure (see Refactor) with:

- a **hex text field** as the primary input;
- the native `<input type="color">` behind a `+`/swatch affordance for freeform picking —
  **apply-only**;
- three labeled swatch groups: **Built-ins**, **In this mosaic**, **Library**;
- **`+ Save to Library`** on the current color: a lightweight inline name field (default
  `Color N`), Enter commits. This is the *only* writer to `customColors`;
- Library swatches carry a `×` to remove. Removing a color that tiles still use is safe —
  the tile keeps its `#hex`, and the color simply reappears under **In this mosaic**
  (unnamed). No tile ever loses its color.

## Data flow / units

New/changed methods on the component:

- `applyColorToSelection(hex)` — apply-only path used by the native input and hex field
  (`addBrickColor` becomes this; **no persist**).
- `saveColorToLibrary(hex, name)` — the only writer to `customColors`: dedupe by
  lower-cased hex (no-op if present), append `{hex, name}`, persist.
- `libraryColors()` — returns `state.customColors`.
- `labelUsedColors(tiles)` — the single source of naming: returns the distinct **custom**
  hexes used by the tiles, in first-seen order, each `{hex, name}` where name resolves
  **Library → import suggestion → `Color N`** (N numbered over the unnamed ones in that
  order). Built-in-id colors are excluded (they have their own always-shown row, so "In
  this mosaic" never duplicates them). Both the UI and export use this, so names are
  identical everywhere and round-trip through export→import.
- `pageColors()` — **In this mosaic** for the popover = `labelUsedColors(state.tiles)`.
- `computeExportColors()` — export payload = `labelUsedColors(state.tiles)`.
- `deriveSuggestedColors(fileCustomColors)` — for import: entries not already in the
  Library (case-insensitive) and not built-ins.
- `swatchGroups()` — single builder feeding all popovers (replaces `swatchSel`,
  `barSwatches`, `colorChips`, and the plate grid's color list).

New transient state: `state.suggestedColors` (`[{hex, name}]`) — set on import, **not
persisted**, cleared on `openProject` / `newDoc` / `backToGallery`.

## Export & import

- **Export** (`doExportJSON`): add `customColors: computeExportColors(tiles)`. Built-in
  ids are universal and not embedded. Example — tiles using `#111111` (saved "Saved One"),
  `coral` (built-in), `#222222` (unsaved) →
  `[{hex:'#111111',name:'Saved One'}, {hex:'#222222',name:'Color 1'}]`.
- **Import** (`openProjectFile`): if the file has a `customColors` key, set
  `state.suggestedColors = deriveSuggestedColors(file.customColors)`; **never merge** into
  the Library. No `customColors` key (old files) → `suggestedColors = []`. Tiles keep their
  `#hex` values, so they render correctly regardless.
- **Restore** (`restoreAll`): a **library backup** (top-level `projects`) still merges its
  `customColors` (it is your own library — unchanged behavior). A **single-mosaic**
  restore is treated like import: its colors become suggestions, not merges.

## Refactor

Consolidate the four near-duplicate swatch builders into `swatchGroups()`, returning the
grouped model (built-ins / in-this-mosaic / library, plus the add + save affordances) that
every popover renders. This removes duplication and gives the new grouping a single home;
it stays within the file's existing style.

## Edge cases / error handling

- Invalid hex from the native input (`hex[0] !== '#'`) is ignored, as today.
- Duplicate `+ Save` (case-insensitive hex already in Library) is a no-op.
- Removing an in-use Library color: safe (tile stores the hex; reappears under "In this mosaic").
- `suggestedColors` lifecycle strictly transient (never written to localStorage).
- Quota failures on `saveColorToLibrary` surface via the existing `persist()` warning path.

## Testing

Driven by the already-written spec tests (currently failing; go green on implementation):

- `INT-SEL-8` — `addBrickColor` applies without persisting to the Library.
- `INT-IO-9` — export embeds only used custom colors, Library name or `Color N`.
- `INT-IO-10` — import populates `suggestedColors` for unfamiliar hexes, skips known, never merges.
- `INT-IO-11` — old files (no `customColors`) produce no suggestions.

Add:

- `saveColorToLibrary` dedupe + persist (unit).
- `pageColors()` derivation from tiles, with Library / suggestion / `Color N` naming (unit).
- `restoreAll`: single-mosaic colors become suggestions, library-backup colors merge (unit).
- browser: scrubbing the native picker adds nothing to `brickwork.customColors`.

Docs: add a "Color picker" section to `INTENDED.md`; move `INT-SEL-8`/`INT-IO-9/10/11`
to PASS in `TEST-TRIAGE.md`; note the behavior change in `AS-BUILT.md` after implementation.
