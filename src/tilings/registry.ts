import { ammannBeenkerTiling } from './ammannBeenker';
import { cairoPentagonalTiling } from './cairoPentagonal';
import { einsteinHatTiling } from './einsteinHat';
import { floretPentagonalTiling } from './floretPentagonal';
import { hexagonalTiling } from './hexagonal';
import { penroseP1Tiling } from './penroseP1';
import { penroseP2Tiling } from './penroseP2';
import { penroseP3Tiling } from './penroseP3';
import { rhombilleTiling } from './rhombille';
import { rhombitrihexagonalTiling } from './rhombitrihexagonal';
import { snubSquareTiling } from './snubSquare';
import { spectreMonotileTiling } from './spectreMonotile';
import { squareTiling } from './square';
import { triangularTiling } from './triangular';
import { trihexagonalTiling } from './trihexagonal';
import { truncatedHexagonalTiling } from './truncatedHexagonal';
import { truncatedSquareTiling } from './truncatedSquare';
import { truncatedTrihexagonalTiling } from './truncatedTrihexagonal';
import type { TilingGenerator } from './types';

export const TILING_REGISTRY: readonly TilingGenerator[] = [
  // Penrose & Aperiodic
  penroseP3Tiling,
  penroseP2Tiling,
  penroseP1Tiling,
  einsteinHatTiling,
  spectreMonotileTiling,
  ammannBeenkerTiling,
  // Regular (Xbomb)
  squareTiling,
  triangularTiling,
  hexagonalTiling,
  // Semi-Regular (Archimedean) & Dual (Laves)
  cairoPentagonalTiling,
  floretPentagonalTiling,
  rhombitrihexagonalTiling,
  trihexagonalTiling,
  truncatedSquareTiling,
  truncatedHexagonalTiling,
  truncatedTrihexagonalTiling,
  snubSquareTiling,
  rhombilleTiling,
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
