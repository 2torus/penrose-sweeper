import { useCallback, useEffect, useRef, useState } from 'react';
import { getNeighbors } from '../game/engine';
import type { GameState } from '../game/types';
import { renderBoard } from '../renderer/boardRenderer';
import {
  fitCameraToMesh,
  hitTestMesh,
  screenToWorld,
  zoomCameraAt,
  type Camera,
} from '../renderer/camera';
import type { ThemeId } from '../renderer/themes';

interface BoardCanvasProps {
  readonly state: GameState;
  readonly theme: ThemeId;
  readonly highlightNeighbors: boolean;
  readonly touchFlagMode: boolean;
  readonly resetViewNonce: number;
  readonly onReveal: (tileId: number) => void;
  readonly onFlag: (tileId: number) => void;
  readonly onChord: (tileId: number) => void;
  readonly onHoverChange?: (tileId: number | null) => void;
  readonly onBoardPressChange?: (pressed: boolean) => void;
}

const EMPTY_SET: ReadonlySet<number> = new Set();

export function BoardCanvas({
  state,
  theme,
  highlightNeighbors,
  touchFlagMode,
  resetViewNonce,
  onReveal,
  onFlag,
  onChord,
  onHoverChange,
  onBoardPressChange,
}: BoardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 520 });
  const [camera, setCamera] = useState<Camera>(() =>
    fitCameraToMesh(state.mesh.bbox, 800, 520),
  );
  const [hoveredTileId, setHoveredTileId] = useState<number | null>(null);
  const [chordPreviewIds, setChordPreviewIds] = useState<ReadonlySet<number>>(EMPTY_SET);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    button: number;
    isChordPress: boolean;
  } | null>(null);

  const updateHovered = useCallback(
    (next: number | null) => {
      setHoveredTileId((prev) => {
        if (prev === next) return prev;
        onHoverChange?.(next);
        return next;
      });
    },
    [onHoverChange],
  );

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
    updateHovered(null);
    setChordPreviewIds(EMPTY_SET);
  }, [state.mesh, size.width, size.height, resetViewNonce, updateHovered]);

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
      chordPreviewIds,
      theme,
    });
    ctx.restore();
  }, [size, camera, state, hoveredTileId, highlightNeighbors, chordPreviewIds, theme]);

  const getLocalCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const computeChordPreview = useCallback(
    (tileId: number | null): ReadonlySet<number> => {
      if (tileId === null || state.status !== 'playing') return EMPTY_SET;
      if (state.revealed[tileId] !== 1 || state.adjacentMines[tileId] === 0) return EMPTY_SET;
      const targets = new Set<number>();
      for (const nb of getNeighbors(state.mesh, tileId, state.adjacencyMode)) {
        if (state.revealed[nb] === 0 && state.marks[nb] !== 'flag') {
          targets.add(nb);
        }
      }
      return targets;
    },
    [state],
  );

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
      const worldPt = screenToWorld(camera, x, y);
      const hit = hitTestMesh(state.mesh, worldPt);

      const bothButtons = (e.buttons & 3) === 3;
      const isChordPress =
        e.button === 1 ||
        bothButtons ||
        (e.button === 0 && hit !== null && state.revealed[hit] === 1 && state.adjacentMines[hit] > 0);

      dragRef.current = {
        active: true,
        moved: false,
        startX: x,
        startY: y,
        origOffsetX: camera.offsetX,
        origOffsetY: camera.offsetY,
        button: bothButtons ? 1 : e.button,
        isChordPress,
      };

      if (e.button === 0 || isChordPress) {
        onBoardPressChange?.(true);
      }
      if (isChordPress) {
        setChordPreviewIds(computeChordPreview(hit));
      }

      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [getLocalCoords, camera, state, computeChordPreview, onBoardPressChange],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const drag = dragRef.current;
      if (drag && drag.active && drag.button !== 2 && !drag.isChordPress) {
        const dx = x - drag.startX;
        const dy = y - drag.startY;
        if (drag.moved || Math.hypot(dx, dy) > 6) {
          drag.moved = true;
          setCamera((prev) => ({
            ...prev,
            offsetX: drag.origOffsetX + dx,
            offsetY: drag.origOffsetY + dy,
          }));
          updateHovered(null);
          setChordPreviewIds(EMPTY_SET);
          return;
        }
      }

      const worldPt = screenToWorld(camera, x, y);
      const hit = hitTestMesh(state.mesh, worldPt);
      updateHovered(hit);

      if (drag && drag.active && drag.isChordPress) {
        setChordPreviewIds(computeChordPreview(hit));
      }
    },
    [getLocalCoords, camera, state.mesh, updateHovered, computeChordPreview],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      dragRef.current = null;
      onBoardPressChange?.(false);
      setChordPreviewIds(EMPTY_SET);

      if (!drag) return;
      if (drag.moved) return;

      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const worldPt = screenToWorld(camera, x, y);
      const tileId = hitTestMesh(state.mesh, worldPt);
      if (tileId === null) return;

      if (drag.button === 1 || drag.isChordPress) {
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
    [
      getLocalCoords,
      camera,
      state.mesh,
      state.revealed,
      touchFlagMode,
      onChord,
      onFlag,
      onReveal,
      onBoardPressChange,
    ],
  );

  const handlePointerLeave = useCallback(() => {
    updateHovered(null);
    setChordPreviewIds(EMPTY_SET);
    onBoardPressChange?.(false);
  }, [updateHovered, onBoardPressChange]);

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
