# Penrose Sweeper — Requirements (Rolling)

## Vision & Tribute
1. This is a browser-based Minesweeper game deployed on **GitHub Pages** (static site).
2. The game is a tribute to:
   - Classic **Minesweeper**
   - **Xbomb** (<https://www.linuxlinks.com/xbomb-minesweeper-game/>)
   - **Roger Penrose** and the mathematics of tilings.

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

## Future Stages (Roadmap)
- **Expanded Tiling Library:** Add as many tilings as possible via the pluggable generator interface, including:
  - Penrose P1 (Pentagons / Stars / Boats / Diamonds)
  - Archimedean / semi-regular tilings (e.g., Trihexagonal / Kagome, Truncated Square, Snub Square, Rhombitrihexagonal, etc.)
  - Dual / Laves tilings (e.g., Cairo Pentagonal, Floret Pentagonal, Rhombille)
  - Additional aperiodic tilings (e.g., Ammann–Beenker, Hat / Spectre aperiodic monotile)
- **Themes:** Retro X11 / Xbomb theme toggle (beveled gray tiles, 7-segment counters, classic smiley reset).
- **Enhanced Mobile / Touch Ergonomics:** Pinch-zoom, two-finger pan, long-press flagging.
- **Educational / Mathematical Overlays (optional):** Highlighting vertex stars, matching-rule arcs on Penrose tiles, and tiling info cards.
