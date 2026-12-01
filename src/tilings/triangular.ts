import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3_2 = Math.sqrt(3) / 2;

export const triangularTiling: TilingGenerator = {
  id: 'triangular',
  name: 'Triangular (Regular)',
  shortName: 'Triangle',
  category: 'regular',
  description: 'Xbomb-style equilateral triangle grid (12 vertex / 3 edge neighbors).',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    const triArea = Math.sqrt(3) / 4;
    const targetArea = targetTileCount * triArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    // Generate with generous padding so cropping selects cleanly
    const pad = 2;
    const minRow = Math.floor((-rectH / 2 - pad) / SQRT3_2);
    const maxRow = Math.ceil((rectH / 2 + pad) / SQRT3_2);
    const minCol = Math.floor((-rectW / 2 - pad) / 0.5) - 2;
    const maxCol = Math.ceil((rectW / 2 + pad) / 0.5) + 2;

    const rawTiles: RawTile[] = [];
    for (let r = minRow; r <= maxRow; r++) {
      const y0 = r * SQRT3_2;
      const y1 = (r + 1) * SQRT3_2;
      for (let c = minCol; c <= maxCol; c++) {
        const isUp = (r + c) % 2 === 0;
        const x0 = c * 0.5;
        if (isUp) {
          rawTiles.push({
            tileType: 'tri-up',
            vertices: [
              { x: x0, y: y1 },
              { x: x0 + 1, y: y1 },
              { x: x0 + 0.5, y: y0 },
            ],
          });
        } else {
          rawTiles.push({
            tileType: 'tri-down',
            vertices: [
              { x: x0, y: y0 },
              { x: x0 + 1, y: y0 },
              { x: x0 + 0.5, y: y1 },
            ],
          });
        }
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
