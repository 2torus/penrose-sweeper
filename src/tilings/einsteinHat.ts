import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

/**
 * Exact 2023 Einstein "Hat" Aperiodic Monotile (Smith, Myers, Kaplan, Goodman-Strauss)
 * using Craig S. Kaplan's H, T, P, F metatile substitution hierarchy (isohedral/hatviz).
 */

const HR3 = Math.sqrt(3) / 2;

// 2D affine matrix [a, b, tx, c, d, ty]
type Mat = readonly [number, number, number, number, number, number];

const IDENT: Mat = [1, 0, 0, 0, 1, 0];

function pt(x: number, y: number): Point {
  return { x, y };
}

function hexPt(x: number, y: number): Point {
  return { x: x + 0.5 * y, y: HR3 * y };
}

function padd(p: Point, q: Point): Point {
  return { x: p.x + q.x, y: p.y + q.y };
}

function psub(p: Point, q: Point): Point {
  return { x: p.x - q.x, y: p.y - q.y };
}

function mulMat(A: Mat, B: Mat): Mat {
  return [
    A[0] * B[0] + A[1] * B[3],
    A[0] * B[1] + A[1] * B[4],
    A[0] * B[2] + A[1] * B[5] + A[2],
    A[3] * B[0] + A[4] * B[3],
    A[3] * B[1] + A[4] * B[4],
    A[3] * B[2] + A[4] * B[5] + A[5],
  ];
}

function invMat(T: Mat): Mat {
  const det = T[0] * T[4] - T[1] * T[3];
  return [
    T[4] / det,
    -T[1] / det,
    (T[1] * T[5] - T[2] * T[4]) / det,
    -T[3] / det,
    T[0] / det,
    (T[2] * T[3] - T[0] * T[5]) / det,
  ];
}

function transPt(M: Mat, p: Point): Point {
  return {
    x: M[0] * p.x + M[1] * p.y + M[2],
    y: M[3] * p.x + M[4] * p.y + M[5],
  };
}

function ttrans(tx: number, ty: number): Mat {
  return [1, 0, tx, 0, 1, ty];
}

function trot(ang: number): Mat {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [c, -s, 0, s, c, 0];
}

function rotAbout(p: Point, ang: number): Mat {
  return mulMat(ttrans(p.x, p.y), mulMat(trot(ang), ttrans(-p.x, -p.y)));
}

function matchSeg(p: Point, q: Point): Mat {
  return [q.x - p.x, p.y - q.y, p.x, q.y - p.y, q.x - p.x, p.y];
}

function matchTwo(p1: Point, q1: Point, p2: Point, q2: Point): Mat {
  return mulMat(matchSeg(p2, q2), invMat(matchSeg(p1, q1)));
}

function intersectLines(p1: Point, q1: Point, p2: Point, q2: Point): Point {
  const d = (q2.y - p2.y) * (q1.x - p1.x) - (q2.x - p2.x) * (q1.y - p1.y);
  const uA = ((q2.x - p2.x) * (p1.y - p2.y) - (q2.y - p2.y) * (p1.x - p2.x)) / d;
  return pt(p1.x + uA * (q1.x - p1.x), p1.y + uA * (q1.y - p1.y));
}

// Canonical 13-vertex Hat outline (used for exact metatile index matching)
const HAT_13: readonly Point[] = [
  hexPt(0, 0),
  hexPt(-1, -1),
  hexPt(0, -2),
  hexPt(2, -2),
  hexPt(2, -1),
  hexPt(4, -2),
  hexPt(5, -1),
  hexPt(4, 0),
  hexPt(3, 0),
  hexPt(2, 2),
  hexPt(0, 3),
  hexPt(0, 2),
  hexPt(-1, 2),
];

// 14-vertex Hat outline (inserts midpoint hexPt(1,-2) on the length-2 colinear edge
// so every shared edge between adjacent Hats matches vertex-to-vertex with zero T-junctions)
const HAT_14: readonly Point[] = [
  HAT_13[0],
  HAT_13[1],
  HAT_13[2],
  hexPt(1, -2),
  HAT_13[3],
  HAT_13[4],
  HAT_13[5],
  HAT_13[6],
  HAT_13[7],
  HAT_13[8],
  HAT_13[9],
  HAT_13[10],
  HAT_13[11],
  HAT_13[12],
];

interface HatNode {
  readonly kind: 'hat';
  readonly isReflected: boolean;
}

interface MetaNode {
  readonly kind: 'meta';
  shape: Point[];
  children: { T: Mat; node: TreeNode }[];
}

type TreeNode = HatNode | MetaNode;

function evalChild(meta: MetaNode, childIdx: number, vertexIdx: number): Point {
  const ch = meta.children[childIdx];
  const sub = ch.node as MetaNode;
  return transPt(ch.T, sub.shape[vertexIdx]);
}

function recentre(meta: MetaNode): void {
  let cx = 0;
  let cy = 0;
  for (const p of meta.shape) {
    cx += p.x;
    cy += p.y;
  }
  cx /= meta.shape.length;
  cy /= meta.shape.length;
  const tr = ttrans(-cx, -cy);
  meta.shape = meta.shape.map((p) => transPt(tr, p));
  for (const ch of meta.children) {
    ch.T = mulMat(tr, ch.T);
  }
}

function initH(): MetaNode {
  const H_outline: Point[] = [
    pt(0, 0),
    pt(4, 0),
    pt(4.5, HR3),
    pt(2.5, 5 * HR3),
    pt(1.5, 5 * HR3),
    pt(-0.5, HR3),
  ];
  return {
    kind: 'meta',
    shape: H_outline,
    children: [
      {
        T: matchTwo(HAT_13[5], HAT_13[7], H_outline[5], H_outline[0]),
        node: { kind: 'hat', isReflected: false },
      },
      {
        T: matchTwo(HAT_13[9], HAT_13[11], H_outline[1], H_outline[2]),
        node: { kind: 'hat', isReflected: false },
      },
      {
        T: matchTwo(HAT_13[5], HAT_13[7], H_outline[3], H_outline[4]),
        node: { kind: 'hat', isReflected: false },
      },
      {
        T: mulMat(
          ttrans(2.5, HR3),
          mulMat([-0.5, -HR3, 0, HR3, -0.5, 0], [0.5, 0, 0, 0, -0.5, 0]),
        ),
        node: { kind: 'hat', isReflected: true },
      },
    ],
  };
}

function initT(): MetaNode {
  return {
    kind: 'meta',
    shape: [pt(0, 0), pt(3, 0), pt(1.5, 3 * HR3)],
    children: [
      {
        T: [0.5, 0, 0.5, 0, 0.5, HR3],
        node: { kind: 'hat', isReflected: false },
      },
    ],
  };
}

function initP(): MetaNode {
  return {
    kind: 'meta',
    shape: [pt(0, 0), pt(4, 0), pt(3, 2 * HR3), pt(-1, 2 * HR3)],
    children: [
      {
        T: [0.5, 0, 1.5, 0, 0.5, HR3],
        node: { kind: 'hat', isReflected: false },
      },
      {
        T: mulMat(
          ttrans(0, 2 * HR3),
          mulMat([0.5, HR3, 0, -HR3, 0.5, 0], [0.5, 0, 0, 0, 0.5, 0]),
        ),
        node: { kind: 'hat', isReflected: false },
      },
    ],
  };
}

function initF(): MetaNode {
  return {
    kind: 'meta',
    shape: [pt(0, 0), pt(3, 0), pt(3.5, HR3), pt(3, 2 * HR3), pt(-1, 2 * HR3)],
    children: [
      {
        T: [0.5, 0, 1.5, 0, 0.5, HR3],
        node: { kind: 'hat', isReflected: false },
      },
      {
        T: mulMat(
          ttrans(0, 2 * HR3),
          mulMat([0.5, HR3, 0, -HR3, 0.5, 0], [0.5, 0, 0, 0, 0.5, 0]),
        ),
        node: { kind: 'hat', isReflected: false },
      },
    ],
  };
}

type PatchRule =
  | readonly [string]
  | readonly [number, number, string, number]
  | readonly [number, number, number, number, string, number];

const PATCH_RULES: readonly PatchRule[] = [
  ['H'],
  [0, 0, 'P', 2],
  [1, 0, 'H', 2],
  [2, 0, 'P', 2],
  [3, 0, 'H', 2],
  [4, 4, 'P', 2],
  [0, 4, 'F', 3],
  [2, 4, 'F', 3],
  [4, 1, 3, 2, 'F', 0],
  [8, 3, 'H', 0],
  [9, 2, 'P', 0],
  [10, 2, 'H', 0],
  [11, 4, 'P', 2],
  [12, 0, 'H', 2],
  [13, 0, 'F', 3],
  [14, 2, 'F', 1],
  [15, 3, 'H', 4],
  [8, 2, 'F', 1],
  [17, 3, 'H', 0],
  [18, 2, 'P', 0],
  [19, 2, 'H', 2],
  [20, 4, 'F', 3],
  [20, 0, 'P', 2],
  [22, 0, 'H', 2],
  [23, 4, 'F', 3],
  [23, 0, 'F', 3],
  [16, 0, 'P', 2],
  [9, 4, 0, 2, 'T', 2],
  [4, 0, 'F', 3],
];

function constructPatch(H: MetaNode, T: MetaNode, P: MetaNode, F: MetaNode): MetaNode {
  const shapes: Record<string, MetaNode> = { H, T, P, F };
  const children: { T: Mat; node: MetaNode }[] = [];

  for (const r of PATCH_RULES) {
    if (r.length === 1) {
      children.push({ T: IDENT, node: shapes[r[0]] });
    } else if (r.length === 4) {
      const parent = children[r[0]];
      const poly = parent.node.shape;
      const Ppt = transPt(parent.T, poly[(r[1] + 1) % poly.length]);
      const Qpt = transPt(parent.T, poly[r[1]]);
      const nshp = shapes[r[2]];
      const npoly = nshp.shape;
      children.push({
        T: matchTwo(npoly[r[3]], npoly[(r[3] + 1) % npoly.length], Ppt, Qpt),
        node: nshp,
      });
    } else {
      const chP = children[r[0]];
      const chQ = children[r[2]];
      const Ppt = transPt(chQ.T, chQ.node.shape[r[3]]);
      const Qpt = transPt(chP.T, chP.node.shape[r[1]]);
      const nshp = shapes[r[4]];
      const npoly = nshp.shape;
      children.push({
        T: matchTwo(npoly[r[5]], npoly[(r[5] + 1) % npoly.length], Ppt, Qpt),
        node: nshp,
      });
    }
  }

  return { kind: 'meta', shape: [], children };
}

function constructMetatiles(patch: MetaNode): {
  H: MetaNode;
  T: MetaNode;
  P: MetaNode;
  F: MetaNode;
} {
  const bps1 = evalChild(patch, 8, 2);
  const bps2 = evalChild(patch, 21, 2);
  const rbps = transPt(rotAbout(bps1, (-2 * Math.PI) / 3), bps2);

  const p72 = evalChild(patch, 7, 2);
  const p252 = evalChild(patch, 25, 2);

  const llc = intersectLines(bps1, rbps, evalChild(patch, 6, 2), p72);
  let w = psub(evalChild(patch, 6, 2), llc);

  const new_H_outline: Point[] = [llc, bps1];
  w = transPt(trot(-Math.PI / 3), w);
  new_H_outline.push(padd(new_H_outline[1], w));
  new_H_outline.push(evalChild(patch, 14, 2));
  w = transPt(trot(-Math.PI / 3), w);
  new_H_outline.push(psub(new_H_outline[3], w));
  new_H_outline.push(evalChild(patch, 6, 2));

  const new_H: MetaNode = {
    kind: 'meta',
    shape: new_H_outline,
    children: [0, 9, 16, 27, 26, 6, 1, 8, 10, 15].map((i) => ({ ...patch.children[i] })),
  };

  const new_P_outline: Point[] = [p72, padd(p72, psub(bps1, llc)), bps1, llc];
  const new_P: MetaNode = {
    kind: 'meta',
    shape: new_P_outline,
    children: [7, 2, 3, 4, 28].map((i) => ({ ...patch.children[i] })),
  };

  const new_F_outline: Point[] = [
    bps2,
    evalChild(patch, 24, 2),
    evalChild(patch, 25, 0),
    p252,
    padd(p252, psub(llc, bps1)),
  ];
  const new_F: MetaNode = {
    kind: 'meta',
    shape: new_F_outline,
    children: [21, 20, 22, 23, 24, 25].map((i) => ({ ...patch.children[i] })),
  };

  const AAA = new_H_outline[2];
  const BBB = padd(new_H_outline[1], psub(new_H_outline[4], new_H_outline[5]));
  const CCC = transPt(rotAbout(BBB, -Math.PI / 3), AAA);
  const new_T: MetaNode = {
    kind: 'meta',
    shape: [BBB, CCC, AAA],
    children: [{ ...patch.children[11] }],
  };

  recentre(new_H);
  recentre(new_P);
  recentre(new_F);
  recentre(new_T);

  return { H: new_H, T: new_T, P: new_P, F: new_F };
}

function collectHats(node: TreeNode, T: Mat, out: RawTile[], seen: Set<string>): void {
  if (node.kind === 'hat') {
    const verts = HAT_14.map((p) => transPt(T, p));
    let cx = 0;
    let cy = 0;
    for (const v of verts) {
      cx += v.x;
      cy += v.y;
    }
    cx /= verts.length;
    cy /= verts.length;
    const key = `${Math.round(cx * 200)},${Math.round(cy * 200)}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({
        tileType: node.isReflected ? 'hat-reflected' : 'hat',
        vertices: verts,
      });
    }
    return;
  }

  for (const ch of node.children) {
    collectHats(ch.node, mulMat(T, ch.T), out, seen);
  }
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

export const einsteinHatTiling: TilingGenerator = {
  id: 'einstein-hat',
  name: 'Einstein "Hat" Monotile',
  shortName: 'Hat Monotile',
  category: 'aperiodic',
  description: '2023 aperiodic monotile ("Einstein" 13-sided polykite) with rare reflected anti-hats.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    let tileset = {
      H: initH(),
      T: initT(),
      P: initP(),
      F: initF(),
    };

    // Level 2 patch ~ 400 hats, Level 3 ~ 2,700 hats
    const levels = targetTileCount > 180 ? 3 : 2;
    let patch = constructPatch(tileset.H, tileset.T, tileset.P, tileset.F);
    for (let i = 1; i < levels; i++) {
      tileset = constructMetatiles(patch);
      patch = constructPatch(tileset.H, tileset.T, tileset.P, tileset.F);
    }

    const rng = seed !== undefined ? seededRandom(seed) : null;
    const rot = rng ? trot(rng() * Math.PI * 2) : IDENT;

    const rawHats: RawTile[] = [];
    const seen = new Set<string>();
    collectHats(patch, rot, rawHats, seen);

    let sumX = 0;
    let sumY = 0;
    for (const h of rawHats) {
      sumX += h.vertices[0].x;
      sumY += h.vertices[0].y;
    }
    const cx = rawHats.length > 0 ? sumX / rawHats.length : 0;
    const cy = rawHats.length > 0 ? sumY / rawHats.length : 0;

    const cropped = cropTilesToRectangle(rawHats, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
