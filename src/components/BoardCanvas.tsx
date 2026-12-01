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
  readonly showPenroseArcs: boolean;
  readonly touchFlagMode: boolean;
  readonly resetViewNonce: number;
  readonly onReveal: (tileId: number) => void;
  readonly onFlag: (tileId: number) => void;
  readonly onChord: (tileId: number) => void;
  readonly onHoverChange?: (tileId: number | null) => void;
  readonly onBoardPressChange?: (pressed: boolean) => void;
}

const EMPTY_SET: ReadonlySet<number> = new Set();
const LONG_PRESS_MS = 400;

export function BoardCanvas({
  state,
  theme,
  highlightNeighbors,
  showPenroseArcs,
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

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    longPressed: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    button: number;
    isChordPress: boolean;
  } | null>(null);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const updateHovered = useCallback((next: number | null) => {
    setHoveredTileId((prev) => (prev === next ? prev : next));
  }, []);

  useEffect(() => {
    onHoverChange?.(hoveredTileId);
  }, [hoveredTileId, onHoverChange]);

  useEffect(() => clearLongPress, [clearLongPress]);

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
      showPenroseArcs,
      chordPreviewIds,
      theme,
    });
    ctx.restore();
  }, [size, camera, state, hoveredTileId, highlightNeighbors, showPenroseArcs, chordPreviewIds, theme]);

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
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointersRef.current.set(e.pointerId, { x, y });

      // Two-finger pinch-zoom & pan initiation
      if (activePointersRef.current.size === 2) {
        clearLongPress();
        dragRef.current = null;
        setChordPreviewIds(EMPTY_SET);
        onBoardPressChange?.(false);
        const pts = Array.from(activePointersRef.current.values());
        pinchRef.current = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          midX: (pts[0].x + pts[1].x) * 0.5,
          midY: (pts[0].y + pts[1].y) * 0.5,
        };
        return;
      }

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
        longPressed: false,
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

      // Long-press (~400ms) on touch devices toggles flag on unrevealed tiles
      if (e.pointerType === 'touch' && hit !== null && state.revealed[hit] === 0) {
        clearLongPress();
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          const d = dragRef.current;
          if (d && d.active && !d.moved && activePointersRef.current.size === 1) {
            d.longPressed = true;
            onFlag(hit);
            navigator.vibrate?.(15);
          }
        }, LONG_PRESS_MS);
      }
    },
    [getLocalCoords, camera, state, computeChordPreview, onBoardPressChange, clearLongPress, onFlag],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x, y });
      }

      // Handle active two-finger pinch-zoom & pan
      if (activePointersRef.current.size === 2 && pinchRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const nextDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const nextMidX = (pts[0].x + pts[1].x) * 0.5;
        const nextMidY = (pts[0].y + pts[1].y) * 0.5;
        const prev = pinchRef.current;
        const factor = prev.dist > 10 ? nextDist / prev.dist : 1;
        const panDx = nextMidX - prev.midX;
        const panDy = nextMidY - prev.midY;
        const baseScale = fitCameraToMesh(state.mesh.bbox, size.width, size.height, 24).scale;

        setCamera((cam) => {
          const panned: Camera = {
            ...cam,
            offsetX: cam.offsetX + panDx,
            offsetY: cam.offsetY + panDy,
          };
          return zoomCameraAt(panned, nextMidX, nextMidY, factor, baseScale * 0.5, baseScale * 8);
        });

        pinchRef.current = { dist: nextDist, midX: nextMidX, midY: nextMidY };
        return;
      }

      const drag = dragRef.current;
      if (drag && drag.active && drag.button !== 2 && !drag.isChordPress) {
        const dx = x - drag.startX;
        const dy = y - drag.startY;
        if (drag.moved || Math.hypot(dx, dy) > 7) {
          drag.moved = true;
          clearLongPress();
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
    [
      getLocalCoords,
      camera,
      state.mesh,
      size.width,
      size.height,
      updateHovered,
      computeChordPreview,
      clearLongPress,
    ],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
      }

      clearLongPress();
      const drag = dragRef.current;
      dragRef.current = null;
      onBoardPressChange?.(false);
      setChordPreviewIds(EMPTY_SET);

      if (!drag) return;
      if (drag.moved || drag.longPressed) return;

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
      clearLongPress,
    ],
  );

  const handlePointerLeave = useCallback(() => {
    clearLongPress();
    updateHovered(null);
    setChordPreviewIds(EMPTY_SET);
    onBoardPressChange?.(false);
  }, [clearLongPress, updateHovered, onBoardPressChange]);

  return (
    <div ref={containerRef} className="board-canvas-container">
      <canvas
        ref={canvasRef}
        className="board-canvas"
        style={{ width: size.width, height: size.height }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
}
