import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const INV_SQRT2 = Math.SQRT1_2;

// 4 star vectors at 0°, 45°, 90°, 135° for de Bruijn's 4-grid Ammann–Beenker dual
const E: readonly Point[] = [
  { x: 1, y: 0 },
  { x: INV_SQRT2, y: INV_SQRT2 },
  { x: 0, y: 1 },
  { x: -INV_SQRT2, y: INV_SQRT2 },
];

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
 * Generates an exact, crack-free Ammann–Beenker (8-fold octagonal aperiodic) tiling
 * of unit squares and 45°/135° rhombs using de Bruijn's 4-grid dualization method.
 */
export const ammannBeenkerTiling: TilingGenerator = {
  id: 'ammann-beenker',
  name: 'Ammann–Beenker (Octagonal)',
  shortName: 'Ammann–Beenker',
  category: 'aperiodic',
  description: 'Aperiodic 8-fold octagonal tiling of squares and 45°/135° rhombs.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    // Average tile area in Ammann–Beenker is ~0.828 (mix of unit squares=1 and 45° rhombs=1/sqrt(2))
    const avgArea = 0.83;
    const targetArea = targetTileCount * avgArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    // Dual-space radius needed to cover the target rectangle generously
    // Note: in 4-grid dualization, dual coordinates scale by ~2x relative to grid space
    const halfDiag = Math.hypot(rectW / 2, rectH / 2) + 4;
    const gridRange = Math.ceil(halfDiag * 0.65) + 4;

    const rng = seed !== undefined ? seededRandom(seed) : null;
    // Generic non-degenerate shifts so no 3 grid lines intersect at a single point
    const gamma = [
      0.1317 + (rng ? rng() * 0.7 : 0),
      0.3719 + (rng ? rng() * 0.7 : 0),
      0.6131 + (rng ? rng() * 0.7 : 0),
      0.8377 + (rng ? rng() * 0.7 : 0),
    ];

    const rawTiles: RawTile[] = [];
    const n = [0, 0, 0, 0];

    for (let r = 0; r < 4; r++) {
      for (let s = r + 1; s < 4; s++) {
        const er = E[r];
        const es = E[s];
        const det = er.x * es.y - er.y * es.x;
        const isSquare = s - r === 2;
        const tileType = isSquare ? 'ab-square' : 'ab-rhomb';

        for (let kr = -gridRange; kr <= gridRange; kr++) {
          const rhsR = kr + gamma[r];
          for (let ks = -gridRange; ks <= gridRange; ks++) {
            const rhsS = ks + gamma[s];

            // Intersection P of P·er = rhsR and P·es = rhsS
            const px = (rhsR * es.y - rhsS * er.y) / det;
            const py = (er.x * rhsS - es.x * rhsR) / det;

            // Quick prune in grid space
            if (Math.hypot(px, py) > gridRange * 1.15) continue;

            for (let m = 0; m < 4; m++) {
              if (m === r) {
                n[m] = kr;
              } else if (m === s) {
                n[m] = ks;
              } else {
                const proj = px * E[m].x + py * E[m].y - gamma[m];
                n[m] = Math.ceil(proj);
              }
            }

            const vx =
              n[0] * E[0].x + n[1] * E[1].x + n[2] * E[2].x + n[3] * E[3].x;
            const vy =
              n[0] * E[0].y + n[1] * E[1].y + n[2] * E[2].y + n[3] * E[3].y;

            rawTiles.push({
              tileType,
              vertices: [
                { x: vx, y: vy },
                { x: vx + er.x, y: vy + er.y },
                { x: vx + er.x + es.x, y: vy + er.y + es.y },
                { x: vx + es.x, y: vy + es.y },
              ],
            });
          }
        }
      }
    }

    // Center the crop around the mean of generated dual vertices
    let sumX = 0;
    let sumY = 0;
    for (const t of rawTiles) {
      sumX += t.vertices[0].x;
      sumY += t.vertices[0].y;
    }
    const cx = rawTiles.length > 0 ? sumX / rawTiles.length : 0;
    const cy = rawTiles.length > 0 ? sumY / rawTiles.length : 0;

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
