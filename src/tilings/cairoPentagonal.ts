import { buildMesh, cropTilesToRectangle, polygonCentroid } from './meshBuilder';
import { generateSnubSquareRawTiles } from './snubSquare';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

/**
 * Generates the exact Catalan Cairo Pentagonal tiling (angles 90°, 120°, 120°, 90°, 120°)
 * as the geometric dual of the Archimedean Snub Square (3.3.4.3.4) tiling:
 * every interior degree-5 vertex of Snub Square becomes a pentagon whose vertices
 * are the centroids of the 5 incident faces ordered counter-clockwise.
 */
export const cairoPentagonalTiling: TilingGenerator = {
  id: 'cairo-pentagonal',
  name: 'Cairo Pentagonal',
  shortName: 'Cairo',
  category: 'laves',
  description: 'Iconic 5-sided Laves tiling (exact dual of Snub Square; 5 edge neighbors).',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio } = options;
    // Snub Square has ~1.5x as many faces as vertices, so generate a generous patch
    const primalTiles = generateSnubSquareRawTiles(Math.ceil(targetTileCount * 2.2), aspectRatio, 6);

    const scale = 1e4;
    const keyOf = (p: Point) => `${Math.round(p.x * scale)},${Math.round(p.y * scale)}`;

    const vertexPos = new Map<string, Point>();
    const vertexFaceCentroids = new Map<string, Point[]>();

    for (const face of primalTiles) {
      const centroid = polygonCentroid(face.vertices);
      for (const v of face.vertices) {
        const k = keyOf(v);
        if (!vertexPos.has(k)) {
          vertexPos.set(k, v);
          vertexFaceCentroids.set(k, [centroid]);
        } else {
          vertexFaceCentroids.get(k)!.push(centroid);
        }
      }
    }

    const dualTiles: RawTile[] = [];
    for (const [k, centroids] of vertexFaceCentroids.entries()) {
      // Only complete interior degree-5 vertices yield valid Cairo pentagons
      if (centroids.length !== 5) continue;
      const center = vertexPos.get(k)!;
      const sorted = [...centroids].sort(
        (a, b) =>
          Math.atan2(a.y - center.y, a.x - center.x) -
          Math.atan2(b.y - center.y, b.x - center.x),
      );
      // Alternate subtle tint by orientation of the pentagon's longest axis
      const dx = sorted[0].x - center.x;
      const dy = sorted[0].y - center.y;
      const orient = Math.abs(dx) > Math.abs(dy) ? 'cairo-h' : 'cairo-v';
      dualTiles.push({
        tileType: orient,
        vertices: sorted,
      });
    }

    const cropped = cropTilesToRectangle(dualTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
