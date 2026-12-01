import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3_2 = Math.sqrt(3) / 2;
const BAND_H = 1 + SQRT3_2; // 1 square row + 1 triangle row

export function generateElongatedTriangularRawTiles(
  targetTileCount: number,
  aspectRatio: number,
  extraPad = 3,
): RawTile[] {
  // Per unit-width band of height BAND_H: 1 square (area 1) + 2 triangles (area sqrt(3)/2) = 3 tiles
  const avgArea = BAND_H / 3;
  const targetArea = targetTileCount * avgArea;
  const rectH = Math.sqrt(targetArea / aspectRatio);
  const rectW = rectH * aspectRatio;

  const minBand = Math.floor((-rectH / 2 - extraPad) / BAND_H) - 1;
  const maxBand = Math.ceil((rectH / 2 + extraPad) / BAND_H) + 1;
  const minCol = Math.floor(-rectW / 2 - extraPad) - 2;
  const maxCol = Math.ceil(rectW / 2 + extraPad) + 2;

  const rawTiles: RawTile[] = [];
  for (let b = minBand; b <= maxBand; b++) {
    const ySq0 = b * BAND_H;
    const ySq1 = ySq0 + 1;
    const yTri1 = ySq1 + SQRT3_2;
    const xShift = (b & 1) !== 0 ? 0.5 : 0;

    for (let c = minCol; c <= maxCol; c++) {
      const x0 = c + xShift;
      // Square
      rawTiles.push({
        tileType: 'square',
        vertices: [
          { x: x0, y: ySq0 },
          { x: x0 + 1, y: ySq0 },
          { x: x0 + 1, y: ySq1 },
          { x: x0, y: ySq1 },
        ],
      });
      // Upward triangle resting on top edge of square
      rawTiles.push({
        tileType: 'tri-up',
        vertices: [
          { x: x0, y: ySq1 },
          { x: x0 + 1, y: ySq1 },
          { x: x0 + 0.5, y: yTri1 },
        ],
      });
      // Downward triangle filling gap between adjacent upward triangles
      rawTiles.push({
        tileType: 'tri-down',
        vertices: [
          { x: x0 + 1, y: ySq1 },
          { x: x0 + 1.5, y: yTri1 },
          { x: x0 + 0.5, y: yTri1 },
        ],
      });
    }
  }
  return rawTiles;
}

export const elongatedTriangularTiling: TilingGenerator = {
  id: 'elongated-triangular',
  name: 'Elongated Triangular (3.3.3.4.4)',
  shortName: '3.3.3.4.4',
  category: 'archimedean',
  description: 'Archimedean 3.3.3.4.4 tiling of alternating bands of squares and triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const rawTiles = generateElongatedTriangularRawTiles(
      options.targetTileCount,
      options.aspectRatio,
    );
    const cropped = cropTilesToRectangle(rawTiles, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
