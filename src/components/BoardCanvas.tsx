import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameState } from '../game/types';
import { renderBoard } from '../renderer/boardRenderer';
import {
  fitCameraToMesh,
  hitTestMesh,
  screenToWorld,
  zoomCameraAt,
  type Camera,
} from '../renderer/camera';

interface BoardCanvasProps {
  readonly state: GameState;
  readonly highlightNeighbors: boolean;
  readonly touchFlagMode: boolean;
  readonly resetViewNonce: number;
  readonly onReveal: (tileId: number) => void;
  readonly onFlag: (tileId: number) => void;
  readonly onChord: (tileId: number) => void;
}

export function BoardCanvas({
  state,
  highlightNeighbors,
  touchFlagMode,
  resetViewNonce,
  onReveal,
  onFlag,
  onChord,
}: BoardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 520 });
  const [camera, setCamera] = useState<Camera>(() =>
    fitCameraToMesh(state.mesh.bbox, 800, 520),
  );
  const [hoveredTileId, setHoveredTileId] = useState<number | null>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    button: number;
  } | null>(null);

  // Track container dimensions
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-fit camera when mesh or viewport size or resetViewNonce changes
  useEffect(() => {
    setCamera(fitCameraToMesh(state.mesh.bbox, size.width, size.height, 24));
    setHoveredTileId(null);
  }, [state.mesh, size.width, size.height, resetViewNonce]);

  // Draw on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    renderBoard(ctx, size.width, size.height, camera, state, {
      hoveredTileId,
      highlightNeighbors,
    });
    ctx.restore();
  }, [size, camera, state, hoveredTileId, highlightNeighbors]);

  const getLocalCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  // Attach native non-passive wheel listener so preventDefault() stops page scroll cleanly
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const baseScale = fitCameraToMesh(state.mesh.bbox, size.width, size.height, 24).scale;
      setCamera((prev) => zoomCameraAt(prev, x, y, factor, baseScale * 0.5, baseScale * 8));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [getLocalCoords, state.mesh.bbox, size.width, size.height]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      dragRef.current = {
        active: true,
        moved: false,
        startX: x,
        startY: y,
        origOffsetX: camera.offsetX,
        origOffsetY: camera.offsetY,
        button: e.button,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [getLocalCoords, camera.offsetX, camera.offsetY],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const drag = dragRef.current;
      if (drag && drag.active && drag.button !== 2) {
        const dx = x - drag.startX;
        const dy = y - drag.startY;
        if (drag.moved || Math.hypot(dx, dy) > 6) {
          drag.moved = true;
          setCamera((prev) => ({
            ...prev,
            offsetX: drag.origOffsetX + dx,
            offsetY: drag.origOffsetY + dy,
          }));
          setHoveredTileId(null);
          return;
        }
      }

      const worldPt = screenToWorld(camera, x, y);
      const hit = hitTestMesh(state.mesh, worldPt);
      setHoveredTileId((prev) => (prev === hit ? prev : hit));
    },
    [getLocalCoords, camera, state.mesh],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag) return;
      if (drag.moved) return;

      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const worldPt = screenToWorld(camera, x, y);
      const tileId = hitTestMesh(state.mesh, worldPt);
      if (tileId === null) return;

      if (drag.button === 1) {
        onChord(tileId);
      } else if (drag.button === 2) {
        onFlag(tileId);
      } else if (drag.button === 0) {
        if (state.revealed[tileId] === 1) {
          onChord(tileId);
        } else if (touchFlagMode) {
          onFlag(tileId);
        } else {
          onReveal(tileId);
        }
      }
    },
    [getLocalCoords, camera, state.mesh, state.revealed, touchFlagMode, onChord, onFlag, onReveal],
  );

  const handlePointerLeave = useCallback(() => {
    setHoveredTileId(null);
  }, []);

  return (
    <div ref={containerRef} className="board-canvas-container">
      <canvas
        ref={canvasRef}
        className="board-canvas"
        style={{ width: size.width, height: size.height }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
}
