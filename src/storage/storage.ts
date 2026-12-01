import type { DifficultyId, DifficultyPreset, FirstClickMode } from '../game/types';
import type { ThemeId } from '../renderer/themes';
import { hasTilingGenerator } from '../tilings/registry';
import type { AdjacencyMode } from '../tilings/types';

const SETTINGS_KEY = 'penrose-sweeper:settings:v1';
const SCORES_KEY = 'penrose-sweeper:highscores:v1';
const INTRO_KEY = 'penrose-sweeper:intro:v1';
const MAX_SCORES_PER_KEY = 10;
export const INTRO_VERSION = 1;

export interface IntroState {
  readonly version: number;
  readonly seenAt: string;
}

export interface UserSettings {
  readonly tilingId: string;
  readonly difficulty: DifficultyId;
  readonly customTileCount: number;
  readonly customMineDensity: number;
  readonly adjacencyByTiling: Readonly<Record<string, AdjacencyMode>>;
  readonly firstClickMode: FirstClickMode;
  readonly allowQuestionMarks: boolean;
  readonly highlightNeighbors: boolean;
  readonly showPenroseArcs: boolean;
  readonly soundEnabled: boolean;
  readonly theme: ThemeId;
  readonly playerName: string;
}

export const DEFAULT_SETTINGS: UserSettings = {
  tilingId: 'penrose-p3',
  difficulty: 'beginner',
  customTileCount: 150,
  customMineDensity: 0.16,
  adjacencyByTiling: {},
  firstClickMode: 'pure-random',
  allowQuestionMarks: false,
  highlightNeighbors: true,
  showPenroseArcs: false,
  soundEnabled: false,
  theme: 'geometric',
  playerName: '',
};

export interface HighScoreEntry {
  readonly id: string;
  readonly timeMs: number;
  readonly dateIso: string;
  readonly playerName: string;
  readonly bbbv?: number;
}

type HighScoreStore = Record<string, HighScoreEntry[]>;

export function makeHighScoreKey(
  tilingId: string,
  difficulty: DifficultyPreset,
  adjacencyMode: AdjacencyMode,
  hasDistinctAdjacency: boolean,
): string {
  const effectiveAdj: AdjacencyMode = hasDistinctAdjacency ? adjacencyMode : 'vertex';
  return `${tilingId}::${difficulty}::${effectiveAdj}`;
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const tilingId =
      parsed.tilingId && hasTilingGenerator(parsed.tilingId)
        ? parsed.tilingId
        : DEFAULT_SETTINGS.tilingId;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      tilingId,
      adjacencyByTiling: {
        ...DEFAULT_SETTINGS.adjacencyByTiling,
        ...(parsed.adjacencyByTiling ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function loadAllScores(): HighScoreStore {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as HighScoreStore;
  } catch {
    return {};
  }
}

function saveAllScores(store: HighScoreStore): void {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function getHighScores(key: string): readonly HighScoreEntry[] {
  const store = loadAllScores();
  return store[key] ?? [];
}

export function recordHighScore(
  key: string,
  timeMs: number,
  playerName: string,
  bbbv?: number,
): { readonly entry: HighScoreEntry; readonly rank: number | null; readonly list: readonly HighScoreEntry[] } {
  const store = loadAllScores();
  const existing = store[key] ?? [];
  const entry: HighScoreEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timeMs,
    dateIso: new Date().toISOString(),
    playerName: playerName.trim() || 'Anonymous',
    ...(bbbv !== undefined ? { bbbv } : {}),
  };

  const merged = [...existing, entry]
    .sort((a, b) => a.timeMs - b.timeMs)
    .slice(0, MAX_SCORES_PER_KEY);

  store[key] = merged;
  saveAllScores(store);

  const idx = merged.findIndex((e) => e.id === entry.id);
  return {
    entry,
    rank: idx >= 0 ? idx + 1 : null,
    list: merged,
  };
}

export function clearHighScores(key?: string): void {
  if (!key) {
    saveAllScores({});
    return;
  }
  const store = loadAllScores();
  delete store[key];
  saveAllScores(store);
}

export function loadIntroState(): IntroState | null {
  try {
    const raw = localStorage.getItem(INTRO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IntroState>;
    if (typeof parsed.version !== 'number' || typeof parsed.seenAt !== 'string') {
      return null;
    }
    return { version: parsed.version, seenAt: parsed.seenAt };
  } catch {
    return null;
  }
}

export function hasSeenIntro(): boolean {
  const state = loadIntroState();
  return state !== null && state.version >= INTRO_VERSION;
}

export function markIntroSeen(now: Date = new Date()): IntroState {
  const state: IntroState = {
    version: INTRO_VERSION,
    seenAt: now.toISOString(),
  };
  try {
    localStorage.setItem(INTRO_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/privacy errors
  }
  return state;
}
