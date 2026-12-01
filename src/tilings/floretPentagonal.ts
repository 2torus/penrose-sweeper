import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const SQRT3_2 = SQRT3 / 2;

// Exact Floret Pentagonal (dual of Snub Trihexagonal) lattice vectors:
// |e1|^2 = |e2|^2 = 21, angle = 60°, cell area = 21*sqrt(3)/2 = 6 petals of area 7*sqrt(3)/4.
const E1_X = 4.5;
const E1_Y = SQRT3_2;
const E2_X = 1.5;
const E2_Y = 2.5 * SQRT3;

// Canonical petal 0 (60°-120°-120°-120°-120° pentagon, sides 2, 1, 1, 1, 2)
const BASE_PETAL: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 2, y: 0 },
  { x: 2.5, y: SQRT3_2 },
  { x: 2, y: SQRT3 },
  { x: 1, y: SQRT3 },
];

function rotatePoint(p: Point, cosA: number, sinA: number): Point {
  return {
    x: p.x * cosA - p.y * sinA,
    y: p.x * sinA + p.y * cosA,
  };
}

export const floretPentagonalTiling: TilingGenerator = {
  id: 'floret-pentagonal',
  name: 'Floret Pentagonal',
  shortName: 'Floret',
  category: 'other',
  description: '6-fold floral Laves tiling of 60°/120° pentagons (dual of Snub Trihexagonal).',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    const petalArea = (7 * SQRT3) / 4;
    const targetArea = targetTileCount * petalArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = 7;
    const bound = Math.max(rectW, rectH) / 2 + pad;
    const maxIdx = Math.ceil((bound * 1.5) / Math.sqrt(21)) + 3;

    // Precompute the 6 rotated petals around (0, 0)
    const rosette: Point[][] = [];
    for (let k = 0; k < 6; k++) {
      const angle = (Math.PI / 3) * k;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      rosette.push(BASE_PETAL.map((p) => rotatePoint(p, cosA, sinA)));
    }

    const rawTiles: RawTile[] = [];
    for (let i = -maxIdx; i <= maxIdx; i++) {
      for (let j = -maxIdx; j <= maxIdx; j++) {
        const ox = i * E1_X + j * E2_X;
        const oy = i * E1_Y + j * E2_Y;
        if (Math.abs(ox) > rectW / 2 + pad || Math.abs(oy) > rectH / 2 + pad) continue;

        for (let k = 0; k < 6; k++) {
          rawTiles.push({
            tileType: k % 2 === 0 ? 'floret-a' : 'floret-b',
            vertices: rosette[k].map((p) => ({ x: ox + p.x, y: oy + p.y })),
          });
        }
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
