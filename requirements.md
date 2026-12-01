# Penrose Sweeper — Requirements (Rolling)

## Vision & Tribute
1. This is a browser-based Minesweeper game deployed on **GitHub Pages** (static site).
2. The game is a tribute to:
   - Classic **Minesweeper**
   - **Xbomb** (<https://www.linuxlinks.com/xbomb-minesweeper-game/>)
   - **Roger Penrose** and all the mathematicians who worked on the mathematics of tilings.

---

## Stage 1 — Core Game & First Tiling Suite (Current Stage)

### 1. Tilings & Pluggable Architecture
- All tilings are generated through a unified, pluggable `TilingGenerator` interface producing a generic polygon mesh (tiles with vertices, centroid, tile-type metadata, and computed edge-sharing & vertex-sharing adjacency graphs).
- **Stage 1 tilings (5 total):**
  - **Regular tilings:** Square, Triangular, Hexagonal.
  - **Penrose tilings:** P3 (Thick & Thin Rhombs) and P2 (Kites & Darts).

### 2. Rectangular Board Fitting
- The playable subset of any tiling is selected by keeping **whole tiles whose centroids fall inside a target rectangle**, preserving complete tile geometry while fitting neatly into the rectangular board viewport.
- Boards are scaled and centered cleanly within the canvas viewport.

### 3. Neighbor / Adjacency Rules
- Each tiling defines a **per-tiling default** adjacency rule:
  - Square: vertex-sharing (8 neighbors)
  - Triangular: vertex-sharing (12 neighbors, classic Xbomb style)
  - Hexagonal: edge/vertex-sharing (identical, 6 neighbors)
  - Penrose P3 & P2: vertex-sharing default (with edge-sharing available)
- Players can **toggle between Vertex-sharing and Edge-sharing** whenever the two differ for the selected tiling.

### 4. Controls & Gameplay
- **Controls (Minesweeper / Xbomb style):**
  - Left-click: reveal tile
  - Right-click: toggle flag (`empty → flag → empty`), with an optional `?` question-mark cycle (`empty → flag → ? → empty`) configurable in settings
  - Middle-click or clicking a satisfied revealed number: chord reveal (auto-reveal unflagged neighbors when flagged count matches the tile's number)
  - Simple **Reveal / Flag mode toggle** button for touch/mobile play (desktop-first ergonomics in Stage 1).
- **First-click behavior:**
  - **Pure random** by default (authentic Xbomb style).
  - Configurable in settings: `Pure random` (default), `Safe first click` (first clicked tile is never a mine), or `Guaranteed opening` (first clicked tile and its neighbors have no mines).
- **Difficulty & Board Sizes:**
  - 3 presets (**Beginner**, **Intermediate**, **Expert**) calibrated to consistent tile counts and mine densities across all tilings.
  - **Custom** mode allowing user-selected board size / target tile count and mine density or mine count.
- **Game HUD & Flow:**
  - Remaining mines counter, elapsed timer, reset/new game control, win/loss states (revealing all mines on loss, auto-flagging remaining mines on win).

### 5. High Scores (Browser Storage)
- Stored in browser `localStorage`.
- Tracks the **Top 10 fastest win times** per `(tiling, difficulty preset, adjacency mode)`.
- Each entry records win time, date, and optional player name (custom boards are not ranked on preset leaderboards).

### 6. Visual Style & Tech Stack
- **Tech stack:** TypeScript + Vite + React, with Vitest for unit testing tiling geometry, adjacency graphs, and game logic.
- **Rendering:** HTML5 Canvas (2D) with HiDPI scaling, smooth pan/zoom for larger boards, hover highlight (including optional neighbor preview), and point-in-polygon hit-testing.
- **Theme (Stage 1):** Clean geometric / mathematical theme with subtle color differentiation between Penrose tile types (e.g., thick vs. thin rhomb, kite vs. dart), crisp borders, and classic Minesweeper number colors.
- **Deployment:** Static build configured with relative base path (`./`) and GitHub Actions workflow (`.github/workflows/deploy.yml`) for GitHub Pages.

---

## Stage 2 — Expanded Tilings, Multi-Theme System & Playtest UX (Current Stage)

### 1. Expanded Tiling Library (+6 Tilings, 11 Total)
All new tilings implement the unified `TilingGenerator` interface with whole-tile rectangular cropping and dual Vertex/Edge adjacency:
- **Archimedean / Semi-Regular:**
  - **Trihexagonal (Kagome):** Alternating regular hexagons and equilateral triangles.
  - **Truncated Square:** Regular octagons and squares.
  - **Snub Square:** Squares and equilateral triangles in the `3.3.4.3.4` vertex configuration.
- **Dual / Laves:**
  - **Cairo Pentagonal:** Iconic 5-sided pentagons (dual of Snub Square).
  - **Rhombille (Tumbling Blocks):** 60°/120° rhombs (dual of Trihexagonal).
- **Aperiodic:**
  - **Ammann–Beenker:** 8-fold octagonal aperiodic tiling of squares and 45°/135° rhombs.

### 2. Multi-Theme System (4 Themes, Persisted in `localStorage`)
Selectable from the UI header / Settings:
- **Geometric Light** *(default)*: Clean mathematical paper aesthetic.
- **Geometric Dark**: Deep slate/midnight palette with high-contrast numbers and subtle tile tinting.
- **Classic Windows (Win95/98)**: Authentic `#c0c0c0` 3D beveled chrome, classic `🙂 / 😮 / 😵 / 😎` smiley reset button, bold primary number colors, and a **retro-digital 7-segment LED clock & mine counter** (with unlit ghost segments and glowing red digits).
- **Retro X11 / Xbomb**: Authentic XBomb V2.2b X11 Athena look — pure white background and revealed tiles, crisp solid black borders, X11 checkerboard stipple fill on unrevealed tiles, bold monospace numbers, and `UXB :` / `Time :` counters.

### 3. Playtest Gameplay & UX Upgrades
- **Tiling Picker with Hover Preview:** Custom grouped tiling selector showing a crisp SVG geometric preview picture when hovering/focusing each tiling.
- **Chord Press-Preview:** Pressing down on a revealed number (or holding middle-click / left+right) visually highlights/depresses its unrevealed neighbor targets before releasing.
- **Shareable Board Seeds:** "Copy Link" button encoding `?tiling=...&diff=...&adj=...&seed=...` (plus custom parameters if applicable) in the URL so any player can load and race the exact same board geometry.
- **Hovered Tile Degree Readout:** Subtle readout in the footer/HUD showing the hovered tile's type and active neighbor count (e.g., `Thin Rhomb · 9 neighbors`).

---

## Stage 3 — Landmark Tilings (Hat Monotile & Penrose P1), 3BV Stats, Shortcuts & Touch (Current Stage)

### 1. Landmark Tilings (+4 Tilings, 15 Total)
All new tilings implement the unified `TilingGenerator` interface (automatically getting hover SVG previews, rectangular cropping, and dual Vertex/Edge adjacency):
- **Einstein "Hat" Monotile (2023):** The 13-sided aperiodic polykite (unreflected hats + subtly tinted rare mirror-reflected anti-hats) generated via the Smith–Myers–Kaplan–Goodman-Strauss metatile substitution system.
- **Penrose P1 (Pentagons, Stars, Boats & Diamonds):** Roger Penrose's original 1974 aperiodic tiling, completing the P1/P2/P3 Penrose trilogy.
- **Floret Pentagonal:** 6-fold floral Laves tiling (exact geometric dual of Snub Trihexagonal).
- **Rhombitrihexagonal (`3.4.6.4`):** 3-shape Archimedean tiling of regular hexagons, squares, and equilateral triangles.

### 2. Speed-Sweeping & 3BV Stats
- **Keyboard Shortcuts:** `R` (New Game), `F` (Fit View), `Space` (Flag unrevealed tile or Chord revealed number under the cursor; disabled while typing in inputs).
- **Graph-Generalized 3BV & Efficiency:** Compute exact **3BV** (minimum left-clicks required to clear the board: count of 0-opening connected components + non-zero safe tiles not adjacent to any 0-tile) and display **3BV** and **3BV/s** on win and in High Scores entries.

### 3. Mobile / Touch Ergonomics
- **Long-press (~400ms)** on a tile to toggle flag on touch devices.
- **Two-finger pinch-zoom & pan** on the HTML5 Canvas board.

---

## Stage 4 — Chiral Spectre Monotile, Dodecagonal Tilings, No-Guess Solver, Arcs & SFX (Current Stage)

### 1. New Euclidean Tilings (+3 Tilings, 18 Total)
Penrose Sweeper stays focused on Euclidean tilings (hyperbolic Poincaré disk deferred to a potential separate app):
- **Chiral "Spectre" Monotile (2023):** The 14-sided chiral aperiodic monotile (`Tile(1,1)` / Spectre) that tiles the plane aperiodically with **zero mirror reflections** (rotations and translations only).
- **Truncated Hexagonal (`3.12.12`):** Archimedean tiling of regular dodecagons and equilateral triangles.
- **Truncated Trihexagonal (`4.6.12`):** Archimedean 3-shape tiling of regular dodecagons, hexagons, and squares.

### 2. Optional "No-Guess" (Pure Deduction) Mode
- Available as a 4th first-click / generation mode in Settings (`Pure random` remains the default).
- Uses a tiling-agnostic constraint-propagation & coupled-subset solver to generate a mine layout guaranteed to be **100% logically solvable** from the player's first click without guessing.

### 3. Optional Mathematical Overlay & Retro Audio
- **Penrose Matching-Rule Arcs (optional toggle, off by default):** Subtle red/blue Conway/Penrose matching arcs rendered on Penrose P2 (Kites & Darts) and P3 (Rhombs) tiles so players can see the aperiodic forcing rules in action.
- **Retro Web Audio SFX (optional toggle, off by default):** Zero-dependency synthesized audio feedback (reveal click, flag tick, chord cascade, win chime, mine explosion).

---

## Stage 5 — Complete Uniform & Laves Library, Wild Aperiodic Pack & Colorful Tiling Gallery (Complete)

### 1. Visual Tiling Gallery Modal with Colorful Previews
- Replace the compact dropdown with a full **Visual Tiling Gallery Modal** supporting:
  - Category tabs: `All`, `Aperiodic (8)`, `Regular (3)`, `Archimedean (8)`, `Laves Duals (8)`
  - Instant search/filter box and a **Random Tiling** picker
  - **Colorful live SVG previews** assigning distinct, harmonious colors per tile shape/orientation so every tiling's geometry pops in the gallery.

### 2. +9 New Mathematical Euclidean Tilings (27 Total)
- **Complete All 11 Regular + Archimedean Tilings (+2):**
  - **Elongated Triangular (`3.3.3.4.4`)**
  - **Snub Trihexagonal (`3.3.3.3.6`)**
- **Complete All 8 Laves Dual Tilings (+5):**
  - **Deltoidal Trihexagonal (`V3.4.6.4`)** — dual of Rhombitrihexagonal
  - **Kisrhombille (`V4.6.12`)** — dual of Truncated Trihexagonal
  - **Tetrakis Square (`V4.8.8`)** — dual of Truncated Square
  - **Prismatic Pentagonal (`V3.3.3.4.4`)** — dual of Elongated Triangular
  - **Triakis Triangular (`V3.12.12`)** — dual of Truncated Hexagonal
- **Aperiodic & Substitution (+2):**
  - **Conway–Radin Pinwheel** — `1 : 2 : √5` right triangles in infinitely many orientations
  - **Chair (L-Tromino)** — classic non-periodic L-tromino substitution tiling

---

## Stage 6 — First-Time Interactive Introduction Overlay (Current Stage)

### 1. All-at-Once Annotated Spotlight Overlay
- On a player's first visit, display a translucent dark overlay over the live UI with curved SVG arrows pointing simultaneously to 5 key areas:
  1. **Tiling Gallery (`Tiling`)** — Browse 27 aperiodic, regular, Archimedean & Laves tilings
  2. **Neighbors (`Vertex` / `Edge`)** — Toggle whether corner-touching tiles count as neighbors
  3. **Themes (`Theme`)** — Switch between Light, Dark, Classic Win95, and XBomb X11
  4. **Settings (`Settings`)** — Enable No-Guess mode, Penrose matching arcs, or retro SFX
  5. **The Board** — Left-click reveal, right-click flag, chord on numbers, scroll to zoom / drag to pan, hover highlights neighbors
- Includes a prominent **"Start Playing"** button and supports dismissing via `Esc` or clicking the backdrop.
- Gracefully adapts on narrow/mobile viewports into a clean compact card list so callouts never overlap.

### 2. Persistence & Re-opening
- Persist `{ version: 1, seenAt: "<ISO timestamp>" }` in `localStorage` (`penrose-sweeper:intro:v1`) when dismissed so returning visitors are not interrupted again.
- Skip auto-opening when the user arrives via a shared board link (`?seed=...`).
- Add a **`?`** help button in the top toolbar so anyone can re-open the introduction overlay at any time.

---

## Future Stages (Roadmap)
- **Organic & Architectural Tilings (Deferred):** Voronoi (Lloyd-Relaxed), Islamic Star & Cross, Herringbone Parquet.
- **Separate Hyperbolic App:** Potential future companion app for Poincaré disk tilings (`{7,3}`, `{5,4}`, `{4,5}`).
