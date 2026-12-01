import type { AdjacencyMode, TilingMesh } from '../tilings/types';

function neighborsOf(
  mesh: TilingMesh,
  tileId: number,
  adjacencyMode: AdjacencyMode,
): readonly number[] {
  const tile = mesh.tiles[tileId];
  return adjacencyMode === 'edge' ? tile.edgeNeighbors : tile.vertexNeighbors;
}

/**
 * Pure-deduction Minesweeper solver operating on any arbitrary tiling graph.
 * Uses single-cell rules, coupled-subset (pair difference) rules, and global
 * remaining-mine counting to verify whether a board is 100% solvable without guessing
 * starting from startTileId.
 */
export function solveBoardProgress(
  mesh: TilingMesh,
  mines: Uint8Array,
  adjacentMines: Uint8Array,
  adjacencyMode: AdjacencyMode,
  startTileId: number,
  mineCount: number,
): { readonly solved: boolean; readonly revealedSafe: number } {
  const n = mesh.tiles.length;
  const safeTotal = n - mineCount;
  if (mines[startTileId] === 1) {
    return { solved: false, revealedSafe: 0 };
  }

  const revealed = new Uint8Array(n);
  const flagged = new Uint8Array(n);
  let revealedSafe = 0;
  let flaggedCount = 0;

  const revealBfs = (seedId: number) => {
    if (revealed[seedId] === 1 || flagged[seedId] === 1 || mines[seedId] === 1) return;
    const q: number[] = [seedId];
    let head = 0;
    revealed[seedId] = 1;
    revealedSafe++;

    while (head < q.length) {
      const curr = q[head++];
      if (adjacentMines[curr] !== 0) continue;
      for (const nb of neighborsOf(mesh, curr, adjacencyMode)) {
        if (revealed[nb] === 0 && flagged[nb] === 0 && mines[nb] === 0) {
          revealed[nb] = 1;
          revealedSafe++;
          q.push(nb);
        }
      }
    }
  };

  revealBfs(startTileId);

  let progress = true;
  while (progress && revealedSafe < safeTotal) {
    progress = false;

    // Collect active frontier constraints: { unknowns, remainingMines }
    const constraints: { unknowns: number[]; remaining: number }[] = [];

    for (let i = 0; i < n; i++) {
      if (revealed[i] !== 1 || adjacentMines[i] === 0) continue;
      const nbs = neighborsOf(mesh, i, adjacencyMode);
      const unknowns: number[] = [];
      let flags = 0;
      for (const nb of nbs) {
        if (flagged[nb] === 1) flags++;
        else if (revealed[nb] === 0) unknowns.push(nb);
      }
      if (unknowns.length === 0) continue;

      const remaining = adjacentMines[i] - flags;
      if (remaining === 0) {
        for (const u of unknowns) {
          revealBfs(u);
        }
        progress = true;
      } else if (remaining === unknowns.length) {
        for (const u of unknowns) {
          if (flagged[u] === 0) {
            flagged[u] = 1;
            flaggedCount++;
            progress = true;
          }
        }
      } else {
        constraints.push({ unknowns, remaining });
      }
    }

    if (progress) continue;

    // Coupled-subset rule: if unknowns(A) is a proper subset of unknowns(B)
    // then diff = B \ A has exactly (remaining(B) - remaining(A)) mines.
    const cLen = constraints.length;
    for (let a = 0; a < cLen && !progress; a++) {
      const ca = constraints[a];
      const setA = new Set(ca.unknowns);
      for (let b = 0; b < cLen && !progress; b++) {
        if (a === b) continue;
        const cb = constraints[b];
        if (cb.unknowns.length <= ca.unknowns.length) continue;

        let isSubset = true;
        for (const u of ca.unknowns) {
          if (!cb.unknowns.includes(u)) {
            isSubset = false;
            break;
          }
        }
        if (!isSubset) continue;

        const diff = cb.unknowns.filter((u) => !setA.has(u));
        const remDiff = cb.remaining - ca.remaining;

        if (remDiff === 0) {
          for (const u of diff) revealBfs(u);
          progress = true;
        } else if (remDiff === diff.length) {
          for (const u of diff) {
            if (flagged[u] === 0) {
              flagged[u] = 1;
              flaggedCount++;
              progress = true;
            }
          }
        }
      }
    }

    if (progress) continue;

    // Global mine count deduction
    const remMines = mineCount - flaggedCount;
    const remUnknowns = n - revealedSafe - flaggedCount;
    if (remUnknowns > 0 && (remMines === 0 || remMines === remUnknowns)) {
      for (let i = 0; i < n; i++) {
        if (revealed[i] === 0 && flagged[i] === 0) {
          if (remMines === 0) {
            revealBfs(i);
          } else {
            flagged[i] = 1;
            flaggedCount++;
          }
          progress = true;
        }
      }
    }
  }

  return {
    solved: revealedSafe >= safeTotal,
    revealedSafe,
  };
}
