import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT2 = Math.sqrt(2);
const PERIOD = 1 + SQRT2;
const HALF_P = PERIOD / 2;
const HALF_EDGE = 0.5;
const DIAG = 1 / SQRT2;

export function generateTruncatedSquareRawTiles(
  targetTileCount: number,
  aspectRatio: number,
  extraPadScale = 2,
): RawTile[] {
  const avgTileArea = (PERIOD * PERIOD) / 2;
  const targetArea = targetTileCount * avgTileArea;
  const rectH = Math.sqrt(targetArea / aspectRatio);
  const rectW = rectH * aspectRatio;

  const pad = PERIOD * extraPadScale;
  const maxCol = Math.ceil((rectW / 2 + pad) / PERIOD);
  const maxRow = Math.ceil((rectH / 2 + pad) / PERIOD);

  const rawTiles: RawTile[] = [];
  for (let r = -maxRow; r <= maxRow; r++) {
    for (let c = -maxCol; c <= maxCol; c++) {
      const ox = c * PERIOD;
      const oy = r * PERIOD;

      rawTiles.push({
        tileType: 'octagon',
        vertices: [
          { x: ox + HALF_P, y: oy - HALF_EDGE },
          { x: ox + HALF_P, y: oy + HALF_EDGE },
          { x: ox + HALF_EDGE, y: oy + HALF_P },
          { x: ox - HALF_EDGE, y: oy + HALF_P },
          { x: ox - HALF_P, y: oy + HALF_EDGE },
          { x: ox - HALF_P, y: oy - HALF_EDGE },
          { x: ox - HALF_EDGE, y: oy - HALF_P },
          { x: ox + HALF_EDGE, y: oy - HALF_P },
        ],
      });

      const sx = ox + HALF_P;
      const sy = oy + HALF_P;
      rawTiles.push({
        tileType: 'square',
        vertices: [
          { x: sx, y: sy - DIAG },
          { x: sx + DIAG, y: sy },
          { x: sx, y: sy + DIAG },
          { x: sx - DIAG, y: sy },
        ],
      });
    }
  }
  return rawTiles;
}

export const truncatedSquareTiling: TilingGenerator = {
  id: 'truncated-square',
  name: 'Truncated Square',
  shortName: 'Trunc. Square',
  category: 'archimedean',
  description: 'Archimedean 4.8.8 tiling of regular octagons and rotated squares.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const rawTiles = generateTruncatedSquareRawTiles(
      options.targetTileCount,
      options.aspectRatio,
    );
    const cropped = cropTilesToRectangle(rawTiles, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
