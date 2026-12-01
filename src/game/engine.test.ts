import { describe, expect, it } from 'vitest';
import { getTilingGenerator } from '../tilings/registry';
import { chordTile, compute3BV, createGame, getNeighbors, revealTile, toggleMark } from './engine';
import { solveBoardProgress } from './solver';

function deterministicRng(seed = 1): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Minesweeper game engine', () => {
  const squareMesh = getTilingGenerator('square').generate({
    targetTileCount: 64,
    aspectRatio: 1,
  });

  it('places mines immediately in pure-random mode (default)', () => {
    const game = createGame(squareMesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'pure-random',
      mineCount: 10,
      rng: deterministicRng(7),
    });
    expect(game.minesPlaced).toBe(true);
    const totalMines = game.mines.reduce((acc, v) => acc + v, 0);
    expect(totalMines).toBe(10);

    // Clicking a known mine on click 1 triggers an immediate loss
    const firstMine = game.mines.findIndex((m) => m === 1);
    const after = revealTile(game, firstMine, 1000);
    expect(after.status).toBe('lost');
    expect(after.explodedTileId).toBe(firstMine);
  });

  it('guarantees first click is safe in safe-tile mode', () => {
    const game = createGame(squareMesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'safe-tile',
      mineCount: 15,
    });
    expect(game.minesPlaced).toBe(false);
    const after = revealTile(game, 20, 1000, deterministicRng(99));
    expect(after.minesPlaced).toBe(true);
    expect(after.mines[20]).toBe(0);
    expect(after.status).toBe('playing');
  });

  it('guarantees 0-mine opening cascade in safe-opening mode', () => {
    const p3Mesh = getTilingGenerator('penrose-p3').generate({
      targetTileCount: 100,
      aspectRatio: 1.5,
      seed: 12,
    });
    const game = createGame(p3Mesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'safe-opening',
      mineCount: 15,
    });
    const after = revealTile(game, 30, 1000, deterministicRng(5));
    expect(after.mines[30]).toBe(0);
    expect(after.adjacentMines[30]).toBe(0);
    // Flood-fill must reveal more than just the clicked tile
    expect(after.revealedCount).toBeGreaterThan(1);
    for (const nb of getNeighbors(p3Mesh, 30, 'vertex')) {
      expect(after.mines[nb]).toBe(0);
      expect(after.revealed[nb]).toBe(1);
    }
  });

  it('toggles flags with and without question marks', () => {
    let game = createGame(squareMesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'pure-random',
      mineCount: 10,
      rng: deterministicRng(1),
    });

    game = toggleMark(game, 0, false);
    expect(game.marks[0]).toBe('flag');
    expect(game.flagCount).toBe(1);

    game = toggleMark(game, 0, false);
    expect(game.marks[0]).toBe('none');
    expect(game.flagCount).toBe(0);

    game = toggleMark(game, 0, true);
    expect(game.marks[0]).toBe('flag');
    game = toggleMark(game, 0, true);
    expect(game.marks[0]).toBe('question');
    expect(game.flagCount).toBe(0);
    game = toggleMark(game, 0, true);
    expect(game.marks[0]).toBe('none');
  });

  it('supports chord reveal and detects win with auto-flagging', () => {
    let game = createGame(squareMesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'pure-random',
      mineCount: 8,
      rng: deterministicRng(42),
    });

    // Find a safe tile with > 0 adjacent mines
    const target = game.mines.findIndex((m, idx) => m === 0 && game.adjacentMines[idx] > 0);
    game = revealTile(game, target, 1000);
    expect(game.revealed[target]).toBe(1);

    // Flag all mine neighbors of target
    const nbs = getNeighbors(squareMesh, target, 'vertex');
    for (const nb of nbs) {
      if (game.mines[nb] === 1) {
        game = toggleMark(game, nb, false);
      }
    }

    // Chord should reveal all non-mine neighbors
    game = chordTile(game, target, 1500);
    for (const nb of nbs) {
      if (game.mines[nb] === 0) {
        expect(game.revealed[nb]).toBe(1);
      }
    }

    // Reveal all remaining safe tiles -> win
    for (let i = 0; i < squareMesh.tiles.length; i++) {
      if (game.mines[i] === 0 && game.revealed[i] === 0) {
        game = revealTile(game, i, 2000);
      }
    }
    expect(game.status).toBe('won');
    expect(game.flagCount).toBe(game.mineCount);
  });

  it('computes graph-generalized 3BV accurately on arbitrary tilings', () => {
    const hatMesh = getTilingGenerator('einstein-hat').generate({
      targetTileCount: 80,
      aspectRatio: 1.4,
      seed: 10,
    });
    const game = createGame(hatMesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'pure-random',
      mineCount: 12,
      rng: deterministicRng(10),
    });
    const bbbv = compute3BV(hatMesh, game.mines, game.adjacentMines, 'vertex');
    expect(bbbv).toBeGreaterThanOrEqual(1);
    expect(bbbv).toBeLessThanOrEqual(hatMesh.tiles.length - game.mineCount);
  });

  it('generates 100% logically solvable boards in no-guess mode on Penrose P3', () => {
    const p3Mesh = getTilingGenerator('penrose-p3').generate({
      targetTileCount: 80,
      aspectRatio: 1.4,
      seed: 19,
    });
    const game = createGame(p3Mesh, {
      adjacencyMode: 'vertex',
      firstClickMode: 'no-guess',
      mineCount: 10,
    });
    const after = revealTile(game, 25, 1000, deterministicRng(77));
    expect(after.minesPlaced).toBe(true);
    const check = solveBoardProgress(
      p3Mesh,
      after.mines,
      after.adjacentMines,
      'vertex',
      25,
      after.mineCount,
    );
    expect(check.solved).toBe(true);
  });
});
