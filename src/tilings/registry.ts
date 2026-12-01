import { ammannBeenkerTiling } from './ammannBeenker';
import { cairoPentagonalTiling } from './cairoPentagonal';
import { hexagonalTiling } from './hexagonal';
import { penroseP2Tiling } from './penroseP2';
import { penroseP3Tiling } from './penroseP3';
import { rhombilleTiling } from './rhombille';
import { snubSquareTiling } from './snubSquare';
import { squareTiling } from './square';
import { triangularTiling } from './triangular';
import { trihexagonalTiling } from './trihexagonal';
import { truncatedSquareTiling } from './truncatedSquare';
import type { TilingGenerator } from './types';

export const TILING_REGISTRY: readonly TilingGenerator[] = [
  // Penrose & Aperiodic
  penroseP3Tiling,
  penroseP2Tiling,
  ammannBeenkerTiling,
  // Regular (Xbomb)
  squareTiling,
  triangularTiling,
  hexagonalTiling,
  // Semi-Regular (Archimedean) & Dual (Laves)
  cairoPentagonalTiling,
  trihexagonalTiling,
  truncatedSquareTiling,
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
