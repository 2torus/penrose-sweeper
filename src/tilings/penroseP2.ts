import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import { createInitialSunP3, subdivideP3, type P3Triangle } from './penroseP3';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * Half-tile for Penrose P2 (Kites & Darts), derived via Conway's exact local
 * bijection from the P3 Robinson triangulation:
 * - 'kite': 36-72-72 acute triangle  (|AB| = |AC| = 1, |BC| = 1/PHI). Shared kite axis = AB.
 * - 'dart': 108-36-36 obtuse triangle (|AB| = |AC| = 1/PHI, |BC| = 1). Shared dart axis = AB.
 */
interface P2HalfTile {
  readonly kind: 'kite' | 'dart';
  readonly a: Point;
  readonly b: Point;
  readonly c: Point;
}

function lerpInvPhi(p: Point, q: Point): Point {
  return {
    x: p.x + (q.x - p.x) / PHI,
    y: p.y + (q.y - p.y) / PHI,
  };
}

function convertP3ToP2Halves(p3Triangles: readonly P3Triangle[]): P2HalfTile[] {
  const halves: P2HalfTile[] = [];
  for (const t of p3Triangles) {
    if (t.kind === 'thin') {
      // Every P3 thin half-rhomb is a P2 half-kite with shared axis AB
      halves.push({ kind: 'kite', a: t.a, b: t.b, c: t.c });
    } else {
      // Every P3 thick half-rhomb splits at R on BC (|BR| = 1, |RC| = 1/phi)
      // into one half-kite (axis BA) and one half-dart (axis RC)
      const r = lerpInvPhi(t.b, t.c);
      halves.push(
        { kind: 'kite', a: t.b, b: t.a, c: r },
        { kind: 'dart', a: r, b: t.c, c: t.a },
      );
    }
  }
  return halves;
}

function glueKiteDartHalves(halves: readonly P2HalfTile[]): RawTile[] {
  const byAxis = new Map<string, P2HalfTile[]>();
  const scale = 1e4;

  const keyOf = (p: Point) => `${Math.round(p.x * scale)},${Math.round(p.y * scale)}`;
  const edgeKey = (p: Point, q: Point) => {
    const kp = keyOf(p);
    const kq = keyOf(q);
    return kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
  };

  for (const t of halves) {
    const k = `${t.kind}:${edgeKey(t.a, t.b)}`;
    const group = byAxis.get(k);
    if (group) group.push(t);
    else byAxis.set(k, [t]);
  }

  const tiles: RawTile[] = [];
  for (const group of byAxis.values()) {
    if (group.length === 2) {
      const [t1, t2] = group;
      if (t1.kind === 'kite') {
        // Kite: A (72° apex), C1 (72°), B (144° tail), C2 (72°)
        tiles.push({
          tileType: 'kite',
          vertices: [t1.a, t1.c, t1.b, t2.c],
        });
      } else {
        // Dart: B (72° apex), C1 (36°), A (216° reflex), C2 (36°)
        tiles.push({
          tileType: 'dart',
          vertices: [t1.b, t1.c, t1.a, t2.c],
        });
      }
    }
  }
  return tiles;
}

function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const penroseP2Tiling: TilingGenerator = {
  id: 'penrose-p2',
  name: 'Penrose P2 (Kites & Darts)',
  shortName: 'Penrose P2',
  category: 'aperiodic',
  description: 'Aperiodic Penrose P2 tiling of convex kites and concave darts.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    let depth = 4;
    while (5 * Math.pow(PHI, 2 * depth - 1) < targetTileCount * 3.5 && depth < 10) {
      depth++;
    }

    const initialRadius = Math.pow(PHI, depth);
    const rng = seed !== undefined ? seededRandom(seed) : null;
    const rotation = rng ? rng() * Math.PI * 2 : Math.PI / 10;

    let tris = createInitialSunP3(initialRadius, rotation);
    for (let i = 0; i < depth; i++) {
      tris = subdivideP3(tris);
    }

    const halves = convertP3ToP2Halves(tris);
    const allTiles = glueKiteDartHalves(halves);

    const safeOffsetRadius = initialRadius * 0.15;
    const cx = rng ? (rng() * 2 - 1) * safeOffsetRadius : 0;
    const cy = rng ? (rng() * 2 - 1) * safeOffsetRadius : 0;

    const cropped = cropTilesToRectangle(allTiles, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
