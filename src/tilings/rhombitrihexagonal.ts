import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);
const SQRT3_2 = SQRT3 / 2;
const D = 1 + SQRT3; // Center-to-center distance between neighboring hexagons

export function generateRhombitrihexagonalRawTiles(
  targetTileCount: number,
  aspectRatio: number,
  extraPadScale = 1.5,
): RawTile[] {
  const avgTileArea = (D * D * SQRT3_2) / 6;
  const targetArea = targetTileCount * avgTileArea;
  const rectH = Math.sqrt(targetArea / aspectRatio);
  const rectW = rectH * aspectRatio;

  const pad = D * extraPadScale;
  const maxJ = Math.ceil((rectH / 2 + pad) / (D * SQRT3_2)) + 2;
  const maxI = Math.ceil((rectW / 2 + pad) / D) + maxJ + 2;

  const rawTiles: RawTile[] = [];
  for (let j = -maxJ; j <= maxJ; j++) {
    for (let i = -maxI; i <= maxI; i++) {
      const ox = i * D + j * (D / 2);
      const oy = j * (D * SQRT3_2);
      if (Math.abs(ox) > rectW / 2 + pad || Math.abs(oy) > rectH / 2 + pad) continue;

      const hexVerts: Point[] = [];
      for (let k = 0; k < 6; k++) {
        const angle = (Math.PI / 3) * k + Math.PI / 6;
        hexVerts.push({
          x: ox + Math.cos(angle),
          y: oy + Math.sin(angle),
        });
      }
      rawTiles.push({ tileType: 'hex', vertices: hexVerts });

      for (let m = 0; m < 3; m++) {
        const theta = (Math.PI / 3) * m;
        const nx = Math.cos(theta);
        const ny = Math.sin(theta);
        const tx = -ny;
        const ty = nx;

        const p0x = ox + SQRT3_2 * nx - 0.5 * tx;
        const p0y = oy + SQRT3_2 * ny - 0.5 * ty;
        const p1x = ox + SQRT3_2 * nx + 0.5 * tx;
        const p1y = oy + SQRT3_2 * ny + 0.5 * ty;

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

      const v30x = ox + SQRT3_2;
      const v30y = oy + 0.5;
      rawTiles.push({
        tileType: 'tri-up',
        vertices: [
          { x: v30x, y: v30y },
          { x: v30x + 1, y: v30y },
          { x: v30x + 0.5, y: v30y + SQRT3_2 },
        ],
      });

      const v90x = ox;
      const v90y = oy + 1;
      rawTiles.push({
        tileType: 'tri-down',
        vertices: [
          { x: v90x, y: v90y },
          { x: v90x + 0.5, y: v90y + SQRT3_2 },
          { x: v90x - 0.5, y: v90y + SQRT3_2 },
        ],
      });
    }
  }
  return rawTiles;
}

export const rhombitrihexagonalTiling: TilingGenerator = {
  id: 'rhombitrihexagonal',
  name: 'Rhombitrihexagonal (3.4.6.4)',
  shortName: '3.4.6.4',
  category: 'archimedean',
  description: 'Archimedean 3.4.6.4 tiling of regular hexagons, squares, and equilateral triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const rawTiles = generateRhombitrihexagonalRawTiles(
      options.targetTileCount,
      options.aspectRatio,
    );
    const cropped = cropTilesToRectangle(rawTiles, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
