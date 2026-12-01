import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const SQRT3_2 = SQRT3 / 2;

function triPt(p: number, q: number): Point {
  return { x: p + 0.5 * q, y: SQRT3_2 * q };
}

function isHexCenter(p: number, q: number): boolean {
  return (((3 * p + q) % 7) + 7) % 7 === 0;
}

/**
 * Exact Archimedean Snub Trihexagonal (3.3.3.3.6) tiling:
 * Built directly on the unit triangular lattice where every vertex (p, q) with
 * (3p + q) ≡ 0 (mod 7) merges its 6 incident unit triangles into a regular hexagon.
 */
export const snubTrihexagonalTiling: TilingGenerator = {
  id: 'snub-trihexagonal',
  name: 'Snub Trihexagonal (3.3.3.3.6)',
  shortName: '3.3.3.3.6',
  category: 'archimedean',
  description: 'Chiral Archimedean 3.3.3.3.6 tiling of hexagons swirled by equilateral triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Per 7-vertex cell: 1 hexagon + 8 triangles = 9 tiles; area = 7 * sqrt(3)/2
    const avgArea = (7 * SQRT3_2) / 9;
    const targetArea = targetTileCount * avgArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = 4;
    const minQ = Math.floor((-rectH / 2 - pad) / SQRT3_2) - 2;
    const maxQ = Math.ceil((rectH / 2 + pad) / SQRT3_2) + 2;

    const rawTiles: RawTile[] = [];
    for (let q = minQ; q <= maxQ; q++) {
      const minP = Math.floor(-rectW / 2 - pad - 0.5 * q) - 2;
      const maxP = Math.ceil(rectW / 2 + pad - 0.5 * q) + 2;

      for (let p = minP; p <= maxP; p++) {
        if (isHexCenter(p, q)) {
          // 6 vertices around (p, q) in CCW order
          rawTiles.push({
            tileType: 'hex',
            vertices: [
              triPt(p + 1, q),
              triPt(p, q + 1),
              triPt(p - 1, q + 1),
              triPt(p - 1, q),
              triPt(p, q - 1),
              triPt(p + 1, q - 1),
            ],
          });
        }

        // Upward unit triangle: (p, q), (p+1, q), (p, q+1)
        if (!isHexCenter(p, q) && !isHexCenter(p + 1, q) && !isHexCenter(p, q + 1)) {
          rawTiles.push({
            tileType: 'tri-up',
            vertices: [triPt(p, q), triPt(p + 1, q), triPt(p, q + 1)],
          });
        }

        // Downward unit triangle: (p+1, q), (p+1, q+1), (p, q+1)
        if (!isHexCenter(p + 1, q) && !isHexCenter(p + 1, q + 1) && !isHexCenter(p, q + 1)) {
          rawTiles.push({
            tileType: 'tri-down',
            vertices: [triPt(p + 1, q), triPt(p + 1, q + 1), triPt(p, q + 1)],
          });
        }
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
