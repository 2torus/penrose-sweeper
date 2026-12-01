import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT2 = Math.sqrt(2);
const PERIOD = 1 + SQRT2;
const HALF_P = PERIOD / 2;
const HALF_EDGE = 0.5;
const DIAG = 1 / SQRT2;

export const truncatedSquareTiling: TilingGenerator = {
  id: 'truncated-square',
  name: 'Truncated Square',
  shortName: 'Trunc. Square',
  category: 'other',
  description: 'Archimedean 4.8.8 tiling of regular octagons and rotated squares.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Unit cell area = PERIOD^2 containing 1 octagon + 1 square
    const avgTileArea = (PERIOD * PERIOD) / 2;
    const targetArea = targetTileCount * avgTileArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = PERIOD * 2;
    const maxCol = Math.ceil((rectW / 2 + pad) / PERIOD);
    const maxRow = Math.ceil((rectH / 2 + pad) / PERIOD);

    const rawTiles: RawTile[] = [];
    for (let r = -maxRow; r <= maxRow; r++) {
      for (let c = -maxCol; c <= maxCol; c++) {
        const ox = c * PERIOD;
        const oy = r * PERIOD;

        // Regular octagon centered at (ox, oy)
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

        // Rotated square (diamond) centered at (ox + HALF_P, oy + HALF_P)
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

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
