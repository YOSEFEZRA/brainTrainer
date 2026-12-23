import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  SUDOKU_GIVENS,
  SUDOKU_MAX_HINTS,
  conflictingCells,
  countSolutions,
  createSudokuState,
  eraseCell,
  generatePuzzle,
  isSolvedBoard,
  placeDigit,
  remainingCells,
  restartSudoku,
  solveSudoku,
  sudokuAccuracy,
  sudokuScore,
  sudokuStats,
  toggleNote,
  useHint,
  wrongCells,
} from '../src/services/sudoku-game.ts';

// Deterministic RNG so generation tests are stable.
function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('generated puzzles are valid with exactly one solution at every difficulty', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 5; seed += 1) {
      const { puzzle, solution, givens } = generatePuzzle(
        difficulty,
        seededRng(seed * 7919),
      );
      assert.equal(countSolutions(puzzle, 2), 1, `${difficulty} seed ${seed} unique`);
      assert.deepEqual(solveSudoku(puzzle), solution);
      assert.equal(isSolvedBoard(solution), true);
      const range = SUDOKU_GIVENS[difficulty];
      assert.ok(
        givens >= range.min && givens <= range.max,
        `${difficulty} givens ${givens} in ${range.min}-${range.max}`,
      );
      assert.equal(puzzle.filter((v) => v !== 0).length, givens);
      // Every given matches the solution.
      puzzle.forEach((value, i) => {
        if (value !== 0) assert.equal(value, solution[i]);
      });
    }
  }
});

test('generation is fast enough for a phone', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const started = Date.now();
    generatePuzzle(difficulty);
    const ms = Date.now() - started;
    assert.ok(ms < 2000, `${difficulty} generated in ${ms}ms`);
  }
});

test('solver rejects conflicting and unsolvable boards', () => {
  const conflict = new Array(81).fill(0);
  conflict[0] = 5;
  conflict[1] = 5;
  assert.equal(conflictingCells(conflict).size, 2);
  assert.equal(countSolutions(conflict), 0);
  assert.equal(solveSudoku(conflict), null);
  // Empty board has many solutions; the counter caps at 2.
  assert.equal(countSolutions(new Array(81).fill(0), 2), 2);
});

test('givens are immutable for placement, erase, notes and hints', () => {
  const puzzle = generatePuzzle('easy', seededRng(42));
  const state = createSudokuState(puzzle);
  const givenIndex = puzzle.puzzle.findIndex((v) => v !== 0);
  const other = (puzzle.puzzle[givenIndex] % 9) + 1;
  assert.equal(placeDigit(state, givenIndex, other), state);
  assert.equal(eraseCell(state, givenIndex), state);
  assert.equal(toggleNote(state, givenIndex, other), state);
  const hinted = useHint(state, givenIndex);
  assert.equal(hinted.values[givenIndex], puzzle.puzzle[givenIndex]);
});

test('wrong digit counts one mistake, stays visible, and can be corrected', () => {
  const puzzle = generatePuzzle('easy', seededRng(7));
  let state = createSudokuState(puzzle);
  const empty = puzzle.puzzle.findIndex((v) => v === 0);
  const wrongDigit = (puzzle.solution[empty] % 9) + 1;
  state = placeDigit(state, empty, wrongDigit);
  assert.equal(state.mistakes, 1);
  assert.equal(state.values[empty], wrongDigit);
  assert.ok(wrongCells(state).has(empty));
  // Re-entering the same wrong digit does not recount.
  state = placeDigit(state, empty, wrongDigit);
  assert.equal(state.mistakes, 1);
  // Correcting it works and clears the error.
  state = placeDigit(state, empty, puzzle.solution[empty]);
  assert.equal(state.mistakes, 1);
  assert.equal(wrongCells(state).size, 0);
  assert.equal(state.correctPlacements, 1);
  // Erase removes a player entry.
  state = eraseCell(state, empty);
  assert.equal(state.values[empty], 0);
});

test('notes toggle, sort, and clear when a digit is placed', () => {
  const puzzle = generatePuzzle('easy', seededRng(11));
  let state = createSudokuState(puzzle);
  const empty = puzzle.puzzle.findIndex((v) => v === 0);
  state = toggleNote(state, empty, 7);
  state = toggleNote(state, empty, 3);
  assert.deepEqual(state.notes[empty], [3, 7]);
  state = toggleNote(state, empty, 7);
  assert.deepEqual(state.notes[empty], [3]);
  state = placeDigit(state, empty, puzzle.solution[empty]);
  assert.deepEqual(state.notes[empty], []);
  // Notes cannot go on a filled cell.
  const after = toggleNote(state, empty, 1);
  assert.deepEqual(after.notes[empty], []);
});

test('correct placement removes the digit from peer notes', () => {
  const puzzle = generatePuzzle('easy', seededRng(13));
  let state = createSudokuState(puzzle);
  const empty = puzzle.puzzle.findIndex((v) => v === 0);
  const row = Math.floor(empty / 9);
  const peer = puzzle.puzzle.findIndex(
    (v, i) => v === 0 && Math.floor(i / 9) === row && i !== empty,
  );
  assert.ok(peer !== -1);
  state = toggleNote(state, peer, puzzle.solution[empty]);
  state = placeDigit(state, empty, puzzle.solution[empty]);
  assert.ok(!state.notes[peer].includes(puzzle.solution[empty]));
});

test('hints are limited and fill the correct digit', () => {
  const puzzle = generatePuzzle('medium', seededRng(17));
  let state = createSudokuState(puzzle);
  for (let i = 0; i < SUDOKU_MAX_HINTS; i += 1) {
    const before = remainingCells(state);
    state = useHint(state);
    assert.equal(state.hintsUsed, i + 1);
    assert.equal(remainingCells(state), before - 1);
  }
  const exhausted = useHint(state);
  assert.equal(exhausted, state);
  assert.equal(state.hinted.filter(Boolean).length, SUDOKU_MAX_HINTS);
});

test('victory triggers exactly once and locks the board', () => {
  const puzzle = generatePuzzle('easy', seededRng(19));
  let state = createSudokuState(puzzle);
  puzzle.puzzle.forEach((value, i) => {
    if (value === 0) state = placeDigit(state, i, puzzle.solution[i]);
  });
  assert.equal(state.completed, true);
  assert.equal(remainingCells(state), 0);
  // Further input is a no-op: victory cannot re-fire or be undone.
  const anyCell = puzzle.puzzle.findIndex((v) => v === 0);
  assert.equal(placeDigit(state, anyCell, 1), state);
  assert.equal(eraseCell(state, anyCell), state);
  assert.equal(useHint(state), state);
});

test('restart returns to the givens with counters reset', () => {
  const puzzle = generatePuzzle('easy', seededRng(23));
  let state = createSudokuState(puzzle);
  const empty = puzzle.puzzle.findIndex((v) => v === 0);
  state = placeDigit(state, empty, (puzzle.solution[empty] % 9) + 1);
  state = useHint(state);
  const fresh = restartSudoku(state);
  assert.deepEqual(fresh.values, puzzle.puzzle);
  assert.equal(fresh.mistakes, 0);
  assert.equal(fresh.hintsUsed, 0);
  assert.equal(fresh.completed, false);
});

test('score rewards difficulty and penalizes time, mistakes and hints', () => {
  const clean = sudokuScore({ difficulty: 'easy', seconds: 240, mistakes: 0, hintsUsed: 0 });
  const sloppy = sudokuScore({ difficulty: 'easy', seconds: 240, mistakes: 4, hintsUsed: 2 });
  const hard = sudokuScore({ difficulty: 'hard', seconds: 240, mistakes: 0, hintsUsed: 0 });
  const slow = sudokuScore({ difficulty: 'easy', seconds: 3600, mistakes: 0, hintsUsed: 0 });
  assert.ok(clean > sloppy);
  assert.ok(hard > clean);
  assert.ok(clean > slow);
  assert.ok(sloppy >= 50 && hard <= 1000);
});

test('accuracy counts correct placements against mistakes and hints', () => {
  const puzzle = generatePuzzle('easy', seededRng(29));
  let state = createSudokuState(puzzle);
  assert.equal(sudokuAccuracy(state), 0);
  const empties = puzzle.puzzle
    .map((v, i) => (v === 0 ? i : -1))
    .filter((i) => i !== -1);
  state = placeDigit(state, empties[0], puzzle.solution[empties[0]]);
  state = placeDigit(state, empties[1], (puzzle.solution[empties[1]] % 9) + 1);
  assert.equal(sudokuAccuracy(state), 50);
});

test('statistics derive from stored sessions only', () => {
  const session = (overrides) => ({
    id: Math.random(),
    gameId: 'sudoku',
    difficulty: 'easy',
    score: 700,
    headlineHe: '',
    detailHe: '',
    durationSeconds: 300,
    playedAt: 1000,
    metrics: { solveSeconds: 300, mistakes: 2, hintsUsed: 1 },
    ...overrides,
  });
  const stats = sudokuStats([
    session({ playedAt: 3000, metrics: { solveSeconds: 240, mistakes: 1, hintsUsed: 0 } }),
    session({
      playedAt: 2000,
      difficulty: 'hard',
      metrics: { solveSeconds: 900, mistakes: 5, hintsUsed: 3 },
    }),
    session({ playedAt: 1000, metrics: { solveSeconds: 360, mistakes: 3, hintsUsed: 2 } }),
    session({ gameId: 'stroop', metrics: { accuracyPercent: 90 } }),
  ]);
  assert.equal(stats.completed, 3);
  assert.equal(stats.bestSecondsByDifficulty.easy, 240);
  assert.equal(stats.bestSecondsByDifficulty.medium, null);
  assert.equal(stats.bestSecondsByDifficulty.hard, 900);
  assert.equal(stats.averageSeconds, 500);
  assert.equal(stats.totalMistakes, 9);
  assert.equal(stats.averageHints, 1.7);
  assert.equal(stats.history[0].seconds, 240); // newest first
  assert.equal(sudokuStats([]).completed, 0);
});
