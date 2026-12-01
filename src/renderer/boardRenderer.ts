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
 * Draws a subtle 3D polygonal bevel along the interior edges of an unrevealed tile
 * for retro Win95 / Xbomb themes: edges facing top-left get a bright highlight,
 * edges facing bottom-right get a dark shadow.
 */
function drawPolygonBevel(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  palette: CanvasThemePalette,
  scale: number,
): void {
  const verts = tile.vertices;
  const n = verts.length;
  const cx = tile.centroid.x;
  const cy = tile.centroid.y;
  const inset = Math.min(0.14, 2.0 / Math.max(12, scale * tile.labelRadius));
  const lineW = Math.max(1.1, Math.min(2.2, scale * 0.055)) / scale;

  ctx.save();
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';

  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    // Outward normal for CCW polygon edge a->b is (dy, -dx) in standard coords;
    // in screen Y-down coords, CCW in math coords has centroid to one side, so compute
    // outward normal directly away from centroid.
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const nx = mx - cx;
    const ny = my - cy;

    // Light comes from top-left (-1, -1)
    const isLit = nx + ny < 0;
    ctx.strokeStyle = isLit ? palette.bevelLight : palette.bevelDark;

    const ax = a.x + (cx - a.x) * inset;
    const ay = a.y + (cy - a.y) * inset;
    const bx = b.x + (cx - b.x) * inset;
    const by = b.y + (cy - b.y) * inset;

    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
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

export interface RenderOptions {
  readonly hoveredTileId: number | null;
  readonly highlightNeighbors: boolean;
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
        tile.tileType === 'p1-diamond' ||
        tile.tileType === 'p1-boat' ||
        tile.tileType === 'p1-star' ||
        tile.tileType === 'floret-b';
      ctx.fillStyle = isSecondary && stippleLight ? stippleLight : stippleNormal;
    } else {
      ctx.fillStyle = palette.unrevealedFill(tile.tileType, isHovered, isNeighbor);
    }
    ctx.fill();

    // 3D beveled raised edges for unrevealed tiles on Win95 / Xbomb themes
    if (palette.bevel3d && !isRevealed && !isChordPreview && !(isLost && isMine)) {
      drawPolygonBevel(ctx, tile, palette, camera.scale);
    }

    ctx.strokeStyle = isRevealed ? palette.borderRevealed : palette.borderUnrevealed;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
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
