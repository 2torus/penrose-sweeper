import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * Robinson triangle for Penrose P3 (Thick & Thin Rhombs):
 * - 'thick': 108-36-36 obtuse triangle (|AB| = |AC| = 1, |BC| = PHI). Shared rhomb diagonal = BC.
 * - 'thin':  36-72-72 acute triangle   (|AB| = |AC| = 1, |BC| = 1/PHI). Shared rhomb diagonal = BC.
 */
export interface P3Triangle {
  readonly kind: 'thick' | 'thin';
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

export function subdivideP3(triangles: readonly P3Triangle[]): P3Triangle[] {
  const next: P3Triangle[] = [];
  for (const t of triangles) {
    if (t.kind === 'thin') {
      // Split AB at P (|AP| = 1/phi, |PB| = 1/phi^2)
      const p = lerpInvPhi(t.a, t.b);
      next.push(
        { kind: 'thick', a: p, b: t.c, c: t.a },
        { kind: 'thin', a: t.c, b: p, c: t.b },
      );
    } else {
      // Split BA at Q (|BQ| = 1/phi) and BC at R (|BR| = 1)
      const q = lerpInvPhi(t.b, t.a);
      const r = lerpInvPhi(t.b, t.c);
      next.push(
        { kind: 'thick', a: r, b: t.c, c: t.a },
        { kind: 'thin', a: r, b: q, c: t.a },
        { kind: 'thick', a: q, b: r, c: t.b },
      );
    }
  }
  return next;
}

export function createInitialSunP3(radius: number, rotation: number): P3Triangle[] {
  // 10 obtuse 'thick' half-rhombs meeting at B = (0, 0) with angle 36 deg each
  const origin: Point = { x: 0, y: 0 };
  const tris: P3Triangle[] = [];
  const rShort = radius / PHI;
  const rLong = radius;

  for (let i = 0; i < 10; i++) {
    const thetaEven = rotation + (Math.PI / 5) * (i % 2 === 0 ? i : i + 1);
    const thetaOdd = rotation + (Math.PI / 5) * (i % 2 === 0 ? i + 1 : i);
    const a: Point = {
      x: rShort * Math.cos(thetaEven),
      y: rShort * Math.sin(thetaEven),
    };
    const c: Point = {
      x: rLong * Math.cos(thetaOdd),
      y: rLong * Math.sin(thetaOdd),
    };
    tris.push({ kind: 'thick', a, b: origin, c });
  }
  return tris;
}

function glueRhombHalves(triangles: readonly P3Triangle[]): RawTile[] {
  // Two halves of the same rhomb share their base BC
  const byBase = new Map<string, P3Triangle[]>();
  const scale = 1e4;

  const keyOf = (p: Point) => `${Math.round(p.x * scale)},${Math.round(p.y * scale)}`;
  const edgeKey = (p: Point, q: Point) => {
    const kp = keyOf(p);
    const kq = keyOf(q);
    return kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
  };

  for (const t of triangles) {
    const k = `${t.kind}:${edgeKey(t.b, t.c)}`;
    const group = byBase.get(k);
    if (group) group.push(t);
    else byBase.set(k, [t]);
  }

  const tiles: RawTile[] = [];
  for (const group of byBase.values()) {
    if (group.length === 2) {
      const [t1, t2] = group;
      // Ensure CCW winding while ALWAYS keeping vertices[0] = B and vertices[2] = C,
      // which preserves the exact Penrose P3 matching-rule orientation through buildMesh.
      const cross =
        (t1.a.x - t1.b.x) * (t1.c.y - t1.b.y) -
        (t1.a.y - t1.b.y) * (t1.c.x - t1.b.x);
      const vertices =
        cross >= 0 ? [t1.b, t1.a, t1.c, t2.a] : [t1.b, t2.a, t1.c, t1.a];
      tiles.push({
        tileType: t1.kind === 'thick' ? 'thick-rhomb' : 'thin-rhomb',
        vertices,
      });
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

export const penroseP3Tiling: TilingGenerator = {
  id: 'penrose-p3',
  name: 'Penrose P3 (Rhombs)',
  shortName: 'Penrose P3',
  category: 'aperiodic',
  description: 'Aperiodic Penrose P3 tiling of thick (72°/108°) and thin (36°/144°) rhombs.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    // Choose deflation depth so the patch comfortably covers the target rectangle
    // Depth d produces ~ 5 * phi^(2d) rhombs in the disk; we want >= 3x targetTileCount
    let depth = 4;
    while (5 * Math.pow(PHI, 2 * depth - 1) < targetTileCount * 3.5 && depth < 10) {
      depth++;
    }

    // Scale initial radius so final edge length is ~1.0
    const initialRadius = Math.pow(PHI, depth);
    const rng = seed !== undefined ? seededRandom(seed) : null;
    const rotation = rng ? rng() * Math.PI * 2 : Math.PI / 10;

    let tris = createInitialSunP3(initialRadius, rotation);
    for (let i = 0; i < depth; i++) {
      tris = subdivideP3(tris);
    }

    const allRhombs = glueRhombHalves(tris);

    // Optional slight random offset inside the safe interior of the disk
    const safeOffsetRadius = initialRadius * 0.15;
    const cx = rng ? (rng() * 2 - 1) * safeOffsetRadius : 0;
    const cy = rng ? (rng() * 2 - 1) * safeOffsetRadius : 0;

    const cropped = cropTilesToRectangle(allRhombs, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
