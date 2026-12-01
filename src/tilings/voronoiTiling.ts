import { buildMesh, polygonCentroid } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Clips a convex polygon against the half-plane { p : (p - mid) · normal <= 0 }.
 */
function clipPolygonHalfPlane(
  poly: readonly Point[],
  midX: number,
  midY: number,
  nx: number,
  ny: number,
): Point[] {
  const n = poly.length;
  if (n === 0) return [];
  const out: Point[] = [];

  const evalPt = (p: Point) => (p.x - midX) * nx + (p.y - midY) * ny;

  let prev = poly[n - 1];
  let prevVal = evalPt(prev);

  for (let i = 0; i < n; i++) {
    const curr = poly[i];
    const currVal = evalPt(curr);
    const prevIn = prevVal <= 1e-9;
    const currIn = currVal <= 1e-9;

    if (prevIn !== currIn) {
      const t = prevVal / (prevVal - currVal);
      out.push({
        x: prev.x + t * (curr.x - prev.x),
        y: prev.y + t * (curr.y - prev.y),
      });
    }
    if (currIn) {
      out.push(curr);
    }
    prev = curr;
    prevVal = currVal;
  }

  return out;
}

function computeVoronoiCells(
  sites: readonly Point[],
  rectW: number,
  rectH: number,
): Point[][] {
  const halfW = rectW / 2;
  const halfH = rectH / 2;
  const bounds: readonly Point[] = [
    { x: -halfW, y: -halfH },
    { x: halfW, y: -halfH },
    { x: halfW, y: halfH },
    { x: -halfW, y: halfH },
  ];

  // For each site, sort neighbors by distance and clip the bounding box against bisectors
  const cells: Point[][] = [];
  const n = sites.length;

  for (let i = 0; i < n; i++) {
    const si = sites[i];
    const others: { idx: number; distSq: number }[] = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dx = sites[j].x - si.x;
      const dy = sites[j].y - si.y;
      others.push({ idx: j, distSq: dx * dx + dy * dy });
    }
    others.sort((a, b) => a.distSq - b.distSq);

    let cell: Point[] = [...bounds];
    let maxRadiusSq = halfW * halfW + halfH * halfH;

    for (const { idx, distSq } of others) {
      // Early exit: if bisector is farther than the farthest vertex of current cell
      if (distSq > maxRadiusSq * 4.05) break;

      const sj = sites[idx];
      const midX = (si.x + sj.x) * 0.5;
      const midY = (si.y + sj.y) * 0.5;
      const nx = sj.x - si.x;
      const ny = sj.y - si.y;

      cell = clipPolygonHalfPlane(cell, midX, midY, nx, ny);
      if (cell.length < 3) break;

      // Recompute max vertex distance from site
      let maxD = 0;
      for (const v of cell) {
        const d = (v.x - si.x) * (v.x - si.x) + (v.y - si.y) * (v.y - si.y);
        if (d > maxD) maxD = d;
      }
      maxRadiusSq = maxD;
    }

    cells.push(cell);
  }

  return cells;
}

export const voronoiTiling: TilingGenerator = {
  id: 'voronoi',
  name: 'Voronoi (Organic Cells)',
  shortName: 'Voronoi',
  category: 'organic',
  description: 'Lloyd-relaxed organic Voronoi cells — every seed generates a unique stained-glass board.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: false,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;
    const rng = seededRandom(seed ?? 42);

    const rectH = Math.sqrt(targetTileCount / aspectRatio);
    const rectW = rectH * aspectRatio;

    // Stratified jittered initial sites for even coverage
    const rows = Math.max(4, Math.round(Math.sqrt(targetTileCount / aspectRatio)));
    const cols = Math.max(4, Math.round(targetTileCount / rows));
    const cellW = rectW / cols;
    const cellH = rectH / rows;

    let sites: Point[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        sites.push({
          x: -rectW / 2 + (c + 0.15 + rng() * 0.7) * cellW,
          y: -rectH / 2 + (r + 0.15 + rng() * 0.7) * cellH,
        });
      }
    }

    // 2 iterations of Lloyd relaxation for smooth, playable organic polygons
    let cells = computeVoronoiCells(sites, rectW, rectH);
    for (let iter = 0; iter < 2; iter++) {
      sites = cells.map((cell, idx) => (cell.length >= 3 ? polygonCentroid(cell) : sites[idx]));
      cells = computeVoronoiCells(sites, rectW, rectH);
    }

    const rawTiles: RawTile[] = [];
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (cell.length < 3) continue;
      rawTiles.push({
        tileType: `voronoi-${cell.length % 4}`,
        vertices: cell,
      });
    }

    return buildMesh(this.id, rawTiles, this.hasDistinctAdjacency);
  },
};
