import { buildMesh, cropTilesToRectangle, signedPolygonArea } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

const PHI = (1 + Math.sqrt(5)) / 2;
const PHI2 = PHI * PHI;
const SIN36 = Math.sin(Math.PI / 5);

interface P1Pentagon {
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly radius: number;
}

function pentagonVertices(p: P1Pentagon): Point[] {
  const verts: Point[] = [];
  for (let k = 0; k < 5; k++) {
    const a = p.angle + (2 * Math.PI * k) / 5;
    verts.push({
      x: p.cx + p.radius * Math.cos(a),
      y: p.cy + p.radius * Math.sin(a),
    });
  }
  return verts;
}

interface ExtractedP1 {
  readonly pentagons: readonly P1Pentagon[];
  readonly holes: readonly { readonly kind: 'p1-diamond' | 'p1-boat' | 'p1-star'; readonly vertices: readonly Point[] }[];
}

/**
 * Traces all closed interior holes (4-edge Diamonds, 7-edge Boats, 10-edge Stars)
 * bounded by the given set of non-overlapping P1 Pentagons.
 */
function findHolesBetweenPentagons(pentagons: readonly P1Pentagon[]): ExtractedP1 {
  const scale = 1e4;
  const keyOf = (p: Point) => `${Math.round(p.x * scale)},${Math.round(p.y * scale)}`;

  const vertexMap = new Map<string, Point>();
  const directedEdges = new Map<string, { u: string; v: string }>();

  for (const p of pentagons) {
    const verts = pentagonVertices(p);
    const keys = verts.map((pt) => {
      const k = keyOf(pt);
      if (!vertexMap.has(k)) vertexMap.set(k, pt);
      return k;
    });

    for (let i = 0; i < 5; i++) {
      const u = keys[i];
      const v = keys[(i + 1) % 5];
      const revKey = `${v}|${u}`;
      if (directedEdges.has(revKey)) {
        directedEdges.delete(revKey);
      } else {
        directedEdges.set(`${u}|${v}`, { u, v });
      }
    }
  }

  const outgoing = new Map<string, string[]>();
  for (const { u, v } of directedEdges.values()) {
    const list = outgoing.get(v);
    if (list) list.push(u);
    else outgoing.set(v, [u]);
  }

  const visitedEdge = new Set<string>();
  const holes: { kind: 'p1-diamond' | 'p1-boat' | 'p1-star'; vertices: Point[] }[] = [];

  for (const [start, targets] of outgoing.entries()) {
    for (const nextNode of targets) {
      const firstKey = `${start}|${nextNode}`;
      if (visitedEdge.has(firstKey)) continue;

      const loop: string[] = [start];
      let prev = start;
      let curr = nextNode;
      visitedEdge.add(firstKey);

      let guard = 0;
      while (curr !== start && guard < 20) {
        guard++;
        loop.push(curr);
        const candidates = outgoing.get(curr);
        if (!candidates || candidates.length === 0) break;

        let chosen: string | null = null;
        if (candidates.length === 1) {
          chosen = candidates[0];
        } else {
          const pPrev = vertexMap.get(prev)!;
          const pCurr = vertexMap.get(curr)!;
          const inAngle = Math.atan2(pPrev.y - pCurr.y, pPrev.x - pCurr.x);
          let bestTurn = Infinity;
          for (const cand of candidates) {
            if (visitedEdge.has(`${curr}|${cand}`)) continue;
            const pCand = vertexMap.get(cand)!;
            const outAngle = Math.atan2(pCand.y - pCurr.y, pCand.x - pCurr.x);
            let turn = outAngle - inAngle;
            while (turn <= 0) turn += Math.PI * 2;
            if (turn < bestTurn) {
              bestTurn = turn;
              chosen = cand;
            }
          }
        }
        if (!chosen) break;
        const eKey = `${curr}|${chosen}`;
        if (visitedEdge.has(eKey)) break;
        visitedEdge.add(eKey);
        prev = curr;
        curr = chosen;
      }

      if (curr === start && (loop.length === 4 || loop.length === 7 || loop.length === 10)) {
        const verts = loop.map((k) => vertexMap.get(k)!);
        if (signedPolygonArea(verts) > 1e-4) {
          const kind =
            loop.length === 4
              ? 'p1-diamond'
              : loop.length === 7
                ? 'p1-boat'
                : 'p1-star';
          holes.push({ kind, vertices: verts });
        }
      }
    }
  }

  return { pentagons, holes };
}

/**
 * Exact Penrose P1 deflation at scale 1/phi^2:
 * - Every parent Pentagon (O, theta, R) subdivides into 6 non-overlapping child Pentagons
 *   strictly inside itself: 1 inverted at O + 5 upright at O + (R/phi)*dir(theta + 72°k).
 * - Every parent Diamond / Boat / Star arm (36° tip V with adjacent shoulders S1, S2 at distance L/phi)
 *   contains 1 child Pentagon whose two shoulder vertices land exactly on S1 and S2.
 */
function deflateP1Step(state: ExtractedP1): ExtractedP1 {
  const nextMap = new Map<string, P1Pentagon>();
  const scale = 1e4;

  const addPent = (p: P1Pentagon) => {
    const key = `${Math.round(p.cx * scale)},${Math.round(p.cy * scale)}`;
    if (!nextMap.has(key)) nextMap.set(key, p);
  };

  const parentR = state.pentagons[0].radius;
  const childR = parentR / PHI2;
  const childMinDist = 2 * childR * Math.cos(Math.PI / 5) * 0.98;
  const parentEdge = 2 * parentR * SIN36;
  const waistLen = parentEdge / PHI;

  const canPlace = (cx: number, cy: number): boolean => {
    for (const existing of nextMap.values()) {
      if (Math.hypot(existing.cx - cx, existing.cy - cy) < childMinDist) {
        return false;
      }
    }
    return true;
  };

  // 1. Subdivide each parent Pentagon into 6 child Pentagons strictly inside
  for (const p of state.pentagons) {
    addPent({ cx: p.cx, cy: p.cy, angle: p.angle + Math.PI, radius: childR });
    const dist = p.radius / PHI;
    for (let k = 0; k < 5; k++) {
      const a = p.angle + (2 * Math.PI * k) / 5;
      addPent({
        cx: p.cx + dist * Math.cos(a),
        cy: p.cy + dist * Math.sin(a),
        angle: p.angle,
        radius: childR,
      });
    }
  }

  // 2. For every 36° tip in a parent Diamond, Boat, or Star, place the child Pentagon
  //    whose shoulder vertices land on the two neighboring vertices (distance L/phi apart)
  for (const hole of state.holes) {
    const verts = hole.vertices;
    const n = verts.length;
    for (let i = 0; i < n; i++) {
      const prev = verts[(i - 1 + n) % n];
      const tip = verts[i];
      const next = verts[(i + 1) % n];
      const dWaist = Math.hypot(next.x - prev.x, next.y - prev.y);
      if (Math.abs(dWaist - waistLen) > parentEdge * 0.05) continue;

      // Midpoint of shoulders S1 (prev) and S2 (next)
      const mx = (prev.x + next.x) * 0.5;
      const my = (prev.y + next.y) * 0.5;
      // Unit vector pointing FROM tip TOWARD midpoint (inward into the hole)
      const dx = mx - tip.x;
      const dy = my - tip.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) continue;
      const ux = dx / len;
      const uy = dy / len;

      // For a regular pentagon of radius childR, its two shoulder vertices (k=1, k=4)
      // lie at distance childR * cos(72°) = childR / (2*phi) ahead of the center along the apex axis!
      // Wait: if apex points INWARD (along u), shoulders are at -childR * cos(36°)? No:
      // Vertices at 0°, 72°, 144°, 216°, 288°:
      //   k=1 (72°) and k=4 (-72°) have x = +childR * cos(72°) = +childR / (2*phi), y = ±childR * sin(72°) = ±waistLen/2!
      // So if apex (0°) points toward the tip (-u), then shoulders are at +(-u)*childR/(2*phi),
      // meaning center is at M + u * (childR / (2*phi)) with apex angle = atan2(-uy, -ux)!
      const offset = childR / (2 * PHI);
      const cx = mx - ux * offset;
      const cy = my - uy * offset;
      if (canPlace(cx, cy)) {
        addPent({
          cx,
          cy,
          angle: Math.atan2(uy, ux),
          radius: childR,
        });
      }
    }
  }

  return findHolesBetweenPentagons(Array.from(nextMap.values()));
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

export const penroseP1Tiling: TilingGenerator = {
  id: 'penrose-p1',
  name: 'Penrose P1 (Pentagons & Stars)',
  shortName: 'Penrose P1',
  category: 'aperiodic',
  description: 'Roger Penrose’s original 1974 aperiodic tiling of pentagons, stars, boats, and diamonds.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    // Each scale-1/phi^2 step multiplies tile count by ~6.85:
    // Start with a 6-pentagon cluster (depth 1 -> ~50, depth 2 -> ~340, depth 3 -> ~2300)
    const steps = targetTileCount > 110 ? 3 : 2;

    const rng = seed !== undefined ? seededRandom(seed) : null;
    const baseAngle = rng ? rng() * Math.PI * 2 : -Math.PI / 2;

    const finalRadius = 1 / (2 * SIN36);
    const initialRadius = finalRadius * Math.pow(PHI2, steps);

    // Initial seed: 1 central inverted pentagon + 5 surrounding upright pentagons (exact P1 rosette)
    const initPents: P1Pentagon[] = [
      { cx: 0, cy: 0, angle: baseAngle + Math.PI, radius: initialRadius },
    ];
    const ringDist = 2 * initialRadius * Math.cos(Math.PI / 5);
    for (let k = 0; k < 5; k++) {
      const a = baseAngle + (2 * Math.PI * k) / 5;
      initPents.push({
        cx: ringDist * Math.cos(a),
        cy: ringDist * Math.sin(a),
        angle: baseAngle,
        radius: initialRadius,
      });
    }

    let state = findHolesBetweenPentagons(initPents);
    for (let i = 0; i < steps; i++) {
      state = deflateP1Step(state);
    }

    const allTiles: RawTile[] = [
      ...state.pentagons.map((p) => ({
        tileType: 'p1-pentagon',
        vertices: pentagonVertices(p),
      })),
      ...state.holes.map((h) => ({
        tileType: h.kind,
        vertices: h.vertices,
      })),
    ];

    const safeOffset = initialRadius * 0.08;
    const cx = rng ? (rng() * 2 - 1) * safeOffset : 0;
    const cy = rng ? (rng() * 2 - 1) * safeOffset : 0;

    const cropped = cropTilesToRectangle(allTiles, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
