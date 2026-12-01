import type { AdjacencyMode, TilingMesh } from '../tilings/types';

export type DifficultyPreset = 'beginner' | 'intermediate' | 'expert';
export type DifficultyId = DifficultyPreset | 'custom';
export type FirstClickMode = 'pure-random' | 'safe-tile' | 'safe-opening' | 'no-guess';
export type GameStatus = 'ready' | 'playing' | 'won' | 'lost';
export type MarkState = 'none' | 'flag' | 'question';

export interface DifficultySpec {
  readonly id: DifficultyPreset;
  readonly label: string;
  readonly targetTileCount: number;
  readonly mineDensity: number;
  readonly aspectRatio: number;
}

export const DIFFICULTY_PRESETS: readonly DifficultySpec[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    targetTileCount: 80,
    mineDensity: 0.14,
    aspectRatio: 1.4,
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    targetTileCount: 200,
    mineDensity: 0.17,
    aspectRatio: 1.5,
  },
  {
    id: 'expert',
    label: 'Expert',
    targetTileCount: 420,
    mineDensity: 0.2,
    aspectRatio: 1.65,
  },
];

export function getDifficultySpec(id: DifficultyPreset): DifficultySpec {
  const found = DIFFICULTY_PRESETS.find((d) => d.id === id);
  if (!found) throw new Error(`Unknown difficulty: ${id}`);
  return found;
}

export interface GameState {
  readonly mesh: TilingMesh;
  readonly adjacencyMode: AdjacencyMode;
  readonly firstClickMode: FirstClickMode;
  readonly mineCount: number;
  readonly minesPlaced: boolean;
  readonly mines: Uint8Array;
  readonly adjacentMines: Uint8Array;
  readonly revealed: Uint8Array;
  readonly marks: readonly MarkState[];
  readonly status: GameStatus;
  readonly explodedTileId: number | null;
  readonly revealedCount: number;
  readonly flagCount: number;
  readonly startedAtMs: number | null;
  readonly endedAtMs: number | null;
}
