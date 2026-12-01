export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface BoundingBox {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
}

export type AdjacencyMode = 'vertex' | 'edge';

export interface RawTile {
  readonly vertices: readonly Point[];
  readonly tileType: string;
}

export interface Tile {
  readonly id: number;
  readonly vertices: readonly Point[];
  readonly centroid: Point;
  readonly labelRadius: number;
  readonly bbox: BoundingBox;
  readonly tileType: string;
  readonly vertexNeighbors: readonly number[];
  readonly edgeNeighbors: readonly number[];
}

export interface TilingMesh {
  readonly tilingId: string;
  readonly tiles: readonly Tile[];
  readonly bbox: BoundingBox;
  readonly averageEdgeLength: number;
  readonly hasDistinctAdjacency: boolean;
}

export interface TilingGenerateOptions {
  readonly targetTileCount: number;
  readonly aspectRatio: number;
  readonly seed?: number;
}

export type TilingCategory =
  | 'aperiodic'
  | 'regular'
  | 'archimedean'
  | 'laves'
  | 'organic';

export interface TilingGenerator {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly category: TilingCategory;
  readonly description: string;
  readonly defaultAdjacency: AdjacencyMode;
  readonly hasDistinctAdjacency: boolean;
  generate(options: TilingGenerateOptions): TilingMesh;
}
