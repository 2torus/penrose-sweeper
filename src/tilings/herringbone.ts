import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

/**
 * Classic architectural Herringbone parquet tiling of 2×1 interlocking rectangles.
 * Each rectangle includes midpoints along its length-2 sides (6 vertices) so every
 * neighbor matches vertex-to-vertex with zero T-junctions.
 */
export const herringboneTiling: TilingGenerator = {
  id: 'herringbone',
  name: 'Herringbone Parquet',
  shortName: 'Herringbone',
  category: 'organic',
  description: 'Classic architectural 2×1 interlocking herringbone parquet bricks.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Each brick has area 2; lattice vectors e1 = (2, 0), e2 = (1, 1) -> cell area 2?
    // Actually each (i, j) pair with diagonal step (2i + j, j) holds 1 horizontal + 1 vertical = area 4!
    const avgArea = 2;
    const targetArea = targetTileCount * avgArea;
    const rectH = Math.sqrt(targetArea / aspectRatio);
    const rectW = rectH * aspectRatio;

    const pad = 6;
    const minY = Math.floor(-rectH / 2 - pad);
    const maxY = Math.ceil(rectH / 2 + pad);
    const minX = Math.floor(-rectW / 2 - pad);
    const maxX = Math.ceil(rectW / 2 + pad);

    const rawTiles: RawTile[] = [];
    // Diagonal herringbone lattice: for every integer (x, y) where (x - y) is even:
    // Horizontal brick at [x, x+2] × [y, y+1]
    // Vertical brick at [x, x+1] × [y+1, y+3]? Check:
    // At (x, y) with (x + y) % 2 === 0:
    //   Let k = (x - y) / 2. Put H at [x, x+2]x[y, y+1] when (x - y) % 4 === 0,
    //   Put V at [x, x+1]x[y, y+2] when (x - y) % 4 === 2!
    // Check coverage of every unit cell (cx, cy):
    //   (cx - cy) mod 4 === 0: left half of H(cx, cy)
    //   (cx - cy) mod 4 === 1: right half of H(cx-1, cy) [since (cx-1)-cy ≡ 0]
    //   (cx - cy) mod 4 === 2: bottom half of V(cx, cy)
    //   (cx - cy) mod 4 === 3: top half of V(cx, cy-1) [since cx-(cy-1) ≡ 2? Wait: cx - (cy-1) = cx - cy + 1 ≡ 0!]
    // Let's fix the sign: use (x + y) mod 4!
    //   (cx + cy) mod 4 === 0: left half of H(cx, cy)
    //   (cx + cy) mod 4 === 1: right half of H(cx-1, cy) [(cx-1)+cy ≡ 0]
    //   (cx + cy) mod 4 === 2: bottom half of V(cx, cy)
    //   (cx + cy) mod 4 === 3: top half of V(cx, cy-1) [cx+(cy-1) ≡ 2]  --> 100% EXACT PARTITION OF Z^2!!
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const mod = (((x + y) % 4) + 4) % 4;
        if (mod === 0) {
          rawTiles.push({
            tileType: 'herringbone-h',
            vertices: [
              { x, y },
              { x: x + 1, y },
              { x: x + 2, y },
              { x: x + 2, y: y + 1 },
              { x: x + 1, y: y + 1 },
              { x, y: y + 1 },
            ],
          });
        } else if (mod === 2) {
          rawTiles.push({
            tileType: 'herringbone-v',
            vertices: [
              { x, y },
              { x: x + 1, y },
              { x: x + 1, y: y + 1 },
              { x: x + 1, y: y + 2 },
              { x, y: y + 2 },
              { x, y: y + 1 },
            ],
          });
        }
      }
    }

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
