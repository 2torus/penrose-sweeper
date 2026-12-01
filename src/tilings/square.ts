import { buildMesh } from './meshBuilder';
import type { RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

export const squareTiling: TilingGenerator = {
  id: 'square',
  name: 'Square (Regular)',
  shortName: 'Square',
  category: 'regular',
  description: 'Classic Minesweeper square grid (8 vertex / 4 edge neighbors).',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    const rows = Math.max(4, Math.round(Math.sqrt(targetTileCount / aspectRatio)));
    const cols = Math.max(4, Math.round(rows * aspectRatio));

    const rawTiles: RawTile[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        rawTiles.push({
          tileType: 'square',
          vertices: [
            { x: c, y: r },
            { x: c + 1, y: r },
            { x: c + 1, y: r + 1 },
            { x: c, y: r + 1 },
          ],
        });
      }
    }

    return buildMesh(this.id, rawTiles, this.hasDistinctAdjacency);
  },
};
