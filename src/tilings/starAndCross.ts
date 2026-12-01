import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const PERIOD = 3;

const CROSS_TEMPLATE: readonly [number, number][] = [
  [0.5, -0.5],
  [1.0, -0.5],
  [1.5, 0.0],
  [1.0, 0.5],
  [0.5, 0.5],
  [0.5, 1.0],
  [0.0, 1.5],
  [-0.5, 1.0],
  [-0.5, 0.5],
  [-1.0, 0.5],
  [-1.5, 0.0],
  [-1.0, -0.5],
  [-0.5, -0.5],
  [-0.5, -1.0],
  [0.0, -1.5],
  [0.5, -1.0],
];

const STAR_TEMPLATE: readonly [number, number][] = [
  [0.0, -1.5],
  [0.5, -1.0],
  [1.0, -1.0],
  [1.0, -0.5],
  [1.5, 0.0],
  [1.0, 0.5],
  [1.0, 1.0],
  [0.5, 1.0],
  [0.0, 1.5],
  [-0.5, 1.0],
  [-1.0, 1.0],
  [-1.0, 0.5],
  [-1.5, 0.0],
  [-1.0, -0.5],
  [-1.0, -1.0],
  [-0.5, -1.0],
];

function shiftPts(ox: number, oy: number, tpl: readonly [number, number][]): Point[] {
  return tpl.map(([x, y]) => ({ x: ox + x, y: oy + y }));
}

export const starAndCrossTiling: TilingGenerator = {
  id: 'star-and-cross',
  name: 'Star & Cross (Islamic)',
  shortName: 'Star & Cross',
  category: 'organic',
  description: 'Classic Islamic tilework of interlocking 8-pointed stars and crosses.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Period 3x3 = area 9 containing 1 cross + 1 star = 2 tiles -> avg area 4.5
    const avgArea = 4.5;
    const targetArea = targetTileCount * avgArea;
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
        rawTiles.push({
          tileType: 'islamic-cross',
          vertices: shiftPts(ox, oy, CROSS_TEMPLATE),
        });
        rawTiles.push({
          tileType: 'islamic-star',
          vertices: shiftPts(ox + 1.5, oy + 1.5, STAR_TEMPLATE),
        });
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
