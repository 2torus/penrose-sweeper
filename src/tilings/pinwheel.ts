import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

/**
 * Conway–Radin Pinwheel Aperiodic Tiling:
 * Right triangles with legs 1 : 2 and hypotenuse sqrt(5) that appear in infinitely many
 * orientations under 5-triangle deflation (scale 1/sqrt(5)).
 */
interface PinwheelTri {
  readonly a: Point; // 90° corner
  readonly b: Point; // short leg end (|AB| = L)
  readonly c: Point; // long leg end (|AC| = 2L)
}

function lerp(p: Point, q: Point, t: number): Point {
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}

function subdividePinwheel(tris: readonly PinwheelTri[]): PinwheelTri[] {
  const next: PinwheelTri[] = [];
  for (const { a, b, c } of tris) {
    const d = lerp(a, c, 0.5);
    const e = lerp(b, c, 0.2);
    const f = lerp(b, c, 0.6);
    const g = lerp(a, e, 0.5);

    next.push(
      { a: e, b, c: a },
      { a: g, b: a, c: d },
      { a: g, b: e, c: d },
      { a: f, b: d, c: e },
      { a: f, b: d, c },
    );
  }
  return next;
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

export const pinwheelTiling: TilingGenerator = {
  id: 'pinwheel',
  name: 'Conway–Radin Pinwheel',
  shortName: 'Pinwheel',
  category: 'aperiodic',
  description: 'Aperiodic tiling of 1:2:√5 right triangles appearing in infinitely many orientations.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    // 2 initial triangles * 5^depth total triangles
    let depth = 3;
    while (2 * Math.pow(5, depth) < targetTileCount * 3 && depth < 6) {
      depth++;
    }

    const scale = Math.pow(Math.sqrt(5), depth);
    const w = 2 * scale;
    const h = 1 * scale;

    // Start with a 2x1 rectangle split into two 1:2:sqrt(5) triangles
    let tris: PinwheelTri[] = [
      { a: { x: -w / 2, y: -h / 2 }, b: { x: -w / 2, y: h / 2 }, c: { x: w / 2, y: -h / 2 } },
      { a: { x: w / 2, y: h / 2 }, b: { x: w / 2, y: -h / 2 }, c: { x: -w / 2, y: h / 2 } },
    ];

    for (let i = 0; i < depth; i++) {
      tris = subdividePinwheel(tris);
    }

    const rng = seed !== undefined ? seededRandom(seed) : null;
    const angle = rng ? rng() * Math.PI * 2 : 0;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rot = (p: Point): Point => ({
      x: p.x * cosA - p.y * sinA,
      y: p.x * sinA + p.y * cosA,
    });

    const rawTiles: RawTile[] = tris.map((t) => {
      const ra = rot(t.a);
      const rb = rot(t.b);
      const rc = rot(t.c);
      // Classify by orientation bucket for colorful gallery previews
      const dir = Math.atan2(rc.y - ra.y, rc.x - ra.x);
      const bucket = Math.abs(Math.floor(((dir + Math.PI) / (2 * Math.PI)) * 4)) % 4;
      return {
        tileType: `pinwheel-${bucket}`,
        vertices: [ra, rb, rc],
      };
    });

    const cropped = cropTilesToRectangle(rawTiles, targetTileCount, aspectRatio);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
