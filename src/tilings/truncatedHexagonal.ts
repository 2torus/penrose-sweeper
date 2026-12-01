import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const SQRT3_2 = SQRT3 / 2;
const APOTHEM_12 = (2 + SQRT3) / 2;
const RADIUS_12 = 1 / (2 * Math.sin(Math.PI / 12));
const D = 2 * APOTHEM_12; // 2 + sqrt(3)

export const truncatedHexagonalTiling: TilingGenerator = {
  id: 'truncated-hexagonal',
  name: 'Truncated Hexagonal (3.12.12)',
  shortName: '3.12.12',
  category: 'other',
  description: 'Archimedean 3.12.12 tiling of regular dodecagons and equilateral triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Per cell: 1 dodecagon + 2 triangles = 3 tiles; cell area = D^2 * sqrt(3)/2
    const avgTileArea = (D * D * SQRT3_2) / 3;
    const targetArea = targetTileCount * avgTileArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = D * 1.5;
    const maxJ = Math.ceil((rectH / 2 + pad) / (D * SQRT3_2)) + 2;
    const maxI = Math.ceil((rectW / 2 + pad) / D) + maxJ + 2;

    const rawTiles: RawTile[] = [];
    for (let j = -maxJ; j <= maxJ; j++) {
      for (let i = -maxI; i <= maxI; i++) {
        const ox = i * D + j * (D / 2);
        const oy = j * (D * SQRT3_2);
        if (Math.abs(ox) > rectW / 2 + pad || Math.abs(oy) > rectH / 2 + pad) continue;

        // 1. Regular dodecagon centered at (ox, oy), vertices at 15° + 30°*k
        const dodec: Point[] = [];
        for (let k = 0; k < 12; k++) {
          const angle = Math.PI / 12 + (Math.PI / 6) * k;
          dodec.push({
            x: ox + RADIUS_12 * Math.cos(angle),
            y: oy + RADIUS_12 * Math.sin(angle),
          });
        }
        rawTiles.push({ tileType: 'dodecagon', vertices: dodec });

        // 2. Triangle 1 (in the 30° pocket between O, O+e1, O+e2)
        const v15 = dodec[0];
        const v45 = dodec[1];
        const c45x = ox + D - RADIUS_12 * Math.cos(Math.PI / 4);
        const c45y = oy + RADIUS_12 * Math.sin(Math.PI / 4);
        rawTiles.push({
          tileType: 'tri-up',
          vertices: [v15, { x: c45x, y: c45y }, v45],
        });

        // 3. Triangle 2 (in the 90° pocket above the top horizontal edge of O)
        const v75 = dodec[2];
        const v105 = dodec[3];
        rawTiles.push({
          tileType: 'tri-down',
          vertices: [
            v75,
            { x: ox, y: oy + APOTHEM_12 + SQRT3_2 },
            v105,
          ],
        });
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
