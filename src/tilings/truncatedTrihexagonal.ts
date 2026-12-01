import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const SQRT3_2 = SQRT3 / 2;
const APOTHEM_12 = (2 + SQRT3) / 2;
const RADIUS_12 = 1 / (2 * Math.sin(Math.PI / 12));
const D = 3 + SQRT3; // 2 * APOTHEM_12 + 1
const HEX_DIST = 1 + SQRT3; // APOTHEM_12 + SQRT3/2

export const truncatedTrihexagonalTiling: TilingGenerator = {
  id: 'truncated-trihexagonal',
  name: 'Truncated Trihexagonal (4.6.12)',
  shortName: '4.6.12',
  category: 'other',
  description: 'Archimedean 4.6.12 tiling of regular dodecagons, hexagons, and squares.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Per cell: 1 dodecagon + 2 hexagons + 3 squares = 6 tiles
    const avgTileArea = (D * D * SQRT3_2) / 6;
    const targetArea = targetTileCount * avgTileArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = D * 1.5;
    const maxJ = Math.ceil((rectH / 2 + pad) / (D * SQRT3_2)) + 2;
    const maxI = Math.ceil((rectW / 2 + pad) / D) + maxJ + 2;

    const makeFlatHex = (cx: number, cy: number): Point[] => {
      const verts: Point[] = [];
      for (let k = 0; k < 6; k++) {
        const angle = (Math.PI / 3) * k;
        verts.push({ x: cx + Math.cos(angle), y: cy + Math.sin(angle) });
      }
      return verts;
    };

    const rawTiles: RawTile[] = [];
    for (let j = -maxJ; j <= maxJ; j++) {
      for (let i = -maxI; i <= maxI; i++) {
        const ox = i * D + j * (D / 2);
        const oy = j * (D * SQRT3_2);
        if (Math.abs(ox) > rectW / 2 + pad || Math.abs(oy) > rectH / 2 + pad) continue;

        // 1. Regular dodecagon centered at (ox, oy)
        const dodec: Point[] = [];
        for (let k = 0; k < 12; k++) {
          const angle = Math.PI / 12 + (Math.PI / 6) * k;
          dodec.push({
            x: ox + RADIUS_12 * Math.cos(angle),
            y: oy + RADIUS_12 * Math.sin(angle),
          });
        }
        rawTiles.push({ tileType: 'dodecagon', vertices: dodec });

        // 2. Three unit squares at 0°, 60°, 120°
        for (let m = 0; m < 3; m++) {
          const theta = (Math.PI / 3) * m;
          const nx = Math.cos(theta);
          const ny = Math.sin(theta);
          const tx = -ny;
          const ty = nx;

          const p0x = ox + APOTHEM_12 * nx - 0.5 * tx;
          const p0y = oy + APOTHEM_12 * ny - 0.5 * ty;
          const p1x = ox + APOTHEM_12 * nx + 0.5 * tx;
          const p1y = oy + APOTHEM_12 * ny + 0.5 * ty;

          rawTiles.push({
            tileType: 'square',
            vertices: [
              { x: p0x, y: p0y },
              { x: p1x, y: p1y },
              { x: p1x + nx, y: p1y + ny },
              { x: p0x + nx, y: p0y + ny },
            ],
          });
        }

        // 3. Two regular hexagons at 30° and 90°
        rawTiles.push({
          tileType: 'hex',
          vertices: makeFlatHex(ox + HEX_DIST * SQRT3_2, oy + HEX_DIST * 0.5),
        });
        rawTiles.push({
          tileType: 'hex',
          vertices: makeFlatHex(ox, oy + HEX_DIST),
        });
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
