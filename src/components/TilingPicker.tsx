import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeId } from '../renderer/themes';
import { TILING_REGISTRY, getTilingGenerator } from '../tilings/registry';
import type { Tile, TilingCategory, TilingMesh } from '../tilings/types';

interface TilingPickerProps {
  readonly value: string;
  readonly theme: ThemeId;
  readonly onChange: (tilingId: string) => void;
}

type GalleryTab = 'all' | TilingCategory;

const GALLERY_TABS: readonly { id: GalleryTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'aperiodic', label: 'Aperiodic' },
  { id: 'regular', label: 'Regular' },
  { id: 'archimedean', label: 'Archimedean' },
  { id: 'laves', label: 'Laves Duals' },
  { id: 'organic', label: 'Organic & Arch.' },
];

const CATEGORY_LABELS: Record<TilingCategory, string> = {
  aperiodic: 'Aperiodic',
  regular: 'Regular',
  archimedean: 'Archimedean',
  laves: 'Laves Dual',
  organic: 'Organic / Arch.',
};

const GALLERY_COLORS: Record<string, string> = {
  // Penrose & Aperiodic
  'thick-rhomb': '#4f7df3',
  'thin-rhomb': '#f59e0b',
  kite: '#3b82f6',
  dart: '#f43f5e',
  'p1-pentagon': '#6366f1',
  'p1-diamond': '#f59e0b',
  'p1-boat': '#10b981',
  'p1-star': '#ec4899',
  hat: '#14b8a6',
  'hat-reflected': '#d946ef',
  spectre: '#0ea5e9',
  'spectre-mystic': '#8b5cf6',
  'ab-square': '#10b981',
  'ab-rhomb': '#f59e0b',
  'pinwheel-0': '#6366f1',
  'pinwheel-1': '#06b6d4',
  'pinwheel-2': '#f59e0b',
  'pinwheel-3': '#ec4899',
  'chair-0': '#3b82f6',
  'chair-1': '#10b981',
  'chair-2': '#f59e0b',
  'chair-3': '#f43f5e',
  // Regular & Archimedean
  dodecagon: '#8b5cf6',
  octagon: '#6366f1',
  hex: '#14b8a6',
  square: '#f59e0b',
  'square-rot': '#fb923c',
  'tri-up': '#38bdf8',
  'tri-down': '#fb7185',
  // Laves Duals
  'cairo-h': '#f97316',
  'cairo-v': '#3b82f6',
  'rhomb-0': '#0ea5e9',
  'rhomb-1': '#f59e0b',
  'rhomb-2': '#6366f1',
  'floret-a': '#ec4899',
  'floret-b': '#8b5cf6',
  'laves-0': '#14b8a6',
  'laves-1': '#f59e0b',
  'laves-2': '#6366f1',
  // Organic & Architectural
  'voronoi-0': '#38bdf8',
  'voronoi-1': '#34d399',
  'voronoi-2': '#fbbf24',
  'voronoi-3': '#f472b6',
  'islamic-star': '#f59e0b',
  'islamic-cross': '#0d9488',
  'herringbone-h': '#e07a2f',
  'herringbone-v': '#3b82f6',
};

function getVibrantTileColor(tilingId: string, tile: Tile): string {
  // Give single-shape regular tilings a lively checkerboard / 3-color gallery look
  if (tilingId === 'square') {
    const checker = (Math.floor(tile.centroid.x) + Math.floor(tile.centroid.y)) & 1;
    return checker === 0 ? '#60a5fa' : '#34d399';
  }
  if (tilingId === 'hexagonal') {
    const palette = ['#14b8a6', '#38bdf8', '#818cf8'];
    return palette[tile.id % 3];
  }
  return GALLERY_COLORS[tile.tileType] ?? '#60a5fa';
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
  const isDark = theme === 'dark';
  const pad = Math.max(mesh.bbox.width, mesh.bbox.height) * 0.08;
  const vbMinX = mesh.bbox.minX - pad;
  const vbMinY = mesh.bbox.minY - pad;
  const vbW = Math.max(0.1, mesh.bbox.width + pad * 2);
  const vbH = Math.max(0.1, mesh.bbox.height + pad * 2);
  const strokeW = Math.max(vbW, vbH) / Math.max(24, size * 0.7);
  const bg = isDark ? '#0f172a' : '#f8fafc';
  const stroke = isDark ? '#0f172a' : '#1e293b';

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${vbMinX} ${vbMinY} ${vbW} ${vbH}`}
      className="tiling-preview-svg"
      aria-hidden="true"
    >
      <rect x={vbMinX} y={vbMinY} width={vbW} height={vbH} fill={bg} />
      {mesh.tiles.map((tile) => {
        const pts = tile.vertices.map((v) => `${v.x.toFixed(3)},${v.y.toFixed(3)}`).join(' ');
        return (
          <polygon
            key={tile.id}
            points={pts}
            fill={getVibrantTileColor(tilingId, tile)}
            stroke={stroke}
            strokeOpacity={0.65}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

export function TilingPicker({ value, theme, onChange }: TilingPickerProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<GalleryTab>('all');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

  const current = getTilingGenerator(value);

  const tabCounts = useMemo(() => {
    const counts: Record<GalleryTab, number> = {
      all: TILING_REGISTRY.length,
      aperiodic: 0,
      regular: 0,
      archimedean: 0,
      laves: 0,
      organic: 0,
    };
    for (const g of TILING_REGISTRY) {
      counts[g.category]++;
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TILING_REGISTRY.filter((g) => {
      if (activeTab !== 'all' && g.category !== activeTab) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q)
      );
    });
  }, [activeTab, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    const id = window.setTimeout(() => searchRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(id);
    };
  }, [open]);

  const handleRandom = () => {
    const pool = filtered.length > 0 ? filtered : TILING_REGISTRY;
    const candidates = pool.length > 1 ? pool.filter((g) => g.id !== value) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (pick) {
      onChange(pick.id);
      setOpen(false);
    }
  };

  return (
    <div className="tiling-picker">
      <button
        type="button"
        className="tiling-picker-trigger"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Tiling"
      >
        <TilingPreviewSvg tilingId={value} theme={theme} size={20} />
        <span className="tiling-picker-label">{current.name}</span>
        <span className="tiling-picker-caret" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div
          className="modal-backdrop"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Tiling Gallery"
        >
          <div className="modal-card tiling-gallery-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Tiling Gallery ({TILING_REGISTRY.length})</h2>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setOpen(false)}
                aria-label="Close tiling gallery"
              >
                ✕
              </button>
            </div>

            <div className="gallery-toolbar">
              <div className="gallery-tabs" role="tablist" aria-label="Tiling categories">
                {GALLERY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`gallery-tab ${activeTab === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label} <span className="gallery-tab-count">{tabCounts[tab.id]}</span>
                  </button>
                ))}
              </div>

              <div className="gallery-search-row">
                <input
                  ref={searchRef}
                  type="search"
                  className="gallery-search"
                  placeholder="Filter tilings (e.g. pentagon, penrose, voronoi, 3.4.6.4)…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={handleRandom}
                  title="Pick a random tiling from the current filter"
                >
                  🎲 Random
                </button>
              </div>
            </div>

            <div className="gallery-grid-scroll">
              {filtered.length === 0 ? (
                <p className="empty-state">No tilings match &ldquo;{query}&rdquo;.</p>
              ) : (
                <div className="gallery-grid">
                  {filtered.map((gen) => {
                    const isSelected = gen.id === value;
                    return (
                      <button
                        key={gen.id}
                        type="button"
                        className={`gallery-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          onChange(gen.id);
                          setOpen(false);
                        }}
                      >
                        <div className="gallery-card-thumb">
                          <TilingPreviewSvg tilingId={gen.id} theme={theme} size={120} />
                        </div>
                        <div className="gallery-card-meta">
                          <div className="gallery-card-title">{gen.name}</div>
                          <div className="gallery-card-badge">{CATEGORY_LABELS[gen.category]}</div>
                          <p className="gallery-card-desc">{gen.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
