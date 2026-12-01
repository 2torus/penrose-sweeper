import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const SQRT3 = Math.sqrt(3);

export const rhombilleTiling: TilingGenerator = {
  id: 'rhombille',
  name: 'Rhombille (Tumbling Blocks)',
  shortName: 'Rhombille',
  category: 'laves',
  description: 'Laves dual of Trihexagonal: 60°/120° rhombs forming a 3D tumbling-blocks lattice.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Each hexagon of radius 1 splits into 3 congruent 60°/120° rhombs (each area sqrt(3)/2)
    const rhombArea = SQRT3 / 2;
    const targetArea = targetTileCount * rhombArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const colStep = SQRT3;
    const rowStep = 1.5;
    const pad = 4;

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
        const center: Point = { x: cx, y: cy };
        const ring: Point[] = [];
        for (let k = 0; k < 6; k++) {
          const angle = (Math.PI / 3) * k - Math.PI / 6;
          ring.push({ x: cx + Math.cos(angle), y: cy + Math.sin(angle) });
        }

        // Split the hexagon into 3 rhombs meeting at the center
        for (let m = 0; m < 3; m++) {
          const v0 = ring[(m * 2) % 6];
          const v1 = ring[(m * 2 + 1) % 6];
          const v2 = ring[(m * 2 + 2) % 6];
          rawTiles.push({
            tileType: `rhomb-${m}`,
            vertices: [center, v0, v1, v2],
          });
        }
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
