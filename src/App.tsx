import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardCanvas } from './components/BoardCanvas';
import { formatTimeMs, HighScoresModal } from './components/HighScoresModal';
import { SettingsModal } from './components/SettingsModal';
import { chordTile, createGame, revealTile, toggleMark } from './game/engine';
import {
  DIFFICULTY_PRESETS,
  getDifficultySpec,
  type DifficultyId,
  type DifficultyPreset,
  type GameState,
} from './game/types';
import {
  loadSettings,
  makeHighScoreKey,
  recordHighScore,
  saveSettings,
  type UserSettings,
} from './storage/storage';
import { TILING_REGISTRY, getTilingGenerator } from './tilings/registry';
import type { AdjacencyMode } from './tilings/types';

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
  });
}

export function App() {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [game, setGame] = useState<GameState>(() =>
    buildNewGame(loadSettings(), Math.floor(Math.random() * 1e9)),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [touchFlagMode, setTouchFlagMode] = useState(false);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [showScores, setShowScores] = useState(false);
  const [lastWinRecord, setLastWinRecord] = useState<{
    entryId: string;
    rank: number | null;
    timeMs: number;
  } | null>(null);

  const recordedWinRef = useRef<number | null>(null);

  const currentGenerator = useMemo(
    () => getTilingGenerator(settings.tilingId),
    [settings.tilingId],
  );

  const effectiveAdjacency: AdjacencyMode = currentGenerator.hasDistinctAdjacency
    ? (settings.adjacencyByTiling[currentGenerator.id] ?? currentGenerator.defaultAdjacency)
    : currentGenerator.defaultAdjacency;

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

  // Record high score automatically on preset win
  useEffect(() => {
    if (
      game.status === 'won' &&
      game.startedAtMs !== null &&
      game.endedAtMs !== null &&
      recordedWinRef.current !== game.endedAtMs
    ) {
      recordedWinRef.current = game.endedAtMs;
      const elapsed = Math.max(100, game.endedAtMs - game.startedAtMs);
      if (settings.difficulty !== 'custom') {
        const key = makeHighScoreKey(
          currentGenerator.id,
          settings.difficulty,
          effectiveAdjacency,
          currentGenerator.hasDistinctAdjacency,
        );
        const result = recordHighScore(key, elapsed, settings.playerName);
        setLastWinRecord({
          entryId: result.entry.id,
          rank: result.rank,
          timeMs: elapsed,
        });
      } else {
        setLastWinRecord(null);
      }
    }
  }, [
    game.status,
    game.startedAtMs,
    game.endedAtMs,
    settings.difficulty,
    settings.playerName,
    currentGenerator,
    effectiveAdjacency,
  ]);

  const startFreshGame = useCallback((nextSettings: UserSettings) => {
    setLastWinRecord(null);
    setGame(buildNewGame(nextSettings, Math.floor(Math.random() * 1e9)));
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

  const handleTilingChange = (tilingId: string) => {
    updateSettings({ tilingId }, true);
  };

  const handleDifficultyChange = (difficulty: DifficultyId) => {
    updateSettings({ difficulty }, true);
  };

  const handleAdjacencyChange = (mode: AdjacencyMode) => {
    updateSettings(
      { adjacencyByTiling: { [currentGenerator.id]: mode } },
      true,
    );
  };

  const handleReveal = useCallback((tileId: number) => {
    const t = Date.now();
    setNowMs(t);
    setGame((prev) => revealTile(prev, tileId, t));
  }, []);

  const handleFlag = useCallback(
    (tileId: number) => {
      setGame((prev) => toggleMark(prev, tileId, settings.allowQuestionMarks));
    },
    [settings.allowQuestionMarks],
  );

  const handleChord = useCallback((tileId: number) => {
    const t = Date.now();
    setNowMs(t);
    setGame((prev) => chordTile(prev, tileId, t));
  }, []);

  const elapsedMs =
    game.startedAtMs === null
      ? 0
      : (game.endedAtMs ?? nowMs) - game.startedAtMs;

  const minesRemaining = game.mineCount - game.flagCount;

  const regularTilings = TILING_REGISTRY.filter((g) => g.category === 'regular');
  const penroseTilings = TILING_REGISTRY.filter((g) => g.category === 'penrose');

  const statusEmoji =
    game.status === 'won' ? '★' : game.status === 'lost' ? '✕' : '↻';

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">❖</span>
          <div>
            <h1>Penrose Sweeper</h1>
            <p className="brand-sub">Minesweeper on Regular &amp; Aperiodic Tilings</p>
          </div>
        </div>

        <div className="controls-bar">
          <label className="control-field">
            <span>Tiling</span>
            <select
              value={settings.tilingId}
              onChange={(e) => handleTilingChange(e.target.value)}
              aria-label="Tiling"
            >
              <optgroup label="Penrose Tilings">
                {penroseTilings.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Regular Tilings (Xbomb)">
                {regularTilings.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>

          <label className="control-field">
            <span>Difficulty</span>
            <select
              value={settings.difficulty}
              onChange={(e) => handleDifficultyChange(e.target.value as DifficultyId)}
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

          <div className="control-field">
            <span>Neighbors</span>
            {currentGenerator.hasDistinctAdjacency ? (
              <div className="segmented" role="group" aria-label="Adjacency mode">
                <button
                  type="button"
                  className={effectiveAdjacency === 'vertex' ? 'active' : ''}
                  onClick={() => handleAdjacencyChange('vertex')}
                >
                  Vertex
                </button>
                <button
                  type="button"
                  className={effectiveAdjacency === 'edge' ? 'active' : ''}
                  onClick={() => handleAdjacencyChange('edge')}
                >
                  Edge
                </button>
              </div>
            ) : (
              <span className="pill-muted">Edge = Vertex (6)</span>
            )}
          </div>

          <div className="toolbar-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setShowScores(true)}
            >
              High Scores
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowSettings(true)}
            >
              Settings
            </button>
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
          <div className="hud-stat" title="Remaining mines">
            <span className="hud-label">Mines</span>
            <span className="hud-value mono">{minesRemaining}</span>
          </div>
          <div className="hud-stat" title="Total tiles on board">
            <span className="hud-label">Tiles</span>
            <span className="hud-value mono">{game.mesh.tiles.length}</span>
          </div>
        </div>

        <button
          type="button"
          className={`btn-reset status-${game.status}`}
          onClick={() => startFreshGame(settings)}
          title="New Game"
        >
          <span className="reset-icon">{statusEmoji}</span>
          <span>
            {game.status === 'won'
              ? 'You Win! New Game'
              : game.status === 'lost'
                ? 'Boom! Try Again'
                : 'New Game'}
          </span>
        </button>

        <div className="hud-group">
          <div className="hud-stat" title="Elapsed time">
            <span className="hud-label">Time</span>
            <span className="hud-value mono">{formatTimeMs(elapsedMs)}</span>
          </div>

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
        </div>
      </section>

      {game.status === 'won' && lastWinRecord && (
        <div className="win-banner">
          <span>
            Cleared in <strong>{formatTimeMs(lastWinRecord.timeMs)}</strong>
            {lastWinRecord.rank !== null
              ? ` — New Top 10 Rank #${lastWinRecord.rank}!`
              : '!'}
          </span>
          <button
            type="button"
            className="btn btn-compact btn-primary"
            onClick={() => setShowScores(true)}
          >
            View Leaderboard
          </button>
        </div>
      )}

      <main className="board-stage">
        <BoardCanvas
          state={game}
          highlightNeighbors={settings.highlightNeighbors}
          touchFlagMode={touchFlagMode}
          resetViewNonce={resetViewNonce}
          onReveal={handleReveal}
          onFlag={handleFlag}
          onChord={handleChord}
        />
      </main>

      <footer className="footer-bar">
        <span>{currentGenerator.description}</span>
        <span>
          Left-click: Reveal / Chord · Right-click: Flag · Middle-click: Chord · Scroll: Zoom · Drag: Pan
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
    </div>
  );
}
