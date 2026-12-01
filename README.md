# Penrose Sweeper

**Minesweeper on 27 Regular, Archimedean, Laves, and Aperiodic Euclidean Tilings.**

A browser-based tribute to:
- Classic **Minesweeper**
- **XBomb** (<https://www.linuxlinks.com/xbomb-minesweeper-game/>)
- **Roger Penrose** and all the mathematicians who worked on the mathematics of tilings

▶ **Play online:** <https://2torus.github.io/penrose-sweeper/>

---

## Vibe-Coded Note

This entire project—including all 27 Euclidean tiling generators, 106 unit tests, 4 themes, No-Guess solver, retro Web Audio SFX, and 3 automated browser playtest rounds—was **100% vibe-coded** collaboratively in **Google Antigravity** using **Gemini 4 Neon** (with a **Gemini Flash** browser subagent acting as our nostalgic playtester).

- **Estimated token usage:** ~1.5M total tokens (~1.4M cumulative context/input tokens + ~75k generated output tokens) across 5 rolling stages and 3 live playtest passes.

---

## Features

### 27 Mathematical Euclidean Tilings (Colorful Visual Tiling Gallery)
Browse by category, filter with instant search, or roll a **🎲 Random** board:
- **Aperiodic & Substitution (8):** Penrose P3 (Thick & Thin Rhombs), Penrose P2 (Kites & Darts), Penrose P1 (Pentagons, Stars, Boats & Diamonds), Einstein "Hat" Monotile (2023), Chiral "Spectre" Monotile (2023), Ammann–Beenker (8-fold Octagonal), Conway–Radin Pinwheel, Chair (L-Tromino)
- **Regular / XBomb Classic (3):** Square, Triangular, Hexagonal
- **Archimedean / Semi-Regular (8 — complete set):** Trihexagonal (Kagome), Truncated Square (`4.8.8`), Snub Square (`3.3.4.3.4`), Elongated Triangular (`3.3.3.4.4`), Rhombitrihexagonal (`3.4.6.4`), Truncated Hexagonal (`3.12.12`), Truncated Trihexagonal (`4.6.12`), Snub Trihexagonal (`3.3.3.3.6`)
- **Laves Duals (8 — complete set):** Cairo Pentagonal, Rhombille (Tumbling Blocks), Floret Pentagonal, Deltoidal Trihexagonal, Kisrhombille, Tetrakis Square, Prismatic Pentagonal, Triakis Triangular

### 4 Visual Themes
- **Geometric Light** — crisp mathematical paper aesthetic
- **Geometric Dark** — high-contrast midnight slate palette
- **Classic Windows (95)** — sculptural 3D polygonal keycap bevels with miter ridges, SVG retro-digital 7-segment red LED mine counter & clock, and reactive `🙂 / 😮 / 😵 / 😎` smiley reset
- **Retro X11 / Xbomb** — authentic XBomb V2.2b look with pure white revealed tiles, solid black borders, screen-aligned X11 checkerboard stipples, and `UXB :` / `Time :` counters

### Gameplay & Math Tools
- **Vertex vs. Edge Adjacency Toggle:** Switch between vertex-sharing and edge-sharing neighborhoods on any tiling where they differ, with live hover neighbor highlighting and tile-degree readout.
- **4 First-Click / Generation Modes:** **Pure random** (classic Xbomb default), **Safe first click**, **Guaranteed opening (0-cascade)**, and **No-Guess (pure deduction)** powered by a tiling-agnostic constraint-propagation & subset solver.
- **Penrose Matching-Rule Arcs:** Optional red/blue matching arcs on Penrose P2 & P3 tiles.
- **3BV & High Scores:** Graph-generalized **3BV** and **3BV/s** stats plus Top 10 fastest win leaderboards per `(tiling, difficulty, adjacency)` stored in browser `localStorage`.
- **Shareable Seed URLs:** Copy a deterministic `?tiling=...&diff=...&adj=...&seed=...` link to race the exact same board patch.
- **Optional Retro Web Audio SFX:** Zero-dependency synthesized clicks, flag ticks, chord chimes, win arpeggio, and mine boom (off by default).

---

## Controls

| Action | Desktop | Touch |
| :--- | :--- | :--- |
| Reveal tile | Left-click | Tap (in Reveal Mode) |
| Flag / Cycle `?` | Right-click or `Space` (hover) | Long-press (~400ms) or Flag Mode toggle |
| Chord reveal | Middle-click, Left+Right, click satisfied number, or `Space` | Tap satisfied number |
| Zoom & Pan | Mouse wheel + Drag | Two-finger pinch-zoom & pan |
| New Game / Fit View | `R` / `F` | HUD buttons |

---

## Local Development

```bash
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit suite (106 tests across all 27 tilings & game engine)
npm run build    # Type-check and build static site into dist/
```

Deployment to GitHub Pages is automated via [.github/workflows/deploy.yml](.github/workflows/deploy.yml) on push to `master`/`main`.
