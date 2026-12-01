import { pointInPolygon } from '../tilings/meshBuilder';
import type { BoundingBox, Point, TilingMesh } from '../tilings/types';

export interface Camera {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly scale: number;
}

export function fitCameraToMesh(
  bbox: BoundingBox,
  viewportWidth: number,
  viewportHeight: number,
  paddingPx = 24,
): Camera {
  if (bbox.width <= 0 || bbox.height <= 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { offsetX: viewportWidth / 2, offsetY: viewportHeight / 2, scale: 30 };
  }
  const availW = Math.max(10, viewportWidth - paddingPx * 2);
  const availH = Math.max(10, viewportHeight - paddingPx * 2);
  const scale = Math.min(availW / bbox.width, availH / bbox.height);
  const cx = bbox.minX + bbox.width / 2;
  const cy = bbox.minY + bbox.height / 2;
  return {
    scale,
    offsetX: viewportWidth / 2 - cx * scale,
    offsetY: viewportHeight / 2 - cy * scale,
  };
}

export function screenToWorld(camera: Camera, sx: number, sy: number): Point {
  return {
    x: (sx - camera.offsetX) / camera.scale,
    y: (sy - camera.offsetY) / camera.scale,
  };
}

export function zoomCameraAt(
  camera: Camera,
  sx: number,
  sy: number,
  zoomFactor: number,
  minScale: number,
  maxScale: number,
): Camera {
  const nextScale = Math.max(minScale, Math.min(maxScale, camera.scale * zoomFactor));
  const worldBefore = screenToWorld(camera, sx, sy);
  return {
    scale: nextScale,
    offsetX: sx - worldBefore.x * nextScale,
    offsetY: sy - worldBefore.y * nextScale,
  };
}

export function hitTestMesh(mesh: TilingMesh, worldPt: Point): number | null {
  for (const tile of mesh.tiles) {
    const b = tile.bbox;
    if (
      worldPt.x < b.minX ||
      worldPt.x > b.maxX ||
      worldPt.y < b.minY ||
      worldPt.y > b.maxY
    ) {
      continue;
    }
    if (pointInPolygon(worldPt, tile.vertices)) {
      return tile.id;
    }
  }
  return null;
}
