import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);

export const hexagonalTiling: TilingGenerator = {
  id: 'hexagonal',
  name: 'Hexagonal (Regular)',
  shortName: 'Hexagon',
  category: 'regular',
  description: 'Classic Xbomb hexagonal honeycomb (6 neighbors; edge and vertex identical).',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: false,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Pointy-top hexagon with circumradius R = 1
    const hexArea = (3 * SQRT3) / 2;
    const targetArea = targetTileCount * hexArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const colStep = SQRT3;
    const rowStep = 1.5;
    const pad = 3;

    const minRow = Math.floor((-rectH / 2 - pad) / rowStep);
    const maxRow = Math.ceil((rectH / 2 + pad) / rowStep);
    const minCol = Math.floor((-rectW / 2 - pad) / colStep) - 1;
    const maxCol = Math.ceil((rectW / 2 + pad) / colStep) + 1;

    const rawTiles: RawTile[] = [];
    for (let r = minRow; r <= maxRow; r++) {
      const cy = r * rowStep;
      const xOffset = (r & 1) !== 0 ? colStep / 2 : 0;
      for (let c = minCol; c <= maxCol; c++) {
        const cx = c * colStep + xOffset;
        const vertices: Point[] = [];
        for (let k = 0; k < 6; k++) {
          const angle = (Math.PI / 3) * k - Math.PI / 6;
          vertices.push({
            x: cx + Math.cos(angle),
            y: cy + Math.sin(angle),
          });
        }
        rawTiles.push({
          tileType: 'hex',
          vertices,
        });
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
