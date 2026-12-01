import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

/**
 * Chair (L-Tromino) Non-Periodic Substitution Tiling:
 * Each L-shaped tile (3 unit squares) subdivides into 4 half-scale Chairs.
 * Polygons include edge midpoints (8 vertices) so every shared unit edge matches vertex-to-vertex.
 */
interface ChairTile {
  readonly ox: number;
  readonly oy: number;
  readonly ux: number;
  readonly uy: number;
  readonly vx: number;
  readonly vy: number;
}

function subdivideChairs(chairs: readonly ChairTile[]): ChairTile[] {
  const next: ChairTile[] = [];
  for (const c of chairs) {
    const hux = c.ux * 0.5;
    const huy = c.uy * 0.5;
    const hvx = c.vx * 0.5;
    const hvy = c.vy * 0.5;

    next.push(
      // 1. Corner child
      { ox: c.ox, oy: c.oy, ux: hux, uy: huy, vx: hvx, vy: hvy },
      // 2. Center child
      {
        ox: c.ox + hux + hvx,
        oy: c.oy + huy + hvy,
        ux: hux,
        uy: huy,
        vx: hvx,
        vy: hvy,
      },
      // 3. U-arm child (rotated +90°)
      {
        ox: c.ox + 2 * c.ux,
        oy: c.oy + 2 * c.uy,
        ux: hvx,
        uy: hvy,
        vx: -hux,
        vy: -huy,
      },
      // 4. V-arm child (rotated -90°)
      {
        ox: c.ox + 2 * c.vx,
        oy: c.oy + 2 * c.vy,
        ux: -hvx,
        uy: -hvy,
        vx: hux,
        vy: huy,
      },
    );
  }
  return next;
}

function chairVertices(c: ChairTile): Point[] {
  // 8 vertices tracing the L-tromino perimeter in unit steps
  const p = (su: number, sv: number): Point => ({
    x: c.ox + su * c.ux + sv * c.vx,
    y: c.oy + su * c.uy + sv * c.vy,
  });
  return [
    p(0, 0),
    p(1, 0),
    p(2, 0),
    p(2, 1),
    p(1, 1),
    p(1, 2),
    p(0, 2),
    p(0, 1),
  ];
}

function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const chairTiling: TilingGenerator = {
  id: 'chair',
  name: 'Chair (L-Tromino)',
  shortName: 'Chair',
  category: 'aperiodic',
  description: 'Classic non-periodic substitution tiling of L-shaped trominoes.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    // 4 initial chairs arranged around the origin -> 4^(depth + 1) total chairs
    let depth = 3;
    while (Math.pow(4, depth + 1) < targetTileCount * 2.5 && depth < 6) {
      depth++;
    }

    const L = Math.pow(2, depth);
    let chairs: ChairTile[] = [
      { ox: 0, oy: 0, ux: L, uy: 0, vx: 0, vy: L },
      { ox: 0, oy: 0, ux: 0, uy: L, vx: -L, vy: 0 },
      { ox: 0, oy: 0, ux: -L, uy: 0, vx: 0, vy: -L },
      { ox: 0, oy: 0, ux: 0, uy: -L, vx: L, vy: 0 },
    ];

    for (let i = 0; i < depth; i++) {
      chairs = subdivideChairs(chairs);
    }

    const rawTiles: RawTile[] = chairs.map((c) => {
      const ang = Math.atan2(c.uy, c.ux);
      const orient = Math.round(((ang + Math.PI) / (Math.PI / 2)) % 4) & 3;
      return {
        tileType: `chair-${orient}`,
        vertices: chairVertices(c),
      };
    });

    const rng = seed !== undefined ? seededRandom(seed) : null;
    const safeOffset = L * 0.25;
    const cx = rng ? (rng() * 2 - 1) * safeOffset : 0;
    const cy = rng ? (rng() * 2 - 1) * safeOffset : 0;

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
