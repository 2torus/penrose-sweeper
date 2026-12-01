import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const T = SQRT3 / 2;

// Primitive lattice vectors for Snub Square (3.3.4.3.4):
// a1 = (1 + sqrt(3)/2, -0.5), a2 = (0.5, 1 + sqrt(3)/2)
// Cell area = |a1 x a2| = 2 + sqrt(3) = 2 squares + 4 equilateral triangles.
const A1_X = 1 + T;
const A1_Y = -0.5;
const A2_X = 0.5;
const A2_Y = 1 + T;

export function generateSnubSquareRawTiles(
  targetTileCount: number,
  aspectRatio: number,
  extraPad = 4,
): RawTile[] {
  const avgTileArea = (2 + SQRT3) / 6;
  const targetArea = targetTileCount * avgTileArea;
  const rectH = Math.sqrt(targetArea / aspectRatio);
  const rectW = rectH * aspectRatio;

  const bound = Math.max(rectW, rectH) / 2 + extraPad;
  const stepMin = Math.hypot(A1_X, A1_Y);
  const maxIdx = Math.ceil((bound * 1.6) / stepMin) + 3;

  const shift = (ox: number, oy: number, pts: readonly [number, number][]): Point[] =>
    pts.map(([x, y]) => ({ x: ox + x, y: oy + y }));

  const rawTiles: RawTile[] = [];
  for (let i = -maxIdx; i <= maxIdx; i++) {
    for (let j = -maxIdx; j <= maxIdx; j++) {
      const ox = i * A1_X + j * A2_X;
      const oy = i * A1_Y + j * A2_Y;
      if (Math.abs(ox) > rectW / 2 + extraPad || Math.abs(oy) > rectH / 2 + extraPad) {
        continue;
      }

      // Axis-aligned square S1
      rawTiles.push({
        tileType: 'square',
        vertices: shift(ox, oy, [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ]),
      });

      // Rotated square S2
      rawTiles.push({
        tileType: 'square-rot',
        vertices: shift(ox, oy, [
          [0.5, 0.5],
          [0.5 + T, 0],
          [1 + T, T],
          [1, 0.5 + T],
        ]),
      });

      // 4 equilateral triangles
      rawTiles.push(
        {
          tileType: 'tri-up',
          vertices: shift(ox, oy, [
            [0.5, -0.5],
            [0.5 + T, 0],
            [0.5, 0.5],
          ]),
        },
        {
          tileType: 'tri-down',
          vertices: shift(ox, oy, [
            [0.5, 0.5],
            [0, 0.5 + T],
            [-0.5, 0.5],
          ]),
        },
        {
          tileType: 'tri-up',
          vertices: shift(ox, oy, [
            [0.5, 0.5],
            [1, 0.5 + T],
            [0, 0.5 + T],
          ]),
        },
        {
          tileType: 'tri-down',
          vertices: shift(ox, oy, [
            [0.5, -0.5],
            [0.5 + T, -1],
            [0.5 + T, 0],
          ]),
        },
      );
    }
  }
  return rawTiles;
}

export const snubSquareTiling: TilingGenerator = {
  id: 'snub-square',
  name: 'Snub Square',
  shortName: 'Snub Square',
  category: 'archimedean',
  description: 'Archimedean 3.3.4.3.4 tiling of squares and equilateral triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const rawTiles = generateSnubSquareRawTiles(options.targetTileCount, options.aspectRatio, 4);
    const cropped = cropTilesToRectangle(rawTiles, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
