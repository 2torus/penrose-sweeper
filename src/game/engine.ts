import type { AdjacencyMode, TilingMesh } from '../tilings/types';
import { solveBoardProgress } from './solver';
import type { FirstClickMode, GameState, MarkState } from './types';

export function getNeighbors(
  mesh: TilingMesh,
  tileId: number,
  adjacencyMode: AdjacencyMode,
): readonly number[] {
  const tile = mesh.tiles[tileId];
  return adjacencyMode === 'edge' ? tile.edgeNeighbors : tile.vertexNeighbors;
}

/**
 * Computes graph-generalized 3BV (Bechtel's Board Benchmark Value):
 * minimum number of left-clicks required to clear the board without flags
 * = (# of connected 0-opening components) + (# of non-zero safe tiles not adjacent to any 0-tile).
 */
export function compute3BV(
  mesh: TilingMesh,
  mines: Uint8Array,
  adjacentMines: Uint8Array,
  adjacencyMode: AdjacencyMode,
): number {
  const n = mesh.tiles.length;
  const covered = new Uint8Array(n);
  let bbbv = 0;

  // 1. Flood-fill each connected component of 0-mine safe tiles and mark its border
  for (let i = 0; i < n; i++) {
    if (mines[i] === 1 || adjacentMines[i] !== 0 || covered[i] === 1) continue;
    bbbv++;
    const queue: number[] = [i];
    let head = 0;
    covered[i] = 1;

    while (head < queue.length) {
      const curr = queue[head++];
      const nbs = getNeighbors(mesh, curr, adjacencyMode);
      for (const nb of nbs) {
        if (mines[nb] === 1 || covered[nb] === 1) continue;
        covered[nb] = 1;
        if (adjacentMines[nb] === 0) {
          queue.push(nb);
        }
      }
    }
  }

  // 2. Count all remaining uncovered safe tiles (isolated numbers)
  for (let i = 0; i < n; i++) {
    if (mines[i] === 0 && covered[i] === 0) {
      bbbv++;
    }
  }

  return bbbv;
}

function computeAdjacentMines(
  mesh: TilingMesh,
  mines: Uint8Array,
  adjacencyMode: AdjacencyMode,
): Uint8Array {
  const n = mesh.tiles.length;
  const counts = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (mines[i] === 0) continue;
    const neighbors = getNeighbors(mesh, i, adjacencyMode);
    for (const nb of neighbors) {
      counts[nb]++;
    }
  }
  return counts;
}

function placeMines(
  mesh: TilingMesh,
  mineCount: number,
  excludedIds: ReadonlySet<number>,
  rng: () => number,
): Uint8Array {
  const n = mesh.tiles.length;
  const candidates: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!excludedIds.has(i)) candidates.push(i);
  }

  // Fisher-Yates shuffle on candidates
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const mines = new Uint8Array(n);
  const actualCount = Math.min(mineCount, candidates.length);
  for (let i = 0; i < actualCount; i++) {
    mines[candidates[i]] = 1;
  }
  return mines;
}

export interface CreateGameOptions {
  readonly adjacencyMode: AdjacencyMode;
  readonly firstClickMode: FirstClickMode;
  readonly mineCount: number;
  readonly rng?: () => number;
}

export function createGame(mesh: TilingMesh, options: CreateGameOptions): GameState {
  const n = mesh.tiles.length;
  const clampedMines = Math.max(1, Math.min(options.mineCount, Math.max(1, n - 1)));
  const rng = options.rng ?? Math.random;

  let mines: Uint8Array;
  let adjacentMines: Uint8Array;
  let minesPlaced = false;

  if (options.firstClickMode === 'pure-random') {
    mines = placeMines(mesh, clampedMines, new Set(), rng);
    adjacentMines = computeAdjacentMines(mesh, mines, options.adjacencyMode);
    minesPlaced = true;
  } else {
    mines = new Uint8Array(n);
    adjacentMines = new Uint8Array(n);
  }

  return {
    mesh,
    adjacencyMode: options.adjacencyMode,
    firstClickMode: options.firstClickMode,
    mineCount: clampedMines,
    minesPlaced,
    mines,
    adjacentMines,
    revealed: new Uint8Array(n),
    marks: new Array<MarkState>(n).fill('none'),
    status: 'ready',
    explodedTileId: null,
    revealedCount: 0,
    flagCount: 0,
    startedAtMs: null,
    endedAtMs: null,
  };
}

function finalizeWinOrContinue(
  state: GameState,
  revealed: Uint8Array,
  revealedCount: number,
  marks: MarkState[],
  flagCount: number,
  mines: Uint8Array,
  adjacentMines: Uint8Array,
  minesPlaced: boolean,
  startedAtMs: number,
  nowMs: number,
): GameState {
  const safeTotal = state.mesh.tiles.length - state.mineCount;
  if (revealedCount >= safeTotal) {
    // Auto-flag all remaining unflagged mines on win
    let nextFlags = flagCount;
    for (let i = 0; i < mines.length; i++) {
      if (mines[i] === 1 && marks[i] !== 'flag') {
        marks[i] = 'flag';
        nextFlags++;
      }
    }
    return {
      ...state,
      mines,
      adjacentMines,
      minesPlaced,
      revealed,
      revealedCount,
      marks,
      flagCount: nextFlags,
      status: 'won',
      startedAtMs,
      endedAtMs: nowMs,
    };
  }

  return {
    ...state,
    mines,
    adjacentMines,
    minesPlaced,
    revealed,
    revealedCount,
    marks,
    flagCount,
    status: 'playing',
    startedAtMs,
    endedAtMs: null,
  };
}

export function revealTile(
  state: GameState,
  tileId: number,
  nowMs = Date.now(),
  rng: () => number = Math.random,
): GameState {
  if (state.status === 'won' || state.status === 'lost') return state;
  if (tileId < 0 || tileId >= state.mesh.tiles.length) return state;
  if (state.revealed[tileId] === 1) return state;
  if (state.marks[tileId] === 'flag') return state;

  const startedAtMs = state.startedAtMs ?? nowMs;
  let mines = state.mines;
  let adjacentMines = state.adjacentMines;
  let minesPlaced = state.minesPlaced;

  if (!minesPlaced) {
    const excluded = new Set<number>([tileId]);
    if (state.firstClickMode === 'safe-opening' || state.firstClickMode === 'no-guess') {
      const nbs = getNeighbors(state.mesh, tileId, state.adjacencyMode);
      // Only exclude neighbors if enough tiles remain for mines
      if (state.mesh.tiles.length - (1 + nbs.length) >= state.mineCount) {
        for (const nb of nbs) excluded.add(nb);
      }
    }

    if (state.firstClickMode === 'no-guess') {
      // Try up to 60 safe-opening layouts to find a 100% pure-deduction solvable board
      let bestMines: Uint8Array | null = null;
      let bestAdj: Uint8Array | null = null;
      let bestProgress = -1;

      for (let attempt = 0; attempt < 60; attempt++) {
        const candMines = placeMines(state.mesh, state.mineCount, excluded, rng);
        const candAdj = computeAdjacentMines(state.mesh, candMines, state.adjacencyMode);
        const res = solveBoardProgress(
          state.mesh,
          candMines,
          candAdj,
          state.adjacencyMode,
          tileId,
          state.mineCount,
        );
        if (res.solved) {
          bestMines = candMines;
          bestAdj = candAdj;
          break;
        }
        if (res.revealedSafe > bestProgress) {
          bestProgress = res.revealedSafe;
          bestMines = candMines;
          bestAdj = candAdj;
        }
      }
      mines = bestMines!;
      adjacentMines = bestAdj!;
    } else {
      mines = placeMines(state.mesh, state.mineCount, excluded, rng);
      adjacentMines = computeAdjacentMines(state.mesh, mines, state.adjacencyMode);
    }
    minesPlaced = true;
  }

  const revealed = new Uint8Array(state.revealed);
  const marks = [...state.marks];
  let flagCount = state.flagCount;
  let revealedCount = state.revealedCount;

  // Hit a mine -> loss
  if (mines[tileId] === 1) {
    revealed[tileId] = 1;
    return {
      ...state,
      mines,
      adjacentMines,
      minesPlaced,
      revealed,
      marks,
      flagCount,
      revealedCount,
      status: 'lost',
      explodedTileId: tileId,
      startedAtMs,
      endedAtMs: nowMs,
    };
  }

  // BFS flood-fill starting from tileId
  const queue: number[] = [tileId];
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    if (revealed[curr] === 1) continue;
    if (marks[curr] === 'flag') continue;

    revealed[curr] = 1;
    revealedCount++;
    if (marks[curr] === 'question') {
      marks[curr] = 'none';
    }

    if (adjacentMines[curr] === 0) {
      const nbs = getNeighbors(state.mesh, curr, state.adjacencyMode);
      for (const nb of nbs) {
        if (revealed[nb] === 0 && marks[nb] !== 'flag' && mines[nb] === 0) {
          queue.push(nb);
        }
      }
    }
  }

  return finalizeWinOrContinue(
    state,
    revealed,
    revealedCount,
    marks,
    flagCount,
    mines,
    adjacentMines,
    minesPlaced,
    startedAtMs,
    nowMs,
  );
}

export function toggleMark(
  state: GameState,
  tileId: number,
  allowQuestionMarks: boolean,
): GameState {
  if (state.status === 'won' || state.status === 'lost') return state;
  if (tileId < 0 || tileId >= state.mesh.tiles.length) return state;
  if (state.revealed[tileId] === 1) return state;

  const marks = [...state.marks];
  const current = marks[tileId];
  let flagCount = state.flagCount;

  let next: MarkState;
  if (current === 'none') {
    next = 'flag';
    flagCount++;
  } else if (current === 'flag') {
    next = allowQuestionMarks ? 'question' : 'none';
    flagCount--;
  } else {
    next = 'none';
  }

  marks[tileId] = next;
  return {
    ...state,
    marks,
    flagCount,
  };
}

export function chordTile(
  state: GameState,
  tileId: number,
  nowMs = Date.now(),
): GameState {
  if (state.status !== 'playing') return state;
  if (tileId < 0 || tileId >= state.mesh.tiles.length) return state;
  if (state.revealed[tileId] === 0) return state;

  const needed = state.adjacentMines[tileId];
  if (needed === 0) return state;

  const nbs = getNeighbors(state.mesh, tileId, state.adjacencyMode);
  let flaggedNeighbors = 0;
  for (const nb of nbs) {
    if (state.marks[nb] === 'flag') flaggedNeighbors++;
  }

  if (flaggedNeighbors !== needed) return state;

  let current = state;
  for (const nb of nbs) {
    if (current.revealed[nb] === 0 && current.marks[nb] !== 'flag') {
      current = revealTile(current, nb, nowMs);
      if (current.status === 'lost' || current.status === 'won') {
        break;
      }
    }
  }
  return current;
}
