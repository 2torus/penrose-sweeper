import { generateElongatedTriangularRawTiles } from './elongatedTriangular';
import { buildDualTiles, buildMesh, cropTilesToRectangle } from './meshBuilder';
import { generateRhombitrihexagonalRawTiles } from './rhombitrihexagonal';
import { generateTruncatedHexagonalRawTiles } from './truncatedHexagonal';
import { generateTruncatedSquareRawTiles } from './truncatedSquare';
import { generateTruncatedTrihexagonalRawTiles } from './truncatedTrihexagonal';
import type { TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

export const deltoidalTrihexagonalTiling: TilingGenerator = {
  id: 'deltoidal-trihexagonal',
  name: 'Deltoidal Trihexagonal (V3.4.6.4)',
  shortName: 'Deltoidal',
  category: 'laves',
  description: 'Laves dual of 3.4.6.4: 6-fold rosettes of congruent kites.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const primal = generateRhombitrihexagonalRawTiles(
      Math.ceil(options.targetTileCount * 1.4),
      options.aspectRatio,
      2.5,
    );
    const dual = buildDualTiles(primal, 4, (_c, _v, i) => `laves-${i % 3}`);
    const cropped = cropTilesToRectangle(dual, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};

export const kisrhombilleTiling: TilingGenerator = {
  id: 'kisrhombille',
  name: 'Kisrhombille (V4.6.12)',
  shortName: 'Kisrhombille',
  category: 'laves',
  description: 'Laves dual of 4.6.12: 30°-60°-90° right triangles in 12-spoke wheels.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const primal = generateTruncatedTrihexagonalRawTiles(
      Math.ceil(options.targetTileCount * 0.9),
      options.aspectRatio,
      2.5,
    );
    const dual = buildDualTiles(primal, 3, (_c, _v, i) => (i % 2 === 0 ? 'tri-up' : 'tri-down'));
    const cropped = cropTilesToRectangle(dual, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};

export const tetrakisSquareTiling: TilingGenerator = {
  id: 'tetrakis-square',
  name: 'Tetrakis Square (V4.8.8)',
  shortName: 'Tetrakis',
  category: 'laves',
  description: 'Laves dual of Truncated Square: squares split into 4 right isosceles triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const primal = generateTruncatedSquareRawTiles(
      Math.ceil(options.targetTileCount * 0.9),
      options.aspectRatio,
      3,
    );
    const dual = buildDualTiles(primal, 3, (c, v) => {
      const dx = v[0].x - c.x;
      const dy = v[0].y - c.y;
      return Math.abs(dx) > Math.abs(dy) ? 'tri-up' : 'tri-down';
    });
    const cropped = cropTilesToRectangle(dual, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};

export const prismaticPentagonalTiling: TilingGenerator = {
  id: 'prismatic-pentagonal',
  name: 'Prismatic Pentagonal (V3.3.3.4.4)',
  shortName: 'Prismatic',
  category: 'laves',
  description: 'Laves dual of Elongated Triangular: house-shaped pentagons in alternating rows.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const primal = generateElongatedTriangularRawTiles(
      Math.ceil(options.targetTileCount * 2.2),
      options.aspectRatio,
      5,
    );
    const dual = buildDualTiles(primal, 5, (c, v) =>
      v[0].y > c.y ? 'floret-a' : 'floret-b',
    );
    const cropped = cropTilesToRectangle(dual, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};

export const triakisTriangularTiling: TilingGenerator = {
  id: 'triakis-triangular',
  name: 'Triakis Triangular (V3.12.12)',
  shortName: 'Triakis',
  category: 'laves',
  description: 'Laves dual of 3.12.12: 12-pointed starbursts of obtuse isosceles triangles.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const primal = generateTruncatedHexagonalRawTiles(
      Math.ceil(options.targetTileCount * 0.9),
      options.aspectRatio,
      2.5,
    );
    const dual = buildDualTiles(primal, 3, (_c, _v, i) => `laves-${i % 3}`);
    const cropped = cropTilesToRectangle(dual, options.targetTileCount, options.aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
