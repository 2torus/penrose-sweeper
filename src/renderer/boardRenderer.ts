import { getNeighbors } from '../game/engine';
import type { GameState } from '../game/types';
import type { Tile } from '../tilings/types';
import type { Camera } from './camera';
import { getThemePalette, type CanvasThemePalette, type ThemeId } from './themes';

let cachedStippleNormal: HTMLCanvasElement | null = null;
let cachedStippleLight: HTMLCanvasElement | null = null;

function getX11StipplePattern(
  ctx: CanvasRenderingContext2D,
  variant: 'normal' | 'light',
  scale: number,
  offsetX: number,
  offsetY: number,
): CanvasPattern | null {
  if (typeof document === 'undefined') return null;

  if (variant === 'normal' && !cachedStippleNormal) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const g = c.getContext('2d');
    if (g) {
      // Classic X11 50% checkerboard stipple (2x2 pattern tiled in 4x4)
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 4, 4);
      g.fillStyle = '#2b2b2b';
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          if ((x + y) % 2 === 0) g.fillRect(x, y, 1, 1);
        }
      }
    }
    cachedStippleNormal = c;
  }

  if (variant === 'light' && !cachedStippleLight) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const g = c.getContext('2d');
    if (g) {
      // Subtle lighter stipple for hover/secondary tiles
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 4, 4);
      g.fillStyle = '#4a4a4a';
      g.fillRect(0, 0, 1, 1);
      g.fillRect(2, 0, 1, 1);
      g.fillRect(1, 2, 1, 1);
      g.fillRect(3, 2, 1, 1);
    }
    cachedStippleLight = c;
  }

  const src = variant === 'normal' ? cachedStippleNormal : cachedStippleLight;
  if (!src) return null;
  const pat = ctx.createPattern(src, 'repeat');
  if (pat && typeof DOMMatrix !== 'undefined' && pat.setTransform) {
    // Undo world transform so stipple pixels remain crisp 1:1 screen pixels
    const inv = 1 / scale;
    pat.setTransform(new DOMMatrix().translate(-offsetX * inv, -offsetY * inv).scale(inv, inv));
  }
  return pat;
}

function tracePolygon(ctx: CanvasRenderingContext2D, tile: Tile): void {
  const verts = tile.vertices;
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < verts.length; i++) {
    ctx.lineTo(verts[i].x, verts[i].y);
  }
  ctx.closePath();
}

/**
 * Draws a chunky, sculptural 3D raised polygonal tile with tall mitered trapezoidal
 * bevel faces shaded by per-face perpendicular linear gradients (gradually ramping from
 * the outer base edge up into the raised top plateau) and directional top-left lighting.
 */
function drawPolygonBevel(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  baseFill: string,
  scale: number,
): void {
  const verts = tile.vertices;
  const n = verts.length;
  const cx = tile.centroid.x;
  const cy = tile.centroid.y;

  // Larger, bolder 3D height: ~36% of inscribed radius, up to ~10px in screen space
  const targetWorldBevel = Math.max(3.5, Math.min(10.5, scale * tile.labelRadius * 0.36)) / scale;
  const maxFrac = Math.min(0.42, targetWorldBevel / Math.max(1e-6, tile.labelRadius));

  const inner: { x: number; y: number }[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const v = verts[i];
    inner[i] = {
      x: v.x + (cx - v.x) * maxFrac,
      y: v.y + (cy - v.y) * maxFrac,
    };
  }

  // Light direction from top-left (-1/sqrt2, -1/sqrt2) in screen Y-down coords
  const lx = -Math.SQRT1_2;
  const ly = -Math.SQRT1_2;

  ctx.save();
  // Draw each edge's mitered trapezoidal bevel with a smooth gradient from outer edge -> plateau
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const ia = inner[i];
    const ib = inner[(i + 1) % n];

    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const elen = Math.hypot(ex, ey);
    if (elen < 1e-9) continue;

    let nx = ey / elen;
    let ny = -ex / elen;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    if (nx * (mx - cx) + ny * (my - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }

    const imx = (ia.x + ib.x) * 0.5;
    const imy = (ia.y + ib.y) * 0.5;

    // Directional lighting factor t in [0, 1]: 1 = bright top-left, 0 = deep bottom-right
    const dot = nx * lx + ny * ly;
    const t = Math.max(0, Math.min(1, 0.5 + 0.5 * dot));

    // Outer edge luminance has strong contrast (#4c4c4c .. #ffffff);
    // inner edge blends gradually toward the #c0c0c0 (192) top plateau
    const outerLum = Math.round(76 + Math.pow(t, 0.9) * (255 - 76));
    const midLum = Math.round(118 + t * (234 - 118));
    const innerLum = Math.round(168 + t * (212 - 168));

    const grad = ctx.createLinearGradient(mx, my, imx, imy);
    grad.addColorStop(0, `rgb(${outerLum}, ${outerLum}, ${outerLum})`);
    grad.addColorStop(0.55, `rgb(${midLum}, ${midLum}, ${midLum})`);
    grad.addColorStop(1, `rgb(${innerLum}, ${innerLum}, ${innerLum})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(ib.x, ib.y);
    ctx.lineTo(ia.x, ia.y);
    ctx.closePath();
    ctx.fill();
  }

  // Raised top plateau with a subtle gradual top-left -> bottom-right sheen
  const r = tile.labelRadius * (1 - maxFrac);
  const topGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  topGrad.addColorStop(0, '#d2d2d2');
  topGrad.addColorStop(0.5, baseFill);
  topGrad.addColorStop(1, '#b4b4b4');

  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(inner[0].x, inner[0].y);
  for (let i = 1; i < n; i++) {
    ctx.lineTo(inner[i].x, inner[i].y);
  }
  ctx.closePath();
  ctx.fill();

  // Sharp 3D ridge lines: corner miter creases (outer -> inner) + top plateau rim
  const ridgeW = 0.9 / scale;
  ctx.lineWidth = ridgeW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const ia = inner[i];
    const ib = inner[(i + 1) % n];

    // Corner miter ridge from outer corner to plateau corner
    const cnx = a.x - cx;
    const cny = a.y - cy;
    const clen = Math.hypot(cnx, cny) || 1;
    const cDot = (cnx / clen) * lx + (cny / clen) * ly;
    ctx.strokeStyle =
      cDot > 0.15
        ? 'rgba(255, 255, 255, 0.72)'
        : cDot < -0.15
          ? 'rgba(48, 48, 48, 0.58)'
          : 'rgba(96, 96, 96, 0.35)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(ia.x, ia.y);
    ctx.stroke();

    // Top plateau rim ridge
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const elen = Math.hypot(ex, ey) || 1;
    let nx = ey / elen;
    let ny = -ex / elen;
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    if (nx * (mx - cx) + ny * (my - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const eDot = nx * lx + ny * ly;
    ctx.strokeStyle =
      eDot > 0
        ? `rgba(255, 255, 255, ${(0.35 + 0.5 * eDot).toFixed(2)})`
        : `rgba(55, 55, 55, ${(0.28 + 0.45 * -eDot).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(ia.x, ia.y);
    ctx.lineTo(ib.x, ib.y);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFlag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  palette: CanvasThemePalette,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = palette.flagPole;
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, r * 0.52);
  ctx.lineTo(-r * 0.18, -r * 0.52);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.45, r * 0.52);
  ctx.lineTo(r * 0.25, r * 0.52);
  ctx.stroke();

  ctx.fillStyle = palette.flagPennant;
  ctx.beginPath();
  ctx.moveTo(-r * 0.14, -r * 0.52);
  ctx.lineTo(r * 0.56, -r * 0.18);
  ctx.lineTo(-r * 0.14, r * 0.14);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawMine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  palette: CanvasThemePalette,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = palette.mineColor;
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const angle = (Math.PI / 4) * i;
    const dx = Math.cos(angle) * r * 0.65;
    const dy = Math.sin(angle) * r * 0.65;
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
  }

  ctx.fillStyle = palette.mineColor;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.mineGlint;
  ctx.beginPath();
  ctx.arc(-r * 0.14, -r * 0.14, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawWrongFlagCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  palette: CanvasThemePalette,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = palette.wrongFlagColor;
  ctx.lineWidth = Math.max(1.8, r * 0.2);
  ctx.lineCap = 'round';
  const s = r * 0.55;
  ctx.beginPath();
  ctx.moveTo(-s, -s);
  ctx.lineTo(s, s);
  ctx.moveTo(s, -s);
  ctx.lineTo(-s, s);
  ctx.stroke();
  ctx.restore();
}

export interface PenroseArcSpec {
  readonly center: { readonly x: number; readonly y: number };
  readonly radius: number;
  readonly kind: 'red' | 'blue';
}

/**
 * Computes the exact Penrose P2 / P3 matching-rule circular arcs for a tile.
 * Across every valid shared edge, arcs of the same color meet at identical points.
 */
export function getPenroseMatchingArcs(tile: Tile): readonly PenroseArcSpec[] {
  const tt = tile.tileType;
  if (tt !== 'thick-rhomb' && tt !== 'thin-rhomb' && tt !== 'kite' && tt !== 'dart') {
    return [];
  }
  const verts = tile.vertices;
  if (verts.length !== 4) return [];

  const PHI = 1.618033988749895;

  if (tt === 'thick-rhomb') {
    // penroseP3 preserves vertices[0] = B (72°, red/a-b side) and vertices[2] = C (72°, blue/a-c side)
    const edge = Math.hypot(verts[1].x - verts[0].x, verts[1].y - verts[0].y);
    return [
      { center: verts[0], radius: edge * 0.65, kind: 'red' },
      { center: verts[2], radius: edge * 0.22, kind: 'blue' },
    ];
  }

  if (tt === 'thin-rhomb') {
    // penroseP3 preserves vertices[0] = B (144°, red/a-b side) and vertices[2] = C (144°, blue/a-c side).
    // Across a shared thick-thin a-b edge, B_thick = A_thin and A_thick = B_thin, so r_thin_red = 1 - r_thick_red.
    // Across a shared thick-thin a-c edge, C_thick = C_thin, so r_thin_blue = r_thick_blue.
    const edge = Math.hypot(verts[1].x - verts[0].x, verts[1].y - verts[0].y);
    return [
      { center: verts[0], radius: edge * 0.35, kind: 'red' },
      { center: verts[2], radius: edge * 0.22, kind: 'blue' },
    ];
  }

  // Penrose P2 (Kite & Dart): identify tail/reflex (largest interior angle) and opposite apex
  const angles: number[] = [];
  const edgeLens: number[] = [];
  for (let i = 0; i < 4; i++) {
    const prev = verts[(i + 3) % 4];
    const curr = verts[i];
    const next = verts[(i + 1) % 4];
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    edgeLens.push(Math.hypot(v2x, v2y));
    const cross = v2x * v1y - v2y * v1x;
    const dot = v1x * v2x + v1y * v2y;
    let ang = Math.atan2(cross, dot);
    if (ang < 0) ang += Math.PI * 2;
    angles.push(ang);
  }

  let maxIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (angles[i] > angles[maxIdx]) maxIdx = i;
  }
  const apexIdx = (maxIdx + 2) % 4;
  const shortEdge = Math.min(...edgeLens);
  const longEdge = Math.max(...edgeLens);

  if (tt === 'kite') {
    return [
      { center: verts[maxIdx], radius: shortEdge * (1 / PHI), kind: 'red' },
      { center: verts[apexIdx], radius: longEdge * (1 / (PHI * PHI)), kind: 'blue' },
    ];
  }

  // dart
  return [
    { center: verts[maxIdx], radius: shortEdge * (1 - 1 / PHI), kind: 'red' },
    { center: verts[apexIdx], radius: longEdge * (1 / PHI), kind: 'blue' },
  ];
}

/**
 * Draws classic Penrose matching-rule circular arcs clipped to each Penrose P2/P3 tile.
 * Red and blue ribbons flow continuously across every valid aperiodic Penrose join.
 */
function drawPenroseMatchingArcs(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  scale: number,
  isDark: boolean,
): void {
  const arcs = getPenroseMatchingArcs(tile);
  if (arcs.length === 0) return;

  const redColor = isDark ? 'rgba(248, 113, 113, 0.55)' : 'rgba(220, 38, 38, 0.48)';
  const blueColor = isDark ? 'rgba(96, 165, 250, 0.55)' : 'rgba(37, 99, 235, 0.48)';

  ctx.save();
  tracePolygon(ctx, tile);
  ctx.clip();
  ctx.lineWidth = Math.max(1.2, Math.min(2.2, scale * 0.045)) / scale;

  for (const arc of arcs) {
    ctx.strokeStyle = arc.kind === 'red' ? redColor : blueColor;
    ctx.beginPath();
    ctx.arc(arc.center.x, arc.center.y, arc.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export interface RenderOptions {
  readonly hoveredTileId: number | null;
  readonly highlightNeighbors: boolean;
  readonly showPenroseArcs: boolean;
  readonly chordPreviewIds: ReadonlySet<number>;
  readonly theme: ThemeId;
}

export function renderBoard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  state: GameState,
  options: RenderOptions,
): void {
  const palette = getThemePalette(options.theme);

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);

  const neighborSet = new Set<number>();
  if (options.highlightNeighbors && options.hoveredTileId !== null) {
    for (const nb of getNeighbors(state.mesh, options.hoveredTileId, state.adjacencyMode)) {
      neighborSet.add(nb);
    }
  }

  const isLost = state.status === 'lost';

  // World-space pass for tile fills and crisp borders
  ctx.save();
  ctx.translate(camera.offsetX, camera.offsetY);
  ctx.scale(camera.scale, camera.scale);

  const strokeWidth = palette.stipplePattern
    ? 1.5 / camera.scale
    : Math.max(0.75, Math.min(1.6, camera.scale * 0.035)) / camera.scale;
  ctx.lineJoin = 'round';

  const stippleNormal = palette.stipplePattern
    ? getX11StipplePattern(ctx, 'normal', camera.scale, camera.offsetX, camera.offsetY)
    : null;
  const stippleLight = palette.stipplePattern
    ? getX11StipplePattern(ctx, 'light', camera.scale, camera.offsetX, camera.offsetY)
    : null;

  for (const tile of state.mesh.tiles) {
    const id = tile.id;
    const isRevealed = state.revealed[id] === 1;
    const isMine = state.mines[id] === 1;
    const isExploded = state.explodedTileId === id;
    const isHovered = options.hoveredTileId === id;
    const isNeighbor = neighborSet.has(id);
    const isChordPreview = options.chordPreviewIds.has(id);

    tracePolygon(ctx, tile);

    if (isExploded) {
      ctx.fillStyle = palette.explodedFill;
    } else if (isLost && isMine && state.marks[id] !== 'flag') {
      ctx.fillStyle = palette.lostMineFill;
    } else if (isChordPreview) {
      ctx.fillStyle = palette.chordPreviewFill;
    } else if (isRevealed) {
      ctx.fillStyle = palette.revealedFill(tile.tileType, isNeighbor);
    } else if (palette.stipplePattern && stippleNormal && !isHovered && !isNeighbor) {
      const isSecondary =
        tile.tileType === 'thin-rhomb' ||
        tile.tileType === 'dart' ||
        tile.tileType === 'ab-rhomb' ||
        tile.tileType === 'rhomb-1' ||
        tile.tileType === 'hat-reflected' ||
        tile.tileType === 'spectre-mystic' ||
        tile.tileType === 'p1-diamond' ||
        tile.tileType === 'p1-boat' ||
        tile.tileType === 'p1-star' ||
        tile.tileType === 'floret-b';
      ctx.fillStyle = isSecondary && stippleLight ? stippleLight : stippleNormal;
    } else {
      ctx.fillStyle = palette.unrevealedFill(tile.tileType, isHovered, isNeighbor);
    }
    ctx.fill();

    // 3D raised trapezoidal bevels for unrevealed tiles on Win95 theme
    if (palette.bevel3d && !isRevealed && !isChordPreview && !(isLost && isMine)) {
      const topFill = palette.unrevealedFill(tile.tileType, isHovered, isNeighbor);
      drawPolygonBevel(ctx, tile, topFill, camera.scale);
      ctx.strokeStyle = 'rgba(52, 52, 52, 0.65)';
      ctx.lineWidth = 0.9 / camera.scale;
      tracePolygon(ctx, tile);
      ctx.stroke();
    } else {
      ctx.strokeStyle = isRevealed ? palette.borderRevealed : palette.borderUnrevealed;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }

    if (options.showPenroseArcs) {
      drawPenroseMatchingArcs(ctx, tile, camera.scale, options.theme === 'dark');
    }
  }

  // Chord press-preview outlines
  if (options.chordPreviewIds.size > 0) {
    ctx.strokeStyle = palette.chordPreviewStroke;
    ctx.lineWidth = 2.0 / camera.scale;
    for (const cid of options.chordPreviewIds) {
      tracePolygon(ctx, state.mesh.tiles[cid]);
      ctx.stroke();
    }
  }

  // Highlight hovered tile & active neighbors border subtly on top
  if (options.hoveredTileId !== null) {
    if (options.highlightNeighbors) {
      ctx.strokeStyle = palette.neighborStroke;
      ctx.lineWidth = 1.6 / camera.scale;
      for (const nb of neighborSet) {
        tracePolygon(ctx, state.mesh.tiles[nb]);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = palette.hoverStroke;
    ctx.lineWidth = 2.1 / camera.scale;
    tracePolygon(ctx, state.mesh.tiles[options.hoveredTileId]);
    ctx.stroke();
  }

  ctx.restore();

  // Screen-space pass for sharp numbers, flags, and mines
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const tile of state.mesh.tiles) {
    const id = tile.id;
    const sx = tile.centroid.x * camera.scale + camera.offsetX;
    const sy = tile.centroid.y * camera.scale + camera.offsetY;
    const pixelRadius = tile.labelRadius * camera.scale;

    if (pixelRadius < 3.5) continue;

    const isRevealed = state.revealed[id] === 1;
    const isMine = state.mines[id] === 1;
    const mark = state.marks[id];

    if (isLost && isMine && mark !== 'flag') {
      drawMine(ctx, sx, sy, Math.min(pixelRadius * 0.9, 18), palette);
    } else if (isLost && !isMine && mark === 'flag') {
      drawFlag(ctx, sx, sy, Math.min(pixelRadius * 0.85, 16), palette);
      drawWrongFlagCross(ctx, sx, sy, Math.min(pixelRadius * 0.9, 16), palette);
    } else if (!isRevealed) {
      if (mark === 'flag') {
        drawFlag(ctx, sx, sy, Math.min(pixelRadius * 0.85, 16), palette);
      } else if (mark === 'question') {
        const fontSize = Math.max(9, Math.min(pixelRadius * 1.35, 24));
        ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = palette.questionColor;
        ctx.fillText('?', sx, sy + 0.5);
      }
    } else if (!isMine) {
      const count = state.adjacentMines[id];
      if (count > 0) {
        const fontSize = Math.max(9, Math.min(pixelRadius * 1.4, 26));
        const fontFamily = palette.monoNumbers
          ? "ui-monospace, 'DejaVu Sans Mono', Menlo, Consolas, monospace"
          : 'ui-sans-serif, system-ui, -apple-system, sans-serif';
        ctx.font = `700 ${fontSize}px ${fontFamily}`;
        ctx.fillStyle = palette.numberColors[count] ?? palette.defaultNumberColor;
        ctx.fillText(String(count), sx, sy + 0.5);
      }
    }
  }

  ctx.restore();
}
