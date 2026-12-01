import type { BoundingBox, Point, RawTile, Tile, TilingMesh } from './types';

/**
 * Signed area of a simple polygon (positive if counter-clockwise).
 */
export function signedPolygonArea(vertices: readonly Point[]): number {
  let sum = 0;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % n];
    sum += a.x * b.y - b.x * a.y;
  }
  return 0.5 * sum;
}

/**
 * Ensures polygon vertices are ordered counter-clockwise.
 */
export function ensureCCW(vertices: readonly Point[]): Point[] {
  if (signedPolygonArea(vertices) < 0) {
    return [...vertices].reverse();
  }
  return [...vertices];
}

/**
 * Computes exact area centroid (center of mass) of a simple polygon.
 * Works accurately for both convex polygons and concave Penrose darts.
 */
export function polygonCentroid(vertices: readonly Point[]): Point {
  const n = vertices.length;
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % n];
    const cross = a.x * b.y - b.x * a.y;
    area2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area2) < 1e-12) {
    let sx = 0;
    let sy = 0;
    for (const v of vertices) {
      sx += v.x;
      sy += v.y;
    }
    return { x: sx / n, y: sy / n };
  }
  const factor = 1 / (3 * area2);
  return { x: cx * factor, y: cy * factor };
}

/**
 * Distance from point p to line segment ab.
 */
function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-18) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Minimum distance from a point to any edge of the polygon (used to scale tile labels).
 */
export function minEdgeDistance(p: Point, vertices: readonly Point[]): number {
  let minD = Infinity;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const d = pointToSegmentDist(p, vertices[i], vertices[(i + 1) % n]);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Ray-casting point-in-polygon test (handles convex and concave polygons).
 */
export function pointInPolygon(p: Point, vertices: readonly Point[]): boolean {
  let inside = false;
  const n = vertices.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;

    const intersects =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function computeBBox(points: readonly Point[]): BoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Builds the exact geometric dual of a primal tiling: every interior vertex of degree
 * `expectedDegree` becomes a dual polygon whose vertices are the centroids of the
 * incident primal faces ordered counter-clockwise.
 */
export function buildDualTiles(
  primalTiles: readonly RawTile[],
  expectedDegree: number,
  classify?: (center: Point, vertices: readonly Point[], index: number) => string,
): RawTile[] {
  const scale = 1e4;
  const keyOf = (p: Point) => `${Math.round(p.x * scale)},${Math.round(p.y * scale)}`;

  const vertexPos = new Map<string, Point>();
  const vertexFaceCentroids = new Map<string, Point[]>();

  for (const face of primalTiles) {
    const centroid = polygonCentroid(face.vertices);
    for (const v of face.vertices) {
      const k = keyOf(v);
      if (!vertexPos.has(k)) {
        vertexPos.set(k, v);
        vertexFaceCentroids.set(k, [centroid]);
      } else {
        vertexFaceCentroids.get(k)!.push(centroid);
      }
    }
  }

  const dualTiles: RawTile[] = [];
  let idx = 0;
  for (const [k, centroids] of vertexFaceCentroids.entries()) {
    if (centroids.length !== expectedDegree) continue;
    const center = vertexPos.get(k)!;
    const sorted = [...centroids].sort(
      (a, b) =>
        Math.atan2(a.y - center.y, a.x - center.x) -
        Math.atan2(b.y - center.y, b.x - center.x),
    );
    const tileType = classify ? classify(center, sorted, idx) : 'dual';
    dualTiles.push({ tileType, vertices: sorted });
    idx++;
  }
  return dualTiles;
}

/**
 * Crops a set of whole tiles to those whose centroids fall inside a target rectangle
 * centered at (centerX, centerY), sized to approximately match targetTileCount.
 */
export function cropTilesToRectangle(
  rawTiles: readonly RawTile[],
  targetTileCount: number,
  aspectRatio: number,
  centerX = 0,
  centerY = 0,
): RawTile[] {
  if (rawTiles.length === 0) return [];

  let totalArea = 0;
  const withCentroids = rawTiles.map((tile) => {
    const verts = ensureCCW(tile.vertices);
    const area = Math.abs(signedPolygonArea(verts));
    totalArea += area;
    return {
      tile: { vertices: verts, tileType: tile.tileType },
      centroid: polygonCentroid(verts),
    };
  });

  const avgArea = totalArea / rawTiles.length;
  const targetArea = targetTileCount * avgArea;
  const rectH = Math.sqrt(targetArea / aspectRatio);
  const rectW = rectH * aspectRatio;
  const halfW = rectW / 2;
  const halfH = rectH / 2;

  const cropped: RawTile[] = [];
  for (const item of withCentroids) {
    if (
      item.centroid.x >= centerX - halfW &&
      item.centroid.x <= centerX + halfW &&
      item.centroid.y >= centerY - halfH &&
      item.centroid.y <= centerY + halfH
    ) {
      cropped.push(item.tile);
    }
  }
  return cropped;
}

/**
 * Builds a complete TilingMesh with exact vertex-sharing and edge-sharing
 * adjacency graphs using tolerance-safe spatial vertex deduplication.
 */
export function buildMesh(
  tilingId: string,
  rawTiles: readonly RawTile[],
  hasDistinctAdjacency: boolean,
): TilingMesh {
  if (rawTiles.length === 0) {
    return {
      tilingId,
      tiles: [],
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 },
      averageEdgeLength: 1,
      hasDistinctAdjacency,
    };
  }

  // Estimate average edge length for scale-invariant tolerance
  let edgeSum = 0;
  let edgeCount = 0;
  const normalizedTiles = rawTiles.map((t) => ({
    vertices: ensureCCW(t.vertices),
    tileType: t.tileType,
  }));

  for (const t of normalizedTiles) {
    const n = t.vertices.length;
    for (let i = 0; i < n; i++) {
      const a = t.vertices[i];
      const b = t.vertices[(i + 1) % n];
      edgeSum += Math.hypot(b.x - a.x, b.y - a.y);
      edgeCount++;
    }
  }
  const averageEdgeLength = edgeCount > 0 ? edgeSum / edgeCount : 1;
  const eps = averageEdgeLength * 1e-4;
  const cellSize = eps * 2;

  // Spatial hash for canonical vertex IDs (checks 3x3 cells to avoid boundary misses)
  const canonicalPoints: Point[] = [];
  const grid = new Map<string, number[]>();

  function getVertexId(p: Point): number {
    const gx = Math.floor(p.x / cellSize);
    const gy = Math.floor(p.y / cellSize);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${gx + dx},${gy + dy}`;
        const bucket = grid.get(key);
        if (!bucket) continue;
        for (const vid of bucket) {
          const q = canonicalPoints[vid];
          if (Math.hypot(p.x - q.x, p.y - q.y) <= eps) {
            return vid;
          }
        }
      }
    }
    const vid = canonicalPoints.length;
    canonicalPoints.push(p);
    const key = `${gx},${gy}`;
    const bucket = grid.get(key);
    if (bucket) {
      bucket.push(vid);
    } else {
      grid.set(key, [vid]);
    }
    return vid;
  }

  const vertexToTiles = new Map<number, number[]>();
  const edgeToTiles = new Map<string, number[]>();

  const tileVertexIds: number[][] = [];

  for (let tileId = 0; tileId < normalizedTiles.length; tileId++) {
    const verts = normalizedTiles[tileId].vertices;
    const vids = verts.map(getVertexId);
    tileVertexIds.push(vids);

    for (const vid of vids) {
      const list = vertexToTiles.get(vid);
      if (list) list.push(tileId);
      else vertexToTiles.set(vid, [tileId]);
    }

    const n = vids.length;
    for (let i = 0; i < n; i++) {
      const a = vids[i];
      const b = vids[(i + 1) % n];
      const eKey = a < b ? `${a}:${b}` : `${b}:${a}`;
      const list = edgeToTiles.get(eKey);
      if (list) list.push(tileId);
      else edgeToTiles.set(eKey, [tileId]);
    }
  }

  // Compute adjacency sets
  const vertexNeighborSets = normalizedTiles.map(() => new Set<number>());
  const edgeNeighborSets = normalizedTiles.map(() => new Set<number>());

  for (const tilesAtVertex of vertexToTiles.values()) {
    for (let i = 0; i < tilesAtVertex.length; i++) {
      for (let j = i + 1; j < tilesAtVertex.length; j++) {
        const a = tilesAtVertex[i];
        const b = tilesAtVertex[j];
        vertexNeighborSets[a].add(b);
        vertexNeighborSets[b].add(a);
      }
    }
  }

  for (const tilesAtEdge of edgeToTiles.values()) {
    for (let i = 0; i < tilesAtEdge.length; i++) {
      for (let j = i + 1; j < tilesAtEdge.length; j++) {
        const a = tilesAtEdge[i];
        const b = tilesAtEdge[j];
        edgeNeighborSets[a].add(b);
        edgeNeighborSets[b].add(a);
      }
    }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const tiles: Tile[] = normalizedTiles.map((t, id) => {
    const centroid = polygonCentroid(t.vertices);
    const labelRadius = minEdgeDistance(centroid, t.vertices);
    const bbox = computeBBox(t.vertices);
    if (bbox.minX < minX) minX = bbox.minX;
    if (bbox.minY < minY) minY = bbox.minY;
    if (bbox.maxX > maxX) maxX = bbox.maxX;
    if (bbox.maxY > maxY) maxY = bbox.maxY;

    return {
      id,
      vertices: t.vertices,
      centroid,
      labelRadius,
      bbox,
      tileType: t.tileType,
      vertexNeighbors: Array.from(vertexNeighborSets[id]).sort((a, b) => a - b),
      edgeNeighbors: Array.from(edgeNeighborSets[id]).sort((a, b) => a - b),
    };
  });

  return {
    tilingId,
    tiles,
    bbox: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
    averageEdgeLength,
    hasDistinctAdjacency,
  };
}
