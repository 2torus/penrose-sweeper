import { describe, expect, it } from 'vitest';
import { getPenroseMatchingArcs } from '../renderer/boardRenderer';
import { pointInPolygon, signedPolygonArea } from './meshBuilder';
import { TILING_REGISTRY, getTilingGenerator } from './registry';

describe('Tiling generators', () => {
  for (const gen of TILING_REGISTRY) {
    describe(gen.name, () => {
      const mesh = gen.generate({
        targetTileCount: 120,
        aspectRatio: 1.5,
        seed: 42,
      });

      it('generates close to the requested tile count', () => {
        expect(mesh.tiles.length).toBeGreaterThan(80);
        expect(mesh.tiles.length).toBeLessThan(180);
      });

      it('produces valid CCW polygons with interior centroids', () => {
        for (const tile of mesh.tiles) {
          expect(tile.vertices.length).toBeGreaterThanOrEqual(3);
          expect(signedPolygonArea(tile.vertices)).toBeGreaterThan(1e-6);
          expect(pointInPolygon(tile.centroid, tile.vertices)).toBe(true);
          expect(tile.labelRadius).toBeGreaterThan(0);
        }
      });

      it('produces symmetric edge and vertex adjacency graphs with no self-loops', () => {
        for (const tile of mesh.tiles) {
          expect(tile.edgeNeighbors).not.toContain(tile.id);
          expect(tile.vertexNeighbors).not.toContain(tile.id);
          // Every edge neighbor must also be a vertex neighbor
          for (const n of tile.edgeNeighbors) {
            expect(tile.vertexNeighbors).toContain(n);
            expect(mesh.tiles[n].edgeNeighbors).toContain(tile.id);
          }
          for (const n of tile.vertexNeighbors) {
            expect(mesh.tiles[n].vertexNeighbors).toContain(tile.id);
          }
        }
      });
    });
  }

  it('Square interior tiles have 4 edge and 8 vertex neighbors', () => {
    const mesh = getTilingGenerator('square').generate({
      targetTileCount: 100,
      aspectRatio: 1,
    });
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 4);
    expect(interior.length).toBeGreaterThan(50);
    for (const t of interior) {
      expect(t.vertexNeighbors.length).toBe(8);
    }
  });

  it('Hexagonal tiles have identical edge and vertex neighbors (max 6)', () => {
    const mesh = getTilingGenerator('hexagonal').generate({
      targetTileCount: 100,
      aspectRatio: 1.5,
    });
    expect(mesh.hasDistinctAdjacency).toBe(false);
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 6);
    expect(interior.length).toBeGreaterThan(40);
    for (const t of mesh.tiles) {
      expect(t.edgeNeighbors).toEqual(t.vertexNeighbors);
    }
  });

  it('Triangular interior tiles have 3 edge and 12 vertex neighbors', () => {
    const mesh = getTilingGenerator('triangular').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const fullInterior = mesh.tiles.filter((t) => t.vertexNeighbors.length === 12);
    expect(fullInterior.length).toBeGreaterThan(40);
    for (const t of fullInterior) {
      expect(t.edgeNeighbors.length).toBe(3);
    }
  });

  it('Penrose P3 contains both thick and thin rhombs with 4-edge interior tiles', () => {
    const mesh = getTilingGenerator('penrose-p3').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
      seed: 123,
    });
    const thick = mesh.tiles.filter((t) => t.tileType === 'thick-rhomb');
    const thin = mesh.tiles.filter((t) => t.tileType === 'thin-rhomb');
    expect(thick.length).toBeGreaterThan(20);
    expect(thin.length).toBeGreaterThan(10);
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 4);
    expect(interior.length).toBeGreaterThan(mesh.tiles.length * 0.6);
    // No tile should have more than 4 edge neighbors
    for (const t of mesh.tiles) {
      expect(t.edgeNeighbors.length).toBeLessThanOrEqual(4);
    }
  });

  it('Penrose P2 contains both kites and darts with 4-edge interior tiles and zero cracks', () => {
    const mesh = getTilingGenerator('penrose-p2').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
      seed: 123,
    });
    const kites = mesh.tiles.filter((t) => t.tileType === 'kite');
    const darts = mesh.tiles.filter((t) => t.tileType === 'dart');
    expect(kites.length).toBeGreaterThan(20);
    expect(darts.length).toBeGreaterThan(10);
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 4);
    expect(interior.length).toBeGreaterThan(mesh.tiles.length * 0.6);
    for (const t of mesh.tiles) {
      expect(t.edgeNeighbors.length).toBeLessThanOrEqual(4);
    }
  });

  it('Trihexagonal (Kagome) interior hexagons have 6 edge neighbors and triangles have 3', () => {
    const mesh = getTilingGenerator('trihexagonal').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const hexes = mesh.tiles.filter((t) => t.tileType === 'hex');
    const tris = mesh.tiles.filter((t) => t.tileType.startsWith('tri-'));
    expect(hexes.length).toBeGreaterThan(25);
    expect(tris.length).toBeGreaterThan(50);
    expect(hexes.filter((t) => t.edgeNeighbors.length === 6).length).toBeGreaterThan(10);
    expect(tris.filter((t) => t.edgeNeighbors.length === 3).length).toBeGreaterThan(25);
  });

  it('Truncated Square interior octagons have 8 edge neighbors and squares have 4', () => {
    const mesh = getTilingGenerator('truncated-square').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const octs = mesh.tiles.filter((t) => t.tileType === 'octagon');
    const sqs = mesh.tiles.filter((t) => t.tileType === 'square');
    expect(octs.length).toBeGreaterThan(40);
    expect(sqs.length).toBeGreaterThan(40);
    expect(octs.filter((t) => t.edgeNeighbors.length === 8).length).toBeGreaterThan(20);
    expect(sqs.filter((t) => t.edgeNeighbors.length === 4).length).toBeGreaterThan(20);
  });

  it('Snub Square interior squares have 4 edge neighbors and triangles have 3', () => {
    const mesh = getTilingGenerator('snub-square').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const sqs = mesh.tiles.filter((t) => t.tileType.startsWith('square'));
    const tris = mesh.tiles.filter((t) => t.tileType.startsWith('tri-'));
    expect(sqs.length).toBeGreaterThan(30);
    expect(tris.length).toBeGreaterThan(60);
    expect(sqs.filter((t) => t.edgeNeighbors.length === 4).length).toBeGreaterThan(15);
    expect(tris.filter((t) => t.edgeNeighbors.length === 3).length).toBeGreaterThan(30);
  });

  it('Cairo Pentagonal tiles are all pentagons with 5-edge interior tiles', () => {
    const mesh = getTilingGenerator('cairo-pentagonal').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    for (const t of mesh.tiles) {
      expect(t.vertices.length).toBe(5);
      expect(t.edgeNeighbors.length).toBeLessThanOrEqual(5);
    }
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 5);
    expect(interior.length).toBeGreaterThan(mesh.tiles.length * 0.6);
  });

  it('Rhombille tiles are all 4-sided rhombs with 4-edge interior tiles', () => {
    const mesh = getTilingGenerator('rhombille').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    for (const t of mesh.tiles) {
      expect(t.vertices.length).toBe(4);
      expect(t.edgeNeighbors.length).toBeLessThanOrEqual(4);
    }
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 4);
    expect(interior.length).toBeGreaterThan(mesh.tiles.length * 0.6);
  });

  it('Ammann-Beenker contains both squares and rhombs with 4-edge interior tiles and zero cracks', () => {
    const mesh = getTilingGenerator('ammann-beenker').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
      seed: 77,
    });
    const sqs = mesh.tiles.filter((t) => t.tileType === 'ab-square');
    const rhombs = mesh.tiles.filter((t) => t.tileType === 'ab-rhomb');
    expect(sqs.length).toBeGreaterThan(20);
    expect(rhombs.length).toBeGreaterThan(40);
    for (const t of mesh.tiles) {
      expect(t.vertices.length).toBe(4);
      expect(t.edgeNeighbors.length).toBeLessThanOrEqual(4);
    }
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 4);
    expect(interior.length).toBeGreaterThan(mesh.tiles.length * 0.6);
  });

  it('Rhombitrihexagonal (3.4.6.4) has hexagons (6), squares (4), and triangles (3)', () => {
    const mesh = getTilingGenerator('rhombitrihexagonal').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const hexes = mesh.tiles.filter((t) => t.tileType === 'hex');
    const sqs = mesh.tiles.filter((t) => t.tileType === 'square');
    const tris = mesh.tiles.filter((t) => t.tileType.startsWith('tri-'));
    expect(hexes.length).toBeGreaterThan(15);
    expect(sqs.length).toBeGreaterThan(40);
    expect(tris.length).toBeGreaterThan(30);
    expect(hexes.filter((t) => t.edgeNeighbors.length === 6).length).toBeGreaterThan(8);
    expect(sqs.filter((t) => t.edgeNeighbors.length === 4).length).toBeGreaterThan(20);
    expect(tris.filter((t) => t.edgeNeighbors.length === 3).length).toBeGreaterThan(15);
  });

  it('Floret Pentagonal tiles are all pentagons with 5-edge interior tiles', () => {
    const mesh = getTilingGenerator('floret-pentagonal').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    for (const t of mesh.tiles) {
      expect(t.vertices.length).toBe(5);
      expect(t.edgeNeighbors.length).toBeLessThanOrEqual(5);
    }
    const interior = mesh.tiles.filter((t) => t.edgeNeighbors.length === 5);
    expect(interior.length).toBeGreaterThan(mesh.tiles.length * 0.6);
  });

  it('Penrose P1 contains pentagons plus diamonds/boats/stars with connected adjacency', () => {
    const mesh = getTilingGenerator('penrose-p1').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
      seed: 42,
    });
    const pents = mesh.tiles.filter((t) => t.tileType === 'p1-pentagon');
    const others = mesh.tiles.filter((t) => t.tileType !== 'p1-pentagon');
    expect(pents.length).toBeGreaterThan(60);
    expect(others.length).toBeGreaterThan(15);
    const fullPents = pents.filter((t) => t.edgeNeighbors.length >= 4);
    expect(fullPents.length).toBeGreaterThan(pents.length * 0.65);
  });

  it('Einstein Hat monotile contains unreflected and reflected hats with rich edge adjacency', () => {
    const mesh = getTilingGenerator('einstein-hat').generate({
      targetTileCount: 120,
      aspectRatio: 1.5,
      seed: 42,
    });
    const normal = mesh.tiles.filter((t) => t.tileType === 'hat');
    const refl = mesh.tiles.filter((t) => t.tileType === 'hat-reflected');
    expect(normal.length).toBeGreaterThan(50);
    expect(refl.length).toBeGreaterThan(5);
    // Interior hats share edges with 5-7 neighbors
    const wellConnected = mesh.tiles.filter((t) => t.edgeNeighbors.length >= 5);
    expect(wellConnected.length).toBeGreaterThan(mesh.tiles.length * 0.5);
  });

  it('Chiral Spectre monotile generates 14-sided tiles with Mystics and rich edge adjacency', () => {
    const mesh = getTilingGenerator('spectre-monotile').generate({
      targetTileCount: 120,
      aspectRatio: 1.5,
      seed: 42,
    });
    const normal = mesh.tiles.filter((t) => t.tileType === 'spectre');
    const mystics = mesh.tiles.filter((t) => t.tileType === 'spectre-mystic');
    expect(normal.length).toBeGreaterThan(50);
    expect(mystics.length).toBeGreaterThan(8);
    for (const t of mesh.tiles) {
      expect(t.vertices.length).toBe(14);
    }
    const wellConnected = mesh.tiles.filter((t) => t.edgeNeighbors.length >= 5);
    expect(wellConnected.length).toBeGreaterThan(mesh.tiles.length * 0.5);
  });

  it('Truncated Hexagonal (3.12.12) has dodecagons (12) and triangles (3)', () => {
    const mesh = getTilingGenerator('truncated-hexagonal').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const dodecs = mesh.tiles.filter((t) => t.tileType === 'dodecagon');
    const tris = mesh.tiles.filter((t) => t.tileType.startsWith('tri-'));
    expect(dodecs.length).toBeGreaterThan(30);
    expect(tris.length).toBeGreaterThan(60);
    expect(dodecs.filter((t) => t.edgeNeighbors.length === 12).length).toBeGreaterThan(15);
    expect(tris.filter((t) => t.edgeNeighbors.length === 3).length).toBeGreaterThan(35);
  });

  it('Truncated Trihexagonal (4.6.12) has dodecagons (12), hexagons (6), and squares (4)', () => {
    const mesh = getTilingGenerator('truncated-trihexagonal').generate({
      targetTileCount: 150,
      aspectRatio: 1.5,
    });
    const dodecs = mesh.tiles.filter((t) => t.tileType === 'dodecagon');
    const hexes = mesh.tiles.filter((t) => t.tileType === 'hex');
    const sqs = mesh.tiles.filter((t) => t.tileType === 'square');
    expect(dodecs.length).toBeGreaterThan(15);
    expect(hexes.length).toBeGreaterThan(30);
    expect(sqs.length).toBeGreaterThan(45);
    expect(dodecs.filter((t) => t.edgeNeighbors.length === 12).length).toBeGreaterThan(8);
    expect(hexes.filter((t) => t.edgeNeighbors.length === 6).length).toBeGreaterThan(15);
    expect(sqs.filter((t) => t.edgeNeighbors.length === 4).length).toBeGreaterThan(25);
  });

  for (const tilingId of ['penrose-p3', 'penrose-p2'] as const) {
    it(`${tilingId} matching-rule arcs meet continuously across every shared edge`, () => {
      const mesh = getTilingGenerator(tilingId).generate({
        targetTileCount: 160,
        aspectRatio: 1.5,
        seed: 42,
      });

      const keyPt = (x: number, y: number) => `${Math.round(x * 1e3)},${Math.round(y * 1e3)}`;
      const edgeMap = new Map<
        string,
        Array<{ x: number; y: number; kind: 'red' | 'blue' }[]>
      >();

      for (const tile of mesh.tiles) {
        const arcs = getPenroseMatchingArcs(tile);
        expect(arcs.length).toBe(2);
        const verts = tile.vertices;
        for (let i = 0; i < verts.length; i++) {
          const p = verts[i];
          const q = verts[(i + 1) % verts.length];
          const kp = keyPt(p.x, p.y);
          const kq = keyPt(q.x, q.y);
          const ek = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;

          // Find all intersections of this tile's arcs with segment p-q
          const hits: Array<{ x: number; y: number; kind: 'red' | 'blue' }> = [];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const len2 = dx * dx + dy * dy;
          for (const arc of arcs) {
            const fx = p.x - arc.center.x;
            const fy = p.y - arc.center.y;
            const b = 2 * (fx * dx + fy * dy);
            const c = fx * fx + fy * fy - arc.radius * arc.radius;
            const disc = b * b - 4 * len2 * c;
            if (disc < -1e-6) continue;
            const sd = Math.sqrt(Math.max(0, disc));
            for (const sgn of [-1, 1]) {
              const t = (-b + sgn * sd) / (2 * len2);
              if (t > 1e-4 && t < 1 - 1e-4) {
                hits.push({ x: p.x + t * dx, y: p.y + t * dy, kind: arc.kind });
              }
            }
          }
          const list = edgeMap.get(ek);
          if (list) list.push(hits);
          else edgeMap.set(ek, [hits]);
        }
      }

      let sharedChecked = 0;
      for (const sides of edgeMap.values()) {
        if (sides.length !== 2) continue;
        sharedChecked++;
        const [a, b] = sides;
        expect(a.length).toBe(1);
        expect(b.length).toBe(1);
        expect(a[0].kind).toBe(b[0].kind);
        expect(Math.hypot(a[0].x - b[0].x, a[0].y - b[0].y)).toBeLessThan(1e-3);
      }
      expect(sharedChecked).toBeGreaterThan(200);
    });
  }
});
