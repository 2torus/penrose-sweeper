import { useEffect, useMemo, useRef, useState } from 'react';
import { getThemePalette, type ThemeId } from '../renderer/themes';
import { TILING_REGISTRY, getTilingGenerator } from '../tilings/registry';
import type { TilingGenerator, TilingMesh } from '../tilings/types';

interface TilingPickerProps {
  readonly value: string;
  readonly theme: ThemeId;
  readonly onChange: (tilingId: string) => void;
}

const previewMeshCache = new Map<string, TilingMesh>();

function getPreviewMesh(tilingId: string): TilingMesh {
  const cached = previewMeshCache.get(tilingId);
  if (cached) return cached;
  const gen = getTilingGenerator(tilingId);
  const mesh = gen.generate({
    targetTileCount: 28,
    aspectRatio: 1,
    seed: 42,
  });
  previewMeshCache.set(tilingId, mesh);
  return mesh;
}

function TilingPreviewSvg({
  tilingId,
  theme,
  size,
}: {
  readonly tilingId: string;
  readonly theme: ThemeId;
  readonly size: number;
}) {
  const mesh = useMemo(() => getPreviewMesh(tilingId), [tilingId]);
  const palette = getThemePalette(theme);
  const pad = Math.max(mesh.bbox.width, mesh.bbox.height) * 0.08;
  const vbMinX = mesh.bbox.minX - pad;
  const vbMinY = mesh.bbox.minY - pad;
  const vbW = Math.max(0.1, mesh.bbox.width + pad * 2);
  const vbH = Math.max(0.1, mesh.bbox.height + pad * 2);
  const strokeW = Math.max(vbW, vbH) / Math.max(24, size * 0.65);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${vbMinX} ${vbMinY} ${vbW} ${vbH}`}
      className="tiling-preview-svg"
      aria-hidden="true"
    >
      <rect x={vbMinX} y={vbMinY} width={vbW} height={vbH} fill={palette.background} />
      {mesh.tiles.map((tile) => {
        const pts = tile.vertices.map((v) => `${v.x.toFixed(3)},${v.y.toFixed(3)}`).join(' ');
        const fill = palette.stipplePattern
          ? tile.tileType === 'thin-rhomb' || tile.tileType === 'dart' || tile.tileType === 'ab-rhomb'
            ? '#e2e2e2'
            : '#c8c8c8'
          : palette.unrevealedFill(tile.tileType, false, false);
        return (
          <polygon
            key={tile.id}
            points={pts}
            fill={fill}
            stroke={palette.borderUnrevealed}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

interface TilingGroup {
  readonly label: string;
  readonly items: readonly TilingGenerator[];
}

export function TilingPicker({ value, theme, onChange }: TilingPickerProps) {
  const [open, setOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string>(value);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const current = getTilingGenerator(value);
  const previewGen = getTilingGenerator(hoveredId);

  const groups: readonly TilingGroup[] = useMemo(
    () => [
      {
        label: 'Penrose & Aperiodic',
        items: TILING_REGISTRY.filter(
          (g) => g.category === 'penrose' || g.id === 'ammann-beenker',
        ),
      },
      {
        label: 'Regular Tilings (Xbomb)',
        items: TILING_REGISTRY.filter((g) => g.category === 'regular'),
      },
      {
        label: 'Semi-Regular & Dual',
        items: TILING_REGISTRY.filter(
          (g) => g.category === 'other' && g.id !== 'ammann-beenker',
        ),
      },
    ],
    [],
  );

  useEffect(() => {
    setHoveredId(value);
  }, [value, open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="tiling-picker">
      <button
        type="button"
        className="tiling-picker-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Tiling"
      >
        <TilingPreviewSvg tilingId={value} theme={theme} size={20} />
        <span className="tiling-picker-label">{current.name}</span>
        <span className="tiling-picker-caret" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className="tiling-picker-popover" role="listbox" aria-label="Select tiling">
          <div className="tiling-picker-list">
            {groups.map((group) => (
              <div key={group.label} className="tiling-picker-group">
                <div className="tiling-picker-group-label">{group.label}</div>
                {group.items.map((gen) => {
                  const isSelected = gen.id === value;
                  const isHovered = gen.id === hoveredId;
                  return (
                    <button
                      key={gen.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`tiling-picker-item ${isSelected ? 'selected' : ''} ${
                        isHovered ? 'hovered' : ''
                      }`}
                      onMouseEnter={() => setHoveredId(gen.id)}
                      onFocus={() => setHoveredId(gen.id)}
                      onClick={() => {
                        onChange(gen.id);
                        setOpen(false);
                      }}
                    >
                      <TilingPreviewSvg tilingId={gen.id} theme={theme} size={22} />
                      <span>{gen.name}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="tiling-picker-preview-pane">
            <div className="tiling-picker-preview-frame">
              <TilingPreviewSvg tilingId={previewGen.id} theme={theme} size={172} />
            </div>
            <div className="tiling-picker-preview-title">{previewGen.name}</div>
            <p className="tiling-picker-preview-desc">{previewGen.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
