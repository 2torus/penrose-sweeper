import { hexagonalTiling } from './hexagonal';
import { penroseP2Tiling } from './penroseP2';
import { penroseP3Tiling } from './penroseP3';
import { squareTiling } from './square';
import { triangularTiling } from './triangular';
import type { TilingGenerator } from './types';

export const TILING_REGISTRY: readonly TilingGenerator[] = [
  squareTiling,
  triangularTiling,
  hexagonalTiling,
  penroseP3Tiling,
  penroseP2Tiling,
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
