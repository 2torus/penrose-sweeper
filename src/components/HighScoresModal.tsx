import { useState } from 'react';
import { DIFFICULTY_PRESETS, type DifficultyPreset } from '../game/types';
import {
  clearHighScores,
  getHighScores,
  makeHighScoreKey,
  type HighScoreEntry,
} from '../storage/storage';
import { TILING_REGISTRY, getTilingGenerator } from '../tilings/registry';
import type { AdjacencyMode } from '../tilings/types';

interface HighScoresModalProps {
  readonly initialTilingId: string;
  readonly initialDifficulty: DifficultyPreset;
  readonly initialAdjacency: AdjacencyMode;
  readonly highlightEntryId?: string | null;
  readonly onClose: () => void;
}

export function formatTimeMs(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
}

export function HighScoresModal({
  initialTilingId,
  initialDifficulty,
  initialAdjacency,
  highlightEntryId,
  onClose,
}: HighScoresModalProps) {
  const [tilingId, setTilingId] = useState(initialTilingId);
  const [difficulty, setDifficulty] = useState<DifficultyPreset>(initialDifficulty);
  const [adjacency, setAdjacency] = useState<AdjacencyMode>(initialAdjacency);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const generator = getTilingGenerator(tilingId);
  const effectiveAdj: AdjacencyMode = generator.hasDistinctAdjacency ? adjacency : 'vertex';
  const key = makeHighScoreKey(tilingId, difficulty, effectiveAdj, generator.hasDistinctAdjacency);
  void refreshNonce;
  const scores: readonly HighScoreEntry[] = getHighScores(key);

  const handleClear = () => {
    clearHighScores(key);
    setRefreshNonce((n) => n + 1);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="High Scores">
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>High Scores (Top 10)</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close high scores">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="scores-filters">
            <select value={tilingId} onChange={(e) => setTilingId(e.target.value)} aria-label="Filter tiling">
              {TILING_REGISTRY.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyPreset)}
              aria-label="Filter difficulty"
            >
              {DIFFICULTY_PRESETS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>

            {generator.hasDistinctAdjacency ? (
              <div className="segmented" role="group" aria-label="Filter adjacency">
                <button
                  type="button"
                  className={effectiveAdj === 'vertex' ? 'active' : ''}
                  onClick={() => setAdjacency('vertex')}
                >
                  Vertex
                </button>
                <button
                  type="button"
                  className={effectiveAdj === 'edge' ? 'active' : ''}
                  onClick={() => setAdjacency('edge')}
                >
                  Edge
                </button>
              </div>
            ) : (
              <span className="pill-muted">Edge = Vertex</span>
            )}
          </div>

          {scores.length === 0 ? (
            <p className="empty-state">No wins recorded yet for this board configuration.</p>
          ) : (
            <table className="scores-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Time</th>
                  <th>3BV / s</th>
                  <th>Player</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {scores.map((entry, idx) => {
                  const bbbvPerSec =
                    entry.bbbv !== undefined && entry.timeMs > 0
                      ? (entry.bbbv / (entry.timeMs / 1000)).toFixed(2)
                      : '—';
                  return (
                    <tr
                      key={entry.id}
                      className={entry.id === highlightEntryId ? 'score-row-highlight' : ''}
                    >
                      <td>{idx + 1}</td>
                      <td className="mono">{formatTimeMs(entry.timeMs)}</td>
                      <td className="mono muted" title={entry.bbbv ? `3BV: ${entry.bbbv}` : undefined}>
                        {bbbvPerSec}
                      </td>
                      <td>{entry.playerName}</td>
                      <td className="muted">
                        {new Date(entry.dateIso).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="modal-footer">
          {scores.length > 0 && (
            <button type="button" className="btn btn-danger-subtle" onClick={handleClear}>
              Clear This Board
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
