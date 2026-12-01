import { buildMesh, cropTilesToRectangle } from './meshBuilder';
import type { Point, RawTile, TilingGenerateOptions, TilingGenerator, TilingMesh } from './types';

/**
 * Exact 2023 Chiral "Spectre" Aperiodic Monotile (Smith, Myers, Kaplan, Goodman-Strauss)
 * using the 9-metatile (Gamma, Delta, Theta, Lambda, Xi, Pi, Sigma, Phi, Psi) substitution
 * hierarchy. Every tile in the plane has identical chirality (zero mirror reflections).
 */

const SQRT3 = Math.sqrt(3);
const HR3 = SQRT3 / 2;

type Mat = readonly [number, number, number, number, number, number];
const IDENT: Mat = [1, 0, 0, 0, 1, 0];
const REFLECT_X: Mat = [-1, 0, 0, 0, 1, 0];

const SPECTRE_POINTS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1.0, y: 0.0 },
  { x: 1.5, y: -HR3 },
  { x: 1.5 + HR3, y: 0.5 - HR3 },
  { x: 1.5 + HR3, y: 1.5 - HR3 },
  { x: 2.5 + HR3, y: 1.5 - HR3 },
  { x: 3 + HR3, y: 1.5 },
  { x: 3.0, y: 2.0 },
  { x: 3 - HR3, y: 1.5 },
  { x: 2.5 - HR3, y: 1.5 + HR3 },
  { x: 1.5 - HR3, y: 1.5 + HR3 },
  { x: 0.5 - HR3, y: 1.5 + HR3 },
  { x: -HR3, y: 1.5 },
  { x: 0.0, y: 1.0 },
];

const BASE_QUAD: readonly Point[] = [
  SPECTRE_POINTS[3],
  SPECTRE_POINTS[5],
  SPECTRE_POINTS[7],
  SPECTRE_POINTS[11],
];

type Label =
  | 'Gamma'
  | 'Delta'
  | 'Theta'
  | 'Lambda'
  | 'Xi'
  | 'Pi'
  | 'Sigma'
  | 'Phi'
  | 'Psi';

const TILE_NAMES: readonly Label[] = [
  'Gamma',
  'Delta',
  'Theta',
  'Lambda',
  'Xi',
  'Pi',
  'Sigma',
  'Phi',
  'Psi',
];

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

function trot(ang: number): Mat {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [c, -s, 0, s, c, 0];
}

function ttrans(tx: number, ty: number): Mat {
  return [1, 0, tx, 0, 1, ty];
}

function transTo(p: Point, q: Point): Mat {
  return ttrans(q.x - p.x, q.y - p.y);
}

function transPt(M: Mat, p: Point): Point {
  return {
    x: M[0] * p.x + M[1] * p.y + M[2],
    y: M[3] * p.x + M[4] * p.y + M[5],
  };
}

interface LeafSpectre {
  readonly kind: 'leaf';
  readonly isMystic: boolean;
  readonly quad: readonly Point[];
}

interface SuperSpectre {
  readonly kind: 'super';
  readonly children: readonly { readonly node: SpectreNode; readonly T: Mat }[];
  readonly quad: readonly Point[];
}

type SpectreNode = LeafSpectre | SuperSpectre;

function buildSpectreBase(): Record<Label, SpectreNode> {
  const sys = {} as Record<Label, SpectreNode>;
  for (const label of TILE_NAMES) {
    if (label !== 'Gamma') {
      sys[label] = { kind: 'leaf', isMystic: false, quad: BASE_QUAD };
    }
  }
  const p8 = SPECTRE_POINTS[8];
  sys.Gamma = {
    kind: 'super',
    quad: BASE_QUAD,
    children: [
      { node: { kind: 'leaf', isMystic: true, quad: BASE_QUAD }, T: IDENT },
      {
        node: { kind: 'leaf', isMystic: true, quad: BASE_QUAD },
        T: mulMat(ttrans(p8.x, p8.y), trot(Math.PI / 6)),
      },
    ],
  };
  return sys;
}

const TRANS_RULES: readonly (readonly [number, number, number])[] = [
  [60, 3, 1],
  [0, 2, 0],
  [60, 3, 1],
  [60, 3, 1],
  [0, 2, 0],
  [60, 3, 1],
  [-120, 3, 3],
];

const SUPER_RULES: Readonly<Record<Label, readonly (Label | null)[]>> = {
  Gamma: ['Pi', 'Delta', null, 'Theta', 'Sigma', 'Xi', 'Phi', 'Gamma'],
  Delta: ['Xi', 'Delta', 'Xi', 'Phi', 'Sigma', 'Pi', 'Phi', 'Gamma'],
  Theta: ['Psi', 'Delta', 'Pi', 'Phi', 'Sigma', 'Pi', 'Phi', 'Gamma'],
  Lambda: ['Psi', 'Delta', 'Xi', 'Phi', 'Sigma', 'Pi', 'Phi', 'Gamma'],
  Xi: ['Psi', 'Delta', 'Pi', 'Phi', 'Sigma', 'Psi', 'Phi', 'Gamma'],
  Pi: ['Psi', 'Delta', 'Xi', 'Phi', 'Sigma', 'Psi', 'Phi', 'Gamma'],
  Sigma: ['Xi', 'Delta', 'Xi', 'Phi', 'Sigma', 'Pi', 'Lambda', 'Gamma'],
  Phi: ['Psi', 'Delta', 'Psi', 'Phi', 'Sigma', 'Pi', 'Phi', 'Gamma'],
  Psi: ['Psi', 'Delta', 'Psi', 'Phi', 'Sigma', 'Psi', 'Phi', 'Gamma'],
};

function buildSupertiles(tileSystem: Record<Label, SpectreNode>): Record<Label, SpectreNode> {
  const quad = tileSystem.Delta.quad;
  const transforms: Mat[] = [IDENT];
  let totalDeg = 0;
  let rotation: Mat = IDENT;
  let transformedQuad: readonly Point[] = quad;

  for (const [deg, fromIdx, toIdx] of TRANS_RULES) {
    if (deg !== 0) {
      totalDeg += deg;
      rotation = trot((totalDeg * Math.PI) / 180);
      transformedQuad = quad.map((qp) => transPt(rotation, qp));
    }
    const target = transPt(transforms[transforms.length - 1], quad[fromIdx]);
    const ttt = transTo(transformedQuad[toIdx], target);
    transforms.push(mulMat(ttt, rotation));
  }

  const reflectedTransforms = transforms.map((t) => mulMat(REFLECT_X, t));

  const superQuad: readonly Point[] = [
    transPt(reflectedTransforms[6], quad[2]),
    transPt(reflectedTransforms[5], quad[1]),
    transPt(reflectedTransforms[3], quad[2]),
    transPt(reflectedTransforms[0], quad[1]),
  ];

  const next = {} as Record<Label, SpectreNode>;
  for (const label of TILE_NAMES) {
    const subs = SUPER_RULES[label];
    const children: { node: SpectreNode; T: Mat }[] = [];
    for (let i = 0; i < subs.length; i++) {
      const sub = subs[i];
      if (sub) {
        children.push({ node: tileSystem[sub], T: reflectedTransforms[i] });
      }
    }
    next[label] = { kind: 'super', children, quad: superQuad };
  }
  return next;
}

function collectSpectres(node: SpectreNode, T: Mat, out: RawTile[]): void {
  if (node.kind === 'leaf') {
    out.push({
      tileType: node.isMystic ? 'spectre-mystic' : 'spectre',
      vertices: SPECTRE_POINTS.map((p) => transPt(T, p)),
    });
    return;
  }
  for (const ch of node.children) {
    collectSpectres(ch.node, mulMat(T, ch.T), out);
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

export const spectreMonotileTiling: TilingGenerator = {
  id: 'spectre-monotile',
  name: 'Chiral "Spectre" Monotile',
  shortName: 'Spectre',
  category: 'aperiodic',
  description: '2023 chiral aperiodic monotile (14-sided Tile(1,1)) with zero mirror reflections.',
  defaultAdjacency: 'vertex',
  hasDistinctAdjacency: true,

  generate(options: TilingGenerateOptions): TilingMesh {
    const { targetTileCount, aspectRatio, seed } = options;

    // Delta at level 2 ~ 63 tiles, level 3 ~ 505 tiles, level 4 ~ 4000 tiles
    const iterations = targetTileCount > 190 ? 4 : 3;
    let sys = buildSpectreBase();
    for (let i = 0; i < iterations; i++) {
      sys = buildSupertiles(sys);
    }

    const rng = seed !== undefined ? seededRandom(seed) : null;
    const rot = rng ? trot(rng() * Math.PI * 2) : IDENT;

    const allTiles: RawTile[] = [];
    collectSpectres(sys.Delta, rot, allTiles);

    let sumX = 0;
    let sumY = 0;
    for (const t of allTiles) {
      sumX += t.vertices[0].x;
      sumY += t.vertices[0].y;
    }
    const cx = allTiles.length > 0 ? sumX / allTiles.length : 0;
    const cy = allTiles.length > 0 ? sumY / allTiles.length : 0;

    const cropped = cropTilesToRectangle(allTiles, targetTileCount, aspectRatio, cx, cy);
    return buildMesh(this.id, cropped, this.hasDistinctAdjacency);
  },
};
