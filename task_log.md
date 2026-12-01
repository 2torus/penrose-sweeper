# Penrose Sweeper — Task Log

Format: Each section is numbered by type — `Q#` (Question), `D#` (Decision), or `C#` (Consequence) — so entries can be cross-referenced.

---

## Q1 — Neighbor / Adjacency Rule Across Tilings
How should neighboring tiles be defined for non-square tilings (e.g., triangles have 3 edge-neighbors vs. 12 vertex-neighbors as in Xbomb; Penrose tiles have 4 edge-neighbors vs. ~8–14 vertex-neighbors)?

## D1 — Per-Tiling Default with Player Toggle
*Refs: Q1*
Use a per-tiling default (vertex-sharing for Square [8], Triangular [12], Hexagonal [6], and Penrose P3/P2) and provide a player toggle between **Vertex-sharing** and **Edge-sharing** whenever the two differ.

## C1 — Dual Adjacency Graphs & High-Score Partitioning
*Refs: D1*
- Every generated tiling mesh must compute both edge-sharing and vertex-sharing neighbor lists for every tile.
- High-score leaderboards must be keyed by adjacency mode in addition to tiling and difficulty.

---

## Q2 — Penrose Variants, Stage 1 Tiling Scope & Future Tilings
Which Penrose tilings (P2 Kites & Darts, P3 Rhombs, P1 Pentagons) and regular tilings should be included in Stage 1, and what other tilings should be targeted on the roadmap?

## D2 — Stage 1 Includes 3 Regular + Both Penrose P3 & P2; Roadmap Open to Many Tilings
*Refs: Q2*
- **Stage 1:** Square, Triangular, Hexagonal, Penrose P3 (Thick & Thin Rhombs), and Penrose P2 (Kites & Darts).
- **Roadmap:** Support as many tilings as possible (Cairo pentagonal, Archimedean/semi-regular, Ammann–Beenker, Hat/Spectre monotile, Penrose P1, etc.).

## C2 — Pluggable `TilingGenerator` Architecture
*Refs: D2*
All game logic, hit-testing, and rendering must operate on a completely tiling-agnostic `TilingMesh` representation (polygons, centroids, tile types, adjacency graphs) so new tilings can be added as self-contained generator modules registered in a central tiling registry.

---

## Q3 — Fitting Tilings into a Rectangular Space
When cropping a tiling to fit a rectangular board, should boundary tiles be kept whole (centroid inside rectangle or all vertices inside rectangle), hard-clipped at the border, or surrounded by decorative clipped border tiles?

## D3 — Whole Tiles Whose Centroids Fall Inside the Target Rectangle
*Refs: Q3*
Generate a tiling patch large enough to cover the target rectangle and retain every whole tile whose centroid lies inside the rectangle.

## C3 — Clean Playable Geometry & Viewport Framing
*Refs: D3*
- Every playable tile retains its exact mathematical polygon shape (critical for Penrose kites, darts, and rhombs).
- The renderer computes the tight bounding box of retained tile vertices to center and fit the board neatly inside the rectangular canvas viewport.

---

## Q4 — Controls, First-Click Behavior, Difficulty & Touch Support
What should the defaults and options be for mouse/touch controls, first-click mine safety, difficulty presets, and mobile support?

## D4 — Classic Controls, Pure Random First-Click Default, Presets + Custom, Touch Toggle
*Refs: Q4*
- **Controls:** Left-click reveal, right-click flag (`empty → flag → empty`, optional `?` mark setting), middle-click or clicking a satisfied revealed number for chord reveal, plus a simple Reveal/Flag mode toggle button for touch users.
- **First click:** **Pure random** by default (authentic Xbomb behavior), with settings to switch to `Safe first click` or `Guaranteed opening`.
- **Difficulty:** 3 presets (Beginner, Intermediate, Expert) calibrated across tilings + Custom mode.

## C4 — Mine Placement Timing & Settings Persistence
*Refs: D4*
- Mines can be placed immediately on board creation in `Pure random` mode, or deferred until the first reveal in `Safe first click` / `Guaranteed opening` modes.
- User settings (adjacency mode, `?` marks, first-click mode) should persist in `localStorage`.

---

## Q5 — Tech Stack, Rendering, Visual Style & Deployment
What framework, rendering technology, visual aesthetic, and hosting setup should be used?

## D5 — TypeScript + Vite + React, HTML5 Canvas (2D), Clean Geometric Theme, GitHub Pages
*Refs: Q5*
- **Stack:** TypeScript + Vite + React (+ Vitest for unit tests).
- **Renderer:** HTML5 Canvas (2D) with HiDPI scaling, pan/zoom, and point-in-polygon hit-testing.
- **Visual Style:** Clean geometric / mathematical theme in Stage 1 (subtle tile-type color distinction for Penrose tiles, classic Minesweeper number colors); Retro X11/Xbomb theme deferred to a later stage.
- **Deployment:** GitHub Pages via `.github/workflows/deploy.yml` and relative base path (`./`).

## C5 — Spatial Indexing & Clean Separation of Concerns
*Refs: D5*
- Separate pure TypeScript core modules (`src/tilings/`, `src/game/`, `src/storage/`) from React UI (`src/components/`) and Canvas rendering (`src/renderer/`), enabling fast Vitest unit tests without DOM dependencies.
- Use a lightweight spatial lookup (bounding-box check + point-in-polygon) on Canvas for instant hover/click hit-testing even on large custom boards.

---

## Q6 — High Scores Schema & Project Workflow Conventions
How should high scores be structured in `localStorage`, how should `task_log.md` be numbered, and what git co-author byline should be used?

## D6 — Top 10 Per Mode, Typed Sequential Task Log IDs, Co-Author Byline
*Refs: Q6*
- **High scores:** Top 10 fastest win times per `(tiling, difficulty preset, adjacency mode)` storing time, date, and optional player name.
- **`task_log.md`:** Typed sequential IDs (`Q#`, `D#`, `C#`) with cross-references.
- **Git commits:** Committed under user's name with `Co-authored-by: Antigravity (Gemini 4 Neon) <noreply@google.com>`.

## C6 — Requirements-First Commit Discipline
*Refs: D6*
Before committing any Stage 1 code, we first verify agreement on the updated `requirements.md` and Stage 1 plan, then commit `requirements.md` and `task_log.md` as the requirements baseline commit.

---

## Q7 — Frontend Alternatives: HTMX and WebAssembly (WASM)
Should we consider HTMX for the UI layer or WebAssembly (e.g., Rust + `wasm-pack`) for the tiling and game engine?

## D7 — Stick with React + TypeScript + Canvas 2D for Stage 1
*Refs: Q7, D5*
- **HTMX rejected:** HTMX is server-driven (HTTP HTML fragment swaps), whereas Penrose Sweeper is a 100% client-side static site on GitHub Pages requiring instant local interactivity.
- **WASM deferred:** Pure TypeScript generates 500–2,000+ tile Penrose boards in <10 ms and keeps build/CI simple for Stage 1. Keep the tiling/game engine behind a clean interface so a Rust/WASM module can be dropped in later if needed (e.g., for a No-Guess SAT solver or massive boards).
- **Styling:** Plain CSS / CSS Modules with CSS Custom Properties (`--var`) to make future theming (Modern Geometric + Retro X11/Xbomb) clean and lightweight.

## C7 — Ready for Stage 1 Requirements Commit
*Refs: D7, C6*
All Stage 1 architecture, gameplay, and process choices are finalized. Next step upon user sign-off: commit `requirements.md` and `task_log.md`, then implement Stage 1.

---

## C8 — Stage 1 Implemented and Verified
*Refs: D1, D2, D3, D4, D5, D6, D7*
- Implemented the pluggable `TilingGenerator` architecture and all 5 Stage 1 tilings (Square, Triangular, Hexagonal, Penrose P3 Thick & Thin Rhombs, and Penrose P2 Kites & Darts derived via Conway's exact local bijection from the P3 Robinson triangulation).
- Implemented the Minesweeper game engine (`pure-random` default, `safe-tile`, `safe-opening`, flood-fill, chording, optional `?` marks), `localStorage` settings & Top 10 high scores, HiDPI Canvas 2D renderer with pan/zoom and hover neighbor highlighting, React UI, and GitHub Pages workflow.
- Verified with 25/25 passing Vitest unit tests and clean `tsc -b && vite build` production bundle.

---

## C9 — Playtest Feedback & Passive Wheel Listener Fix
*Refs: C8*
- Fixed React passive `wheel` listener warning by attaching a native `wheel` event listener with `{ passive: false }` directly to the `<canvas>` in `BoardCanvas.tsx`.
- Added `~` prefix to the Custom board target tile count slider (`~N`) to reflect approximate cropping on non-square/aperiodic tilings, and ignored `*.tsbuildinfo` build caches.
- Browser playtester agent verified all 5 Stage 1 tilings, controls, modals, and zero console errors.

---

## Q8 — Stage 2 Scope: Tilings, Themes & Playtest Upgrades
Which new tilings, visual themes (including Windows 95 and Dark mode), and playtest UX upgrades should be included in Stage 2?

## D8 — Stage 2 Includes +6 Tilings, 4 Themes (with Retro 7-Segment LED Clock), and UX Upgrades
*Refs: Q8, C9*
- **+6 Tilings (11 total):** Trihexagonal (Kagome), Truncated Square, Snub Square, Cairo Pentagonal, Rhombille, and Ammann–Beenker (8-fold aperiodic).
- **4 Themes:** Geometric Light, Geometric Dark, Classic Windows (Win95/98 with 3D bevels, classic smiley reset, and SVG retro-digital 7-segment LED clock & mine counter), and Retro X11 / Xbomb.
- **UX Upgrades:** Chord press-preview highlight, shareable board seed URLs (`?tiling=...&diff=...&adj=...&seed=...`), and hovered tile type + active neighbor count readout.

## C10 — Theme Palette Abstraction & Deterministic Seed Plumbing
*Refs: D8*
- Extract a typed `CanvasThemePalette` used by `boardRenderer.ts` (including optional 3D bevel rendering for Win95/Xbomb themes) synchronized with CSS `[data-theme="..."]` variables.
- Store the current board's `seed` in React state and support initializing a game from URL query parameters on page load.

---

## C11 — Stage 2 Implemented and Verified
*Refs: D8, C10*
- Added 6 new tilings (11 total): Trihexagonal (Kagome), Truncated Square, Snub Square, Cairo Pentagonal (exact geometric dual of Snub Square), Rhombille (Tumbling Blocks), and Ammann–Beenker (8-fold octagonal aperiodic tiling via de Bruijn's 4-grid dualization).
- Implemented 4 persisted themes (`Geometric Light`, `Geometric Dark`, `Classic Windows (95)` with polygonal 3D bevels, classic `🙂/😮/😵/😎` smiley reset, and SVG 7-segment retro-digital LED clock & mine counter, and `Retro X11 / Xbomb`).
- Implemented chord press-preview highlights, shareable board seed URLs (`?tiling=...&diff=...&adj=...&seed=...`), and hovered tile type + active neighbor count readout.
- Verified with 49/49 passing Vitest unit tests and clean `tsc -b && vite build`.

---

## Q9 — XBomb V2.2b Theme Fidelity & Tiling Picker Hover Previews
How should the XBomb theme match the real XBomb V2.2b app screenshot, and how should players preview tilings before selecting them?

## D9 — Authentic X11 Athena XBomb Theme & Custom Tiling Picker with Hover SVG Previews
*Refs: Q9, D8*
- Overhaul the `xbomb` theme to match XBomb V2.2b: pure white background/revealed tiles, solid black borders, screen-aligned X11 checkerboard stipple on unrevealed tiles, bold monospace numbers, and `UXB :` / `Time :` counters.
- Replace the native tiling `<select>` with a custom grouped `TilingPicker` component that displays a crisp SVG thumbnail preview (generated directly from each `TilingGenerator`) on hover/focus next to the tiling list.

## C12 — Automatic Previews for Future Tilings
*Refs: D9, C2*
Because `TilingPicker` renders each thumbnail directly from `TilingGenerator.generate(...)` (cached once per tiling), any new tiling added to `TILING_REGISTRY` automatically gets a sharp hover preview with zero manual image assets.

---

## Q10 — Stage 3 Scope: Landmark Tilings, 3BV Stats, Shortcuts & Touch
Which landmark tilings and gameplay/ergonomic upgrades should comprise Stage 3?

## D10 — Stage 3 Includes +4 Tilings (Hat, Penrose P1, Floret, Rhombitrihexagonal), 3BV, Shortcuts & Touch
*Refs: Q10, C12*
- **+4 Tilings (15 total):** Einstein "Hat" Monotile (2023), Penrose P1 (Pentagons/Stars/Boats/Diamonds), Floret Pentagonal, and Rhombitrihexagonal (`3.4.6.4`).
- **Speed-sweeping & Stats:** Keyboard shortcuts (`R` new game, `F` fit view, `Space` flag/chord under cursor) and graph-generalized **3BV** + **3BV/s** on win and in High Scores.
- **Touch Ergonomics:** Long-press (~400ms) flagging and two-finger pinch-zoom & pan on the Canvas.

## C13 — Generalizing 3BV & Exact Polykite/Penrose P1 Geometry
*Refs: D10*
- 3BV generalizes cleanly to arbitrary tiling graphs: count connected components of safe tiles with `adjacentMines === 0` (via the active adjacency mode) plus all safe tiles with `adjacentMines > 0` that have no 0-mine neighbor.
- Store optional `bbbv` on `HighScoreEntry` (backwards-compatible with existing Stage 1/2 `localStorage` entries).

---

## C14 — Stage 3 Implemented and Verified
*Refs: D10, C13*
- Added 4 landmark tilings (15 total): **Einstein "Hat" Monotile** (2023 aperiodic polykite via Kaplan's H/T/P/F metatile substitution with subtle shading on rare reflected anti-hats), **Penrose P1** (Pentagons, Stars, Boats & Diamonds completing the P1/P2/P3 trilogy), **Floret Pentagonal**, and **Rhombitrihexagonal (`3.4.6.4`)** — all automatically receiving live hover SVG previews in `TilingPicker`.
- Implemented graph-generalized **3BV** + **3BV/s** stats displayed on win and stored in High Scores.
- Added keyboard shortcuts (`R` new game, `F` fit view, `Space` flag/chord hovered tile) and touch ergonomics (400ms long-press flagging + two-finger pinch-zoom & pan).
- Verified with 66/66 passing Vitest unit tests and clean `tsc -b && vite build`.

---

## C15 — Upgraded Win95 3D Bevels with Gradual Shading & Sharp Ridge Lines
*Refs: D8, C14*
- Upgraded `drawPolygonBevel` in `boardRenderer.ts` to draw taller mitered trapezoidal bevel faces (~36% inscribed radius) with per-face perpendicular linear gradients, subtle plateau sheen, and crisp corner-miter, plateau-rim, and base-crease ridge lines.
- Added the classic 3px recessed inset border around the Win95 board stage in `styles.css`.

---

## Q11 — Stage 4 Scope: Euclidean Focus vs. Hyperbolic Poincaré Disk
Should Stage 4 include hyperbolic Poincaré disk tilings or stay focused on Euclidean tilings (Spectre, Truncated Hexagonal, Truncated Trihexagonal) plus No-Guess mode, Penrose matching arcs, and retro Web Audio SFX?

## D11 — Keep Penrose Sweeper Euclidean; Build Stage 4 with Spectre, 3.12.12, 4.6.12, No-Guess, Arcs & SFX
*Refs: Q11, C15*
- Keep Penrose Sweeper focused on Euclidean tilings (hyperbolic Poincaré disk may be a separate app later).
- **+3 Tilings (18 total):** Chiral **Spectre** monotile (2023), **Truncated Hexagonal (`3.12.12`)**, and **Truncated Trihexagonal (`4.6.12`)**.
- **No-Guess Mode:** 4th first-click option using a tiling-agnostic constraint-propagation + subset solver.
- **Optional Overlays & Audio:** Penrose P2/P3 matching-rule arcs toggle and synthesized Web Audio SFX toggle (both off by default).

## C16 — Solver Performance Budget & Vertex-Order Invariant for Penrose Arcs
*Refs: D11*
- The No-Guess solver runs on first click with a bounded retry budget (falling back gracefully to a safe-opening board if a custom density is extreme) so first-click latency stays snappy (<100ms).
- Penrose matching-rule arcs can be computed geometrically from each tile's exact vertex angles (72°/108°/36°/144° on P3 rhombs; 72°/144°/36°/216° on P2 kites & darts) without changing `Tile` schema.

---

## C17 — Stage 4 Implemented and Verified
*Refs: D11, C16*
- Added 3 new Euclidean tilings (18 total): **Chiral "Spectre" Monotile** (2023 14-sided `Tile(1,1)` with zero mirror reflections and Mystic pairs), **Truncated Hexagonal (`3.12.12`)**, and **Truncated Trihexagonal (`4.6.12`)**.
- Implemented the tiling-agnostic **No-Guess** pure-deduction solver (`src/game/solver.ts`) with single-cell, coupled-subset, and global mine-count reasoning as a 4th first-click mode in Settings.
- Added optional **Penrose Matching-Rule Arcs** overlay (P2 Kites & Darts, P3 Rhombs) and **Retro Web Audio SFX** synthesizer (`src/audio/sfx.ts`), both toggleable in Settings (off by default).
- Verified with 79/79 passing Vitest unit tests and clean `tsc -b && vite build`.

---

## Q12 — Scaling the Tiling Picker & Stage 5 Tiling Library
How should the tiling picker scale to ~30 tilings, and which additional Euclidean tilings should be added in Stage 5?

## D12 — Colorful Visual Tiling Gallery Modal + 12 New Tilings (30 Total)
*Refs: Q12, C17*
- Upgrade `TilingPicker` to a **Visual Tiling Gallery Modal** with category tabs (`All`, `Aperiodic`, `Regular`, `Archimedean`, `Laves Duals`, `Organic & Architectural`), instant search, Random picker, and **colorful per-tile-type SVG previews**.
- Add **+12 new tilings** (30 total): complete all 11 Regular + Archimedean tilings (`Elongated Triangular`, `Snub Trihexagonal`), complete all 8 Laves duals (`Deltoidal Trihexagonal`, `Kisrhombille`, `Tetrakis Square`, `Prismatic Pentagonal`, `Triakis Triangular`), plus `Conway–Radin Pinwheel`, `Chair (L-Tromino)`, `Voronoi (Lloyd-Relaxed)`, `Star-and-Cross`, and `Herringbone`.

## C18 — Shared Dual-Mesh Helper & Richer Tiling Categories
*Refs: D12*
- Add a shared `buildDualTiles(primalTiles, expectedDegree, classify)` helper in `meshBuilder.ts` so all Laves dual tilings are derived with 100% geometric exactness from their Archimedean primals.
- Expand `TilingCategory` to `'aperiodic' | 'regular' | 'archimedean' | 'laves' | 'organic'` so `TilingPicker` categorizes every tiling cleanly with zero hardcoded ID lists.

---

## C19 — Stage 5 Implemented and Verified (30 Euclidean Tilings + Colorful Gallery)
*Refs: D12, C18*
- Completed all 11 Regular + Archimedean tilings (`Elongated Triangular 3.3.3.4.4`, `Snub Trihexagonal 3.3.3.3.6`) and all 8 Laves dual tilings (`Deltoidal Trihexagonal`, `Kisrhombille`, `Tetrakis Square`, `Prismatic Pentagonal`, `Triakis Triangular`) via the shared `buildDualTiles` helper.
- Added `Conway–Radin Pinwheel`, `Chair (L-Tromino)`, `Voronoi (Lloyd-Relaxed Organic)`, `Star & Cross (Islamic)`, and `Herringbone Parquet` — bringing the library to **30 Euclidean tilings**.
- Upgraded `TilingPicker` to the **Visual Tiling Gallery Modal** with category tabs, instant search, `🎲 Random` picker, and vibrant color-coded SVG thumbnails.
- Verified with 115/115 passing Vitest unit tests and clean `tsc -b && vite build`.

---

## Q13 — Keep or Defer the Organic & Architectural Category?
Should the `Organic & Architectural` tab (Voronoi, Star & Cross, Herringbone) stay in the Stage 5 gallery or be deferred for later?

## D13 — Remove Organic & Architectural Category for Now (27 Mathematical Tilings)
*Refs: Q13, D12*
Remove the `Organic & Architectural` tab and its 3 tilings from the active registry and gallery (preserving them in git history `afc5705` for easy re-addition later) so Penrose Sweeper stays focused on the 27 classical mathematical tilings (`Aperiodic`, `Regular`, `Archimedean`, `Laves Duals`).

## C20 — Safe `localStorage` Fallback for Removed Tiling IDs
*Refs: D13*
Ensure `loadSettings()` / `getTilingGenerator()` gracefully falls back to `penrose-p3` if a player's saved `localStorage` pointed to a removed tiling ID.

---

## Q14 — First-Time User Onboarding / Introduction Overlay
How should first-time visitors be introduced to Penrose Sweeper's controls (27 tilings, Vertex/Edge adjacency, themes, Settings, and board interactions), and how should we remember that they've seen it?

## D14 — All-at-Once Annotated Spotlight Overlay with SVG Arrows & Versioned `localStorage` Timestamp
*Refs: Q14*
- Show an all-at-once translucent dark overlay over the live UI with curved SVG arrows pointing to 5 key areas (`Tiling`, `Neighbors`, `Theme`, `Settings`, and the `Board`), dismissed via **"Start Playing"**, `Esc`, or clicking the backdrop.
- Persist `{ version: 1, seenAt: "<ISO timestamp>" }` under `penrose-sweeper:intro:v1` in `localStorage`.
- Skip auto-opening when arriving via a shared board link (`?seed=...`), and add a `?` button in the top bar to re-open the intro anytime.

## C21 — DOM-Measured Arrows & Mobile Fallback
*Refs: D14*
Measure target element bounding boxes (`data-intro-target`) dynamically on mount and window resize so curved SVG arrows stay aligned across all 4 themes and viewport widths, falling back to a compact scrollable card list on narrow screens (`< 820px`).
