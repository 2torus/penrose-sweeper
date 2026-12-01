import { getNeighbors } from '../game/engine';
import type { GameState } from '../game/types';
import type { Tile } from '../tilings/types';
import type { Camera } from './camera';

const NUMBER_COLORS: Record<number, string> = {
  1: '#1d4ed8', // royal blue
  2: '#15803d', // forest green
  3: '#dc2626', // crimson
  4: '#4338ca', // indigo
  5: '#991b1b', // maroon
  6: '#0f766e', // teal
  7: '#1e293b', // charcoal
  8: '#475569', // slate
  9: '#7c2d12', // burnt umber
  10: '#6b21a8', // purple
  11: '#be185d', // magenta
  12: '#0369a1', // deep sky
};

function getNumberColor(n: number): string {
  return NUMBER_COLORS[n] ?? '#0f172a';
}

function getUnrevealedFill(tileType: string, isHovered: boolean, isNeighborHighlight: boolean): string {
  if (isHovered) {
    return '#b6cbe2';
  }
  if (isNeighborHighlight) {
    return '#c5d7ea';
  }
  switch (tileType) {
    case 'thick-rhomb':
    case 'kite':
      return '#cbd8e6';
    case 'thin-rhomb':
    case 'dart':
      return '#dce6f0';
    case 'tri-up':
      return '#cfdbe8';
    case 'tri-down':
      return '#d9e3ee';
    default:
      return '#d4dfeb';
  }
}

function getRevealedFill(tileType: string, isNeighborHighlight: boolean): string {
  if (isNeighborHighlight) {
    return '#edf4fc';
  }
  switch (tileType) {
    case 'thick-rhomb':
    case 'kite':
      return '#f8fafc';
    case 'thin-rhomb':
    case 'dart':
      return '#f1f5f9';
    default:
      return '#f8fafc';
  }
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

function drawFlag(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Pole
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, r * 0.52);
  ctx.lineTo(-r * 0.18, -r * 0.52);
  ctx.stroke();

  // Base
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, r * 0.52);
  ctx.lineTo(r * 0.25, r * 0.52);
  ctx.stroke();

  // Pennant
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.moveTo(-r * 0.14, -r * 0.52);
  ctx.lineTo(r * 0.56, -r * 0.18);
  ctx.lineTo(-r * 0.14, r * 0.14);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawMine(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Spikes
  ctx.strokeStyle = '#0f172a';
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

  // Body
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Highlight glint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.14, -r * 0.14, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawWrongFlagCross(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#dc2626';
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
}

export function renderBoard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  state: GameState,
  options: RenderOptions,
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Subtle geometric paper background
  ctx.fillStyle = '#eef2f7';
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

  const strokeWidth = Math.max(0.75, Math.min(1.6, camera.scale * 0.035)) / camera.scale;
  ctx.lineJoin = 'round';

  for (const tile of state.mesh.tiles) {
    const id = tile.id;
    const isRevealed = state.revealed[id] === 1;
    const isMine = state.mines[id] === 1;
    const isExploded = state.explodedTileId === id;
    const isHovered = options.hoveredTileId === id;
    const isNeighbor = neighborSet.has(id);

    tracePolygon(ctx, tile);

    if (isExploded) {
      ctx.fillStyle = '#fca5a5';
    } else if (isLost && isMine && state.marks[id] !== 'flag') {
      ctx.fillStyle = '#fee2e2';
    } else if (isRevealed) {
      ctx.fillStyle = getRevealedFill(tile.tileType, isNeighbor);
    } else {
      ctx.fillStyle = getUnrevealedFill(tile.tileType, isHovered, isNeighbor);
    }
    ctx.fill();

    ctx.strokeStyle = isRevealed ? '#cbd5e1' : '#7b93ad';
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }

  // Highlight hovered tile & active neighbors border subtly on top
  if (options.hoveredTileId !== null) {
    if (options.highlightNeighbors) {
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
      ctx.lineWidth = (1.6) / camera.scale;
      for (const nb of neighborSet) {
        tracePolygon(ctx, state.mesh.tiles[nb]);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = (2.1) / camera.scale;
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
      drawMine(ctx, sx, sy, Math.min(pixelRadius * 0.9, 18));
    } else if (isLost && !isMine && mark === 'flag') {
      drawFlag(ctx, sx, sy, Math.min(pixelRadius * 0.85, 16));
      drawWrongFlagCross(ctx, sx, sy, Math.min(pixelRadius * 0.9, 16));
    } else if (!isRevealed) {
      if (mark === 'flag') {
        drawFlag(ctx, sx, sy, Math.min(pixelRadius * 0.85, 16));
      } else if (mark === 'question') {
        const fontSize = Math.max(9, Math.min(pixelRadius * 1.35, 24));
        ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = '#475569';
        ctx.fillText('?', sx, sy + 0.5);
      }
    } else if (!isMine) {
      const count = state.adjacentMines[id];
      if (count > 0) {
        const fontSize = Math.max(9, Math.min(pixelRadius * 1.4, 26));
        ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = getNumberColor(count);
        ctx.fillText(String(count), sx, sy + 0.5);
      }
    }
  }

  ctx.restore();
}
