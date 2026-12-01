import { ammannBeenkerTiling } from './ammannBeenker';
import { cairoPentagonalTiling } from './cairoPentagonal';
import { chairTiling } from './chairTiling';
import { einsteinHatTiling } from './einsteinHat';
import { elongatedTriangularTiling } from './elongatedTriangular';
import { floretPentagonalTiling } from './floretPentagonal';
import { herringboneTiling } from './herringbone';
import { hexagonalTiling } from './hexagonal';
import {
  deltoidalTrihexagonalTiling,
  kisrhombilleTiling,
  prismaticPentagonalTiling,
  tetrakisSquareTiling,
  triakisTriangularTiling,
} from './lavesDuals';
import { penroseP1Tiling } from './penroseP1';
import { penroseP2Tiling } from './penroseP2';
import { penroseP3Tiling } from './penroseP3';
import { pinwheelTiling } from './pinwheel';
import { rhombilleTiling } from './rhombille';
import { rhombitrihexagonalTiling } from './rhombitrihexagonal';
import { snubSquareTiling } from './snubSquare';
import { snubTrihexagonalTiling } from './snubTrihexagonal';
import { spectreMonotileTiling } from './spectreMonotile';
import { squareTiling } from './square';
import { starAndCrossTiling } from './starAndCross';
import { triangularTiling } from './triangular';
import { trihexagonalTiling } from './trihexagonal';
import { truncatedHexagonalTiling } from './truncatedHexagonal';
import { truncatedSquareTiling } from './truncatedSquare';
import { truncatedTrihexagonalTiling } from './truncatedTrihexagonal';
import type { TilingGenerator } from './types';
import { voronoiTiling } from './voronoiTiling';

export const TILING_REGISTRY: readonly TilingGenerator[] = [
  // Aperiodic & Substitution (8)
  penroseP3Tiling,
  penroseP2Tiling,
  penroseP1Tiling,
  einsteinHatTiling,
  spectreMonotileTiling,
  ammannBeenkerTiling,
  pinwheelTiling,
  chairTiling,
  // Regular (3)
  squareTiling,
  triangularTiling,
  hexagonalTiling,
  // Archimedean / Semi-Regular (8 — all 8!)
  trihexagonalTiling,
  truncatedSquareTiling,
  snubSquareTiling,
  elongatedTriangularTiling,
  rhombitrihexagonalTiling,
  truncatedHexagonalTiling,
  truncatedTrihexagonalTiling,
  snubTrihexagonalTiling,
  // Laves Duals (8 — all 8!)
  cairoPentagonalTiling,
  rhombilleTiling,
  floretPentagonalTiling,
  deltoidalTrihexagonalTiling,
  kisrhombilleTiling,
  tetrakisSquareTiling,
  prismaticPentagonalTiling,
  triakisTriangularTiling,
  // Organic & Architectural (3)
  voronoiTiling,
  starAndCrossTiling,
  herringboneTiling,
];

const byId = new Map<string, TilingGenerator>(
  TILING_REGISTRY.map((g) => [g.id, g]),
);

export function getTilingGenerator(id: string): TilingGenerator {
  const gen = byId.get(id);
  if (!gen) {
    throw new Error(`Unknown tiling id: ${id}`);
  }
  return gen;
}
