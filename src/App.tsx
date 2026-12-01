import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  playBoomSfx,
  playChordSfx,
  playFlagSfx,
  playRevealSfx,
  playWinSfx,
} from './audio/sfx';
import { BoardCanvas } from './components/BoardCanvas';
import { formatTimeMs, HighScoresModal } from './components/HighScoresModal';
import { IntroOverlay } from './components/IntroOverlay';
import { SettingsModal } from './components/SettingsModal';
import { SevenSegmentDisplay } from './components/SevenSegmentDisplay';
import { TilingPicker } from './components/TilingPicker';
import { chordTile, compute3BV, createGame, getNeighbors, revealTile, toggleMark } from './game/engine';
import {
  DIFFICULTY_PRESETS,
  getDifficultySpec,
  type DifficultyId,
  type DifficultyPreset,
  type GameState,
} from './game/types';
import { THEME_OPTIONS, type ThemeId } from './renderer/themes';
import {
  hasSeenIntro,
  loadSettings,
  makeHighScoreKey,
  markIntroSeen,
  recordHighScore,
  saveSettings,
  type UserSettings,
} from './storage/storage';
import { TILING_REGISTRY, getTilingGenerator } from './tilings/registry';
import type { AdjacencyMode } from './tilings/types';

const TILE_TYPE_LABELS: Record<string, string> = {
  square: 'Square',
  'square-rot': 'Square',
  'tri-up': 'Triangle',
  'tri-down': 'Triangle',
  hex: 'Hexagon',
  octagon: 'Octagon',
  dodecagon: 'Dodecagon',
  'thick-rhomb': 'Thick Rhomb (72°/108°)',
  'thin-rhomb': 'Thin Rhomb (36°/144°)',
  kite: 'Kite',
  dart: 'Dart',
  'ab-square': 'Square',
  'ab-rhomb': 'Rhomb (45°/135°)',
  'cairo-h': 'Cairo Pentagon',
  'cairo-v': 'Cairo Pentagon',
  'floret-a': 'Floret Pentagon',
  'floret-b': 'Floret Pentagon',
  'rhomb-0': 'Rhomb (60°/120°)',
  'rhomb-1': 'Rhomb (60°/120°)',
  'rhomb-2': 'Rhomb (60°/120°)',
  'p1-pentagon': 'Pentagon',
  'p1-diamond': 'Diamond (36°/144°)',
  'p1-boat': 'Boat',
  'p1-star': 'Star',
  hat: 'Hat (Polykite)',
  'hat-reflected': 'Reflected Anti-Hat',
  spectre: 'Spectre (Chiral)',
  'spectre-mystic': 'Spectre (Mystic Pair)',
  'pinwheel-0': 'Pinwheel Triangle',
  'pinwheel-1': 'Pinwheel Triangle',
  'pinwheel-2': 'Pinwheel Triangle',
  'pinwheel-3': 'Pinwheel Triangle',
  'chair-0': 'Chair (L-Tromino)',
  'chair-1': 'Chair (L-Tromino)',
  'chair-2': 'Chair (L-Tromino)',
  'chair-3': 'Chair (L-Tromino)',
  'voronoi-0': 'Voronoi Cell',
  'voronoi-1': 'Voronoi Cell',
  'voronoi-2': 'Voronoi Cell',
  'voronoi-3': 'Voronoi Cell',
  'islamic-star': '8-Pointed Star',
  'islamic-cross': 'Islamic Cross',
  'herringbone-h': 'Herringbone Brick',
  'herringbone-v': 'Herringbone Brick',
  'laves-0': 'Laves Tile',
  'laves-1': 'Laves Tile',
  'laves-2': 'Laves Tile',
};

function seededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatLedMines(n: number): string {
  const clamped = Math.max(-99, Math.min(999, n));
  if (clamped < 0) {
    return `-${String(Math.abs(clamped)).padStart(2, '0')}`;
  }
  return String(clamped).padStart(3, '0');
}

function formatLedClock(ms: number): string {
  const totalSec = Math.min(5999, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function parseInitialParams(base: UserSettings): {
  settings: UserSettings;
  seed: number;
  hasExplicitSeed: boolean;
} {
  const fallbackSeed = Math.floor(Math.random() * 1e9);
  try {
    const params = new URLSearchParams(window.location.search);
    const hasExplicitSeed = params.has('seed');
    if (!params.has('tiling') && !hasExplicitSeed) {
      return { settings: base, seed: fallbackSeed, hasExplicitSeed: false };
    }

    let next = { ...base, adjacencyByTiling: { ...base.adjacencyByTiling } };
    const tParam = params.get('tiling');
    if (tParam && TILING_REGISTRY.some((g) => g.id === tParam)) {
      next = { ...next, tilingId: tParam };
    }
    const dParam = params.get('diff');
    if (
      dParam === 'beginner' ||
      dParam === 'intermediate' ||
      dParam === 'expert' ||
      dParam === 'custom'
    ) {
      next = { ...next, difficulty: dParam };
    }
    const adjParam = params.get('adj');
    if (adjParam === 'vertex' || adjParam === 'edge') {
      next = {
        ...next,
        adjacencyByTiling: { ...next.adjacencyByTiling, [next.tilingId]: adjParam },
      };
    }
    const tilesParam = Number(params.get('tiles'));
    if (Number.isFinite(tilesParam) && tilesParam >= 25 && tilesParam <= 900) {
      next = { ...next, customTileCount: Math.round(tilesParam) };
    }
    const densityParam = Number(params.get('density'));
    if (Number.isFinite(densityParam) && densityParam >= 0.05 && densityParam <= 0.4) {
      next = { ...next, customMineDensity: densityParam };
    }

    const seedParam = Number(params.get('seed'));
    const seed =
      Number.isFinite(seedParam) && seedParam >= 0
        ? Math.floor(seedParam)
        : fallbackSeed;

    return { settings: next, seed, hasExplicitSeed };
  } catch {
    return { settings: base, seed: fallbackSeed, hasExplicitSeed: false };
  }
}

function buildNewGame(settings: UserSettings, seed: number): GameState {
  const gen = getTilingGenerator(settings.tilingId);
  const adjacencyMode: AdjacencyMode = gen.hasDistinctAdjacency
    ? (settings.adjacencyByTiling[gen.id] ?? gen.defaultAdjacency)
    : gen.defaultAdjacency;

  let targetTileCount: number;
  let mineDensity: number;
  let aspectRatio: number;

  if (settings.difficulty === 'custom') {
    targetTileCount = Math.max(25, Math.min(900, settings.customTileCount));
    mineDensity = Math.max(0.05, Math.min(0.4, settings.customMineDensity));
    aspectRatio = 1.5;
  } else {
    const spec = getDifficultySpec(settings.difficulty);
    targetTileCount = spec.targetTileCount;
    mineDensity = spec.mineDensity;
    aspectRatio = spec.aspectRatio;
  }

  const mesh = gen.generate({ targetTileCount, aspectRatio, seed });
  const mineCount = Math.max(1, Math.round(mesh.tiles.length * mineDensity));

  return createGame(mesh, {
    adjacencyMode,
    firstClickMode: settings.firstClickMode,
    mineCount,
    rng: seededRng(seed ^ 0x9e3779b9),
  });
}

export function App() {
  const initialBoot = useMemo(() => parseInitialParams(loadSettings()), []);
  const [settings, setSettings] = useState<UserSettings>(initialBoot.settings);
  const [boardSeed, setBoardSeed] = useState<number>(initialBoot.seed);
  const [game, setGame] = useState<GameState>(() =>
    buildNewGame(initialBoot.settings, initialBoot.seed),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [touchFlagMode, setTouchFlagMode] = useState(false);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [showScores, setShowScores] = useState(false);
  const [showIntro, setShowIntro] = useState<boolean>(
    () => !initialBoot.hasExplicitSeed && !hasSeenIntro(),
  );
  const [introReopen, setIntroReopen] = useState(false);
  const [hoveredTileId, setHoveredTileId] = useState<number | null>(null);
  const [isBoardPressed, setIsBoardPressed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lastWinRecord, setLastWinRecord] = useState<{
    entryId: string | null;
    rank: number | null;
    timeMs: number;
    bbbv: number;
  } | null>(null);

  const recordedWinRef = useRef<number | null>(null);

  const currentGenerator = useMemo(
    () => getTilingGenerator(settings.tilingId),
    [settings.tilingId],
  );

  const effectiveAdjacency: AdjacencyMode = currentGenerator.hasDistinctAdjacency
    ? (settings.adjacencyByTiling[currentGenerator.id] ?? currentGenerator.defaultAdjacency)
    : currentGenerator.defaultAdjacency;

  // Apply theme attribute to <html>
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Live timer while playing
  useEffect(() => {
    if (game.status !== 'playing') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [game.status]);

  // Record high score + 3BV automatically on win
  useEffect(() => {
    if (
      game.status === 'won' &&
      game.startedAtMs !== null &&
      game.endedAtMs !== null &&
      recordedWinRef.current !== game.endedAtMs
    ) {
      recordedWinRef.current = game.endedAtMs;
      const elapsed = Math.max(100, game.endedAtMs - game.startedAtMs);
      const bbbv = compute3BV(game.mesh, game.mines, game.adjacentMines, game.adjacencyMode);
      if (settings.difficulty !== 'custom') {
        const key = makeHighScoreKey(
          currentGenerator.id,
          settings.difficulty,
          effectiveAdjacency,
          currentGenerator.hasDistinctAdjacency,
        );
        const result = recordHighScore(key, elapsed, settings.playerName, bbbv);
        setLastWinRecord({
          entryId: result.entry.id,
          rank: result.rank,
          timeMs: elapsed,
          bbbv,
        });
      } else {
        setLastWinRecord({
          entryId: null,
          rank: null,
          timeMs: elapsed,
          bbbv,
        });
      }
    }
  }, [
    game.status,
    game.startedAtMs,
    game.endedAtMs,
    game.mesh,
    game.mines,
    game.adjacentMines,
    game.adjacencyMode,
    settings.difficulty,
    settings.playerName,
    currentGenerator,
    effectiveAdjacency,
  ]);

  const startFreshGame = useCallback((nextSettings: UserSettings, explicitSeed?: number) => {
    const nextSeed = explicitSeed ?? Math.floor(Math.random() * 1e9);
    setBoardSeed(nextSeed);
    setLastWinRecord(null);
    setHoveredTileId(null);
    setGame(buildNewGame(nextSettings, nextSeed));
    setNowMs(Date.now());
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>, restartBoard = false) => {
      setSettings((prev) => {
        const next: UserSettings = {
          ...prev,
          ...patch,
          adjacencyByTiling: patch.adjacencyByTiling
            ? { ...prev.adjacencyByTiling, ...patch.adjacencyByTiling }
            : prev.adjacencyByTiling,
        };
        if (restartBoard) {
          startFreshGame(next);
        }
        return next;
      });
    },
    [startFreshGame],
  );

  const handleCopyBoardLink = useCallback(() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('tiling', settings.tilingId);
    url.searchParams.set('diff', settings.difficulty);
    url.searchParams.set('adj', effectiveAdjacency);
    url.searchParams.set('seed', String(boardSeed));
    if (settings.difficulty === 'custom') {
      url.searchParams.set('tiles', String(settings.customTileCount));
      url.searchParams.set('density', String(settings.customMineDensity));
    }
    const href = url.toString();
    window.history.replaceState(null, '', href);
    navigator.clipboard?.writeText(href).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }, [settings, effectiveAdjacency, boardSeed]);

  const handleReveal = useCallback(
    (tileId: number) => {
      const t = Date.now();
      setNowMs(t);
      setGame((prev) => {
        const next = revealTile(prev, tileId, t, seededRng(boardSeed ^ tileId ^ 0x517cc1b7));
        if (settings.soundEnabled && next !== prev) {
          if (next.status === 'lost') playBoomSfx();
          else if (next.status === 'won') playWinSfx();
          else playRevealSfx();
        }
        return next;
      });
    },
    [boardSeed, settings.soundEnabled],
  );

  const handleFlag = useCallback(
    (tileId: number) => {
      setGame((prev) => {
        const next = toggleMark(prev, tileId, settings.allowQuestionMarks);
        if (settings.soundEnabled && next !== prev) {
          playFlagSfx(next.marks[tileId] === 'flag');
        }
        return next;
      });
    },
    [settings.allowQuestionMarks, settings.soundEnabled],
  );

  const handleChord = useCallback(
    (tileId: number) => {
      const t = Date.now();
      setNowMs(t);
      setGame((prev) => {
        const next = chordTile(prev, tileId, t);
        if (settings.soundEnabled && next !== prev) {
          if (next.status === 'lost') playBoomSfx();
          else if (next.status === 'won') playWinSfx();
          else playChordSfx();
        }
        return next;
      });
    },
    [settings.soundEnabled],
  );

  const handleDismissIntro = useCallback(() => {
    markIntroSeen();
    setShowIntro(false);
  }, []);

  // Keyboard shortcuts: R = New Game, F = Fit View, Space = Flag / Chord hovered tile
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSettings || showScores || showIntro) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        startFreshGame(settings);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setResetViewNonce((n) => n + 1);
      } else if (e.code === 'Space' && hoveredTileId !== null) {
        e.preventDefault();
        if (game.revealed[hoveredTileId] === 1) {
          handleChord(hoveredTileId);
        } else {
          handleFlag(hoveredTileId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showSettings,
    showScores,
    showIntro,
    settings,
    hoveredTileId,
    game.revealed,
    startFreshGame,
    handleChord,
    handleFlag,
  ]);

  const elapsedMs =
    game.startedAtMs === null
      ? 0
      : (game.endedAtMs ?? nowMs) - game.startedAtMs;

  const minesRemaining = game.mineCount - game.flagCount;

  const isWin95 = settings.theme === 'win95';
  const isXbomb = settings.theme === 'xbomb';

  const smileyFace =
    game.status === 'won'
      ? '😎'
      : game.status === 'lost'
        ? '😵'
        : isBoardPressed
          ? '😮'
          : '🙂';

  const statusIcon =
    game.status === 'won' ? '★' : game.status === 'lost' ? '✕' : '↻';

  const hoveredInfo = useMemo(() => {
    if (hoveredTileId === null) return null;
    const tile = game.mesh.tiles[hoveredTileId];
    if (!tile) return null;
    const nbs = getNeighbors(game.mesh, hoveredTileId, game.adjacencyMode);
    const label = TILE_TYPE_LABELS[tile.tileType] ?? tile.tileType;
    const modeWord = game.mesh.hasDistinctAdjacency ? `${game.adjacencyMode} ` : '';
    return `${label} · ${nbs.length} ${modeWord}neighbors`;
  }, [hoveredTileId, game.mesh, game.adjacencyMode]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <button
            type="button"
            className="brand-mark"
            onClick={() => startFreshGame(settings)}
            title="Penrose Sweeper — New Game"
            aria-label="Penrose Sweeper — New Game"
          >
            <img src="./favicon.svg" alt="" className="brand-logo" />
          </button>
          <div>
            <h1>Penrose Sweeper</h1>
            <p className="brand-sub">Minesweeper on Regular &amp; Aperiodic Tilings</p>
          </div>
        </div>

        <div className="controls-bar">
          <div className="control-field" data-intro-target="tiling">
            <span>Tiling</span>
            <TilingPicker
              value={settings.tilingId}
              theme={settings.theme}
              onChange={(tilingId) => updateSettings({ tilingId }, true)}
            />
          </div>

          <label className="control-field">
            <span>Difficulty</span>
            <select
              value={settings.difficulty}
              onChange={(e) => {
                updateSettings({ difficulty: e.target.value as DifficultyId }, true);
                e.currentTarget.blur();
              }}
              aria-label="Difficulty"
            >
              {DIFFICULTY_PRESETS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
              <option value="custom">Custom…</option>
            </select>
          </label>

          <div className="control-field" data-intro-target="neighbors">
            <span>Neighbors</span>
            {currentGenerator.hasDistinctAdjacency ? (
              <div className="segmented" role="group" aria-label="Adjacency mode">
                <button
                  type="button"
                  className={effectiveAdjacency === 'vertex' ? 'active' : ''}
                  onClick={() =>
                    updateSettings({ adjacencyByTiling: { [currentGenerator.id]: 'vertex' } }, true)
                  }
                >
                  Vertex
                </button>
                <button
                  type="button"
                  className={effectiveAdjacency === 'edge' ? 'active' : ''}
                  onClick={() =>
                    updateSettings({ adjacencyByTiling: { [currentGenerator.id]: 'edge' } }, true)
                  }
                >
                  Edge
                </button>
              </div>
            ) : (
              <span className="pill-muted">Edge = Vertex (6)</span>
            )}
          </div>

          <label className="control-field" data-intro-target="theme">
            <span>Theme</span>
            <select
              value={settings.theme}
              onChange={(e) => {
                updateSettings({ theme: e.target.value as ThemeId }, false);
                e.currentTarget.blur();
              }}
              aria-label="Theme"
            >
              {THEME_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortName}
                </option>
              ))}
            </select>
          </label>

          <div className="toolbar-actions">
            <button type="button" className="btn" onClick={() => setShowScores(true)}>
              High Scores
            </button>
            <button
              type="button"
              className="btn"
              data-intro-target="settings"
              onClick={() => setShowSettings(true)}
            >
              Settings
            </button>
            <button
              type="button"
              className="btn btn-help"
              onClick={() => {
                setIntroReopen(true);
                setShowIntro(true);
              }}
              title="Quick Tour & Controls"
              aria-label="Quick Tour & Controls"
            >
              ?
            </button>
            <a
              className="btn btn-link"
              href="https://github.com/2torus/penrose-sweeper"
              target="_blank"
              rel="noopener noreferrer"
              title="View source code on GitHub"
              aria-label="View source code on GitHub"
            >
              <svg
                className="github-icon"
                viewBox="0 0 16 16"
                width="15"
                height="15"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
              </svg>
              <span>Code</span>
            </a>
          </div>
        </div>
      </header>

      {settings.difficulty === 'custom' && (
        <div className="custom-bar">
          <label>
            Tiles: <strong>~{settings.customTileCount}</strong>
            <input
              type="range"
              min={30}
              max={750}
              step={10}
              value={settings.customTileCount}
              onChange={(e) =>
                updateSettings({ customTileCount: Number(e.target.value) }, false)
              }
            />
          </label>
          <label>
            Mines: <strong>{Math.round(settings.customMineDensity * 100)}%</strong>
            <input
              type="range"
              min={6}
              max={35}
              step={1}
              value={Math.round(settings.customMineDensity * 100)}
              onChange={(e) =>
                updateSettings({ customMineDensity: Number(e.target.value) / 100 }, false)
              }
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => startFreshGame(settings)}
          >
            Generate Board
          </button>
        </div>
      )}

      <section className="hud-bar" aria-label="Game status">
        <div className="hud-group">
          {isWin95 ? (
            <SevenSegmentDisplay value={formatLedMines(minesRemaining)} label="Remaining mines" />
          ) : (
            <div className="hud-stat" title="Remaining mines (Unexploded Bombs)">
              <span className="hud-label">{isXbomb ? 'UXB :' : 'Mines'}</span>
              <span className="hud-value mono">{minesRemaining}</span>
            </div>
          )}
          <div className="hud-stat" title="Total tiles on board">
            <span className="hud-label">{isXbomb ? 'Tiles :' : 'Tiles'}</span>
            <span className="hud-value mono">{game.mesh.tiles.length}</span>
          </div>
        </div>

        {isWin95 ? (
          <button
            type="button"
            className={`btn-smiley status-${game.status}`}
            onClick={() => startFreshGame(settings)}
            title="New Game"
            aria-label="New Game"
          >
            {smileyFace}
          </button>
        ) : (
          <button
            type="button"
            className={`btn-reset status-${game.status}`}
            onClick={() => startFreshGame(settings)}
            title="New Game"
          >
            <span className="reset-icon">{statusIcon}</span>
            <span>
              {game.status === 'won'
                ? 'You Win! New Game'
                : game.status === 'lost'
                  ? 'Boom! Try Again'
                  : 'New Game'}
            </span>
          </button>
        )}

        <div className="hud-group">
          {isWin95 ? (
            <SevenSegmentDisplay value={formatLedClock(elapsedMs)} label="Elapsed time" />
          ) : (
            <div className="hud-stat" title="Elapsed time">
              <span className="hud-label">{isXbomb ? 'Time :' : 'Time'}</span>
              <span className="hud-value mono">
                {isXbomb ? Math.floor(elapsedMs / 1000) : formatTimeMs(elapsedMs)}
              </span>
            </div>
          )}

          <button
            type="button"
            className={`btn btn-compact ${touchFlagMode ? 'btn-flag-active' : ''}`}
            onClick={() => setTouchFlagMode((v) => !v)}
            title="Toggle left-click / tap between Reveal and Flag"
          >
            {touchFlagMode ? '⚑ Flag Mode' : '⛏ Reveal Mode'}
          </button>

          <button
            type="button"
            className="btn btn-compact"
            onClick={() => setResetViewNonce((n) => n + 1)}
            title="Fit board to viewport"
          >
            Fit View
          </button>

          <button
            type="button"
            className="btn btn-compact"
            onClick={handleCopyBoardLink}
            title="Copy shareable link to this exact board & seed"
          >
            {copiedLink ? '✓ Copied!' : 'Share Seed'}
          </button>
        </div>
      </section>

      {game.status === 'won' && lastWinRecord && (
        <div className="win-banner">
          <span>
            Cleared in <strong>{formatTimeMs(lastWinRecord.timeMs)}</strong> ·{' '}
            <strong>3BV: {lastWinRecord.bbbv}</strong> (
            {(lastWinRecord.bbbv / (lastWinRecord.timeMs / 1000)).toFixed(2)} 3BV/s)
            {lastWinRecord.rank !== null
              ? ` — New Top 10 Rank #${lastWinRecord.rank}!`
              : '!'}
          </span>
          {lastWinRecord.entryId && (
            <button
              type="button"
              className="btn btn-compact btn-primary"
              onClick={() => setShowScores(true)}
            >
              View Leaderboard
            </button>
          )}
        </div>
      )}

      <main className="board-stage" data-intro-target="board">
        <BoardCanvas
          state={game}
          theme={settings.theme}
          highlightNeighbors={settings.highlightNeighbors}
          showPenroseArcs={settings.showPenroseArcs}
          touchFlagMode={touchFlagMode}
          resetViewNonce={resetViewNonce}
          onReveal={handleReveal}
          onFlag={handleFlag}
          onChord={handleChord}
          onHoverChange={setHoveredTileId}
          onBoardPressChange={setIsBoardPressed}
        />
      </main>

      <footer className="footer-bar">
        <span className="footer-left">
          {hoveredInfo ? (
            <strong className="hover-readout">{hoveredInfo}</strong>
          ) : (
            currentGenerator.description
          )}
        </span>
        <span>
          Left: Reveal/Chord · Right/Long-press: Flag · Space: Flag/Chord · R: New · F: Fit
        </span>
      </footer>

      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={(patch) => {
            const restart = patch.firstClickMode !== undefined;
            updateSettings(patch, restart);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showScores && (
        <HighScoresModal
          initialTilingId={settings.tilingId}
          initialDifficulty={
            settings.difficulty === 'custom'
              ? 'beginner'
              : (settings.difficulty as DifficultyPreset)
          }
          initialAdjacency={effectiveAdjacency}
          highlightEntryId={lastWinRecord?.entryId ?? null}
          onClose={() => setShowScores(false)}
        />
      )}

      {showIntro && (
        <IntroOverlay isReopen={introReopen} onDismiss={handleDismissIntro} />
      )}
    </div>
  );
}
