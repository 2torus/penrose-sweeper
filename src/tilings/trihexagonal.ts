import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const SQRT3_2 = SQRT3 / 2;

export const trihexagonalTiling: TilingGenerator = {
  id: 'trihexagonal',
  name: 'Trihexagonal (Kagome)',
  shortName: 'Kagome',
  category: 'archimedean',
  description: 'Archimedean 3.6.3.6 tiling of regular hexagons and equilateral triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Unit cell has 1 hexagon (area 3*sqrt(3)/2) + 2 triangles (area sqrt(3)/2) = 2*sqrt(3)
    const avgTileArea = (2 * SQRT3) / 3;
    const targetArea = targetTileCount * avgTileArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = 4;
    const maxJ = Math.ceil((rectH / 2 + pad) / SQRT3) + 2;
    const maxI = Math.ceil((rectW / 2 + pad) / 2) + maxJ + 2;

    const rawTiles: RawTile[] = [];
    for (let j = -maxJ; j <= maxJ; j++) {
      for (let i = -maxI; i <= maxI; i++) {
        const ox = 2 * i + j;
        const oy = j * SQRT3;
        if (Math.abs(ox) > rectW / 2 + pad || Math.abs(oy) > rectH / 2 + pad) continue;

        // Flat-top hexagon centered at (ox, oy) with radius 1
        const hexVerts: Point[] = [];
        for (let k = 0; k < 6; k++) {
          const angle = (Math.PI / 3) * k;
          hexVerts.push({
            x: ox + Math.cos(angle),
            y: oy + Math.sin(angle),
          });
        }
        rawTiles.push({ tileType: 'hex', vertices: hexVerts });

        // Triangle 1 (pointing down)
        rawTiles.push({
          tileType: 'tri-down',
          vertices: [
            { x: ox + 1, y: oy },
            { x: ox + 1.5, y: oy + SQRT3_2 },
            { x: ox + 0.5, y: oy + SQRT3_2 },
          ],
        });

        // Triangle 2 (pointing up)
        rawTiles.push({
          tileType: 'tri-up',
          vertices: [
            { x: ox - 0.5, y: oy + SQRT3_2 },
            { x: ox + 0.5, y: oy + SQRT3_2 },
            { x: ox, y: oy + SQRT3 },
          ],
        });
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
