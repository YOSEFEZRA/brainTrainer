import type { DifficultyId, GameSession } from '../types/game.ts';

/**
 * Pure Sudoku engine (Phase 11): generation with a guaranteed unique
 * solution, solving, validation, game state (placement, notes, hints,
 * mistakes) and statistics derived from stored sessions.
 *
 * A board is 81 numbers in row-major order; 0 means empty. The engine has
 * no UI or storage dependencies and randomness is injectable for tests.
 *
 * Generation: build a random complete grid, then remove cells in random
 * order, keeping a removal only while the puzzle still has exactly one
 * solution (counted with an MRV backtracking solver, capped at 2). If a
 * pass cannot reach the difficulty's givens range, regenerate from a new
 * complete grid. This keeps every puzzle genuine and uniquely solvable
 * without any precomputed puzzle bank.
 */

export type SudokuBoard = number[];

export const SUDOKU_SIZE = 9;
export const SUDOKU_CELLS = 81;
/** Hints available per puzzle. */
export const SUDOKU_MAX_HINTS = 3;

/**
 * Target givens per difficulty. Generation aims at the target and accepts
 * anything inside the range; the ranges keep the tiers honestly apart.
 */
export const SUDOKU_GIVENS: Record<
  DifficultyId,
  { target: number; min: number; max: number }
> = {
  easy: { target: 42, min: 38, max: 45 },
  medium: { target: 33, min: 30, max: 36 },
  hard: { target: 27, min: 24, max: 29 },
};

type Rng = () => number;

export function rowOf(index: number): number {
  return Math.floor(index / SUDOKU_SIZE);
}

export function colOf(index: number): number {
  return index % SUDOKU_SIZE;
}

export function boxOf(index: number): number {
  return Math.floor(rowOf(index) / 3) * 3 + Math.floor(colOf(index) / 3);
}

/** All cells sharing a row, column or 3×3 box with `index` (excluding it). */
export function peersOf(index: number): number[] {
  const row = rowOf(index);
  const col = colOf(index);
  const box = boxOf(index);
  const peers: number[] = [];
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    if (i === index) continue;
    if (rowOf(i) === row || colOf(i) === col || boxOf(i) === box) peers.push(i);
  }
  return peers;
}

const PEERS: number[][] = Array.from({ length: SUDOKU_CELLS }, (_, i) => peersOf(i));

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Candidate digits for an empty cell given the current board. */
export function candidatesFor(board: SudokuBoard, index: number): number[] {
  if (board[index] !== 0) return [];
  const used = new Set<number>();
  for (const peer of PEERS[index]) {
    if (board[peer] !== 0) used.add(board[peer]);
  }
  const candidates: number[] = [];
  for (let digit = 1; digit <= 9; digit += 1) {
    if (!used.has(digit)) candidates.push(digit);
  }
  return candidates;
}

/**
 * Indices whose digit duplicates another digit in the same row, column or
 * box. Empty cells never conflict.
 */
export function conflictingCells(board: SudokuBoard): Set<number> {
  const conflicts = new Set<number>();
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    if (board[i] === 0) continue;
    for (const peer of PEERS[i]) {
      if (board[peer] === board[i]) {
        conflicts.add(i);
        conflicts.add(peer);
      }
    }
  }
  return conflicts;
}

/** True when every cell is filled and no unit repeats a digit. */
export function isSolvedBoard(board: SudokuBoard): boolean {
  return board.every((value) => value >= 1 && value <= 9) && conflictingCells(board).size === 0;
}

/**
 * MRV backtracking search shared by the solver and the solution counter.
 * Picks the empty cell with the fewest candidates at every step, which
 * keeps uniqueness checks fast even on hard puzzles. Stops as soon as
 * `cap` solutions are found; returns how many were found and keeps the
 * first complete grid in `firstSolution` when provided.
 */
function search(
  board: SudokuBoard,
  cap: number,
  firstSolution: SudokuBoard | null,
): number {
  let bestIndex = -1;
  let bestCandidates: number[] | null = null;
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    if (board[i] !== 0) continue;
    const candidates = candidatesFor(board, i);
    if (candidates.length === 0) return 0;
    if (bestCandidates === null || candidates.length < bestCandidates.length) {
      bestIndex = i;
      bestCandidates = candidates;
      if (candidates.length === 1) break;
    }
  }
  if (bestIndex === -1 || bestCandidates === null) {
    // No empty cells: a solution only if the filled grid is consistent.
    if (!isSolvedBoard(board)) return 0;
    if (firstSolution) {
      for (let i = 0; i < SUDOKU_CELLS; i += 1) firstSolution[i] = board[i];
    }
    return 1;
  }
  let found = 0;
  for (const digit of bestCandidates) {
    board[bestIndex] = digit;
    found += search(board, cap - found, firstSolution);
    board[bestIndex] = 0;
    if (found >= cap) break;
  }
  return found;
}

/** Number of solutions, counted up to `cap` (default 2: enough for uniqueness). */
export function countSolutions(board: SudokuBoard, cap: number = 2): number {
  if (conflictingCells(board).size > 0) return 0;
  return search([...board], cap, null);
}

/** First solution of the puzzle, or null when it has none. */
export function solveSudoku(board: SudokuBoard): SudokuBoard | null {
  if (conflictingCells(board).size > 0) return null;
  const solution: SudokuBoard = new Array(SUDOKU_CELLS).fill(0);
  return search([...board], 1, solution) === 1 ? solution : null;
}

/** A random complete valid grid. */
export function generateSolution(rng: Rng = Math.random): SudokuBoard {
  const board: SudokuBoard = new Array(SUDOKU_CELLS).fill(0);
  const fill = (index: number): boolean => {
    if (index === SUDOKU_CELLS) return true;
    if (board[index] !== 0) return fill(index + 1);
    for (const digit of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)) {
      if (PEERS[index].some((peer) => board[peer] === digit)) continue;
      board[index] = digit;
      if (fill(index + 1)) return true;
      board[index] = 0;
    }
    return false;
  };
  fill(0);
  return board;
}

export interface SudokuPuzzle {
  difficulty: DifficultyId;
  /** The puzzle as presented: givens filled, the rest 0. */
  puzzle: SudokuBoard;
  /** The unique complete solution. Never shown to the player directly. */
  solution: SudokuBoard;
  givens: number;
}

/**
 * Generate a puzzle with exactly one solution and a givens count inside
 * the difficulty range. Removal passes that get stuck above the range are
 * discarded and retried from a fresh complete grid; in practice the first
 * pass almost always lands in range, so generation stays well under a
 * second on a phone.
 */
export function generatePuzzle(
  difficulty: DifficultyId,
  rng: Rng = Math.random,
): SudokuPuzzle {
  const range = SUDOKU_GIVENS[difficulty];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const solution = generateSolution(rng);
    const puzzle = [...solution];
    let givens = SUDOKU_CELLS;
    const order = shuffled(
      Array.from({ length: SUDOKU_CELLS }, (_, i) => i),
      rng,
    );
    for (const index of order) {
      if (givens <= range.target) break;
      const removed = puzzle[index];
      puzzle[index] = 0;
      if (countSolutions(puzzle, 2) === 1) {
        givens -= 1;
      } else {
        puzzle[index] = removed;
      }
    }
    if (givens >= range.min && givens <= range.max) {
      return { difficulty, puzzle, solution, givens };
    }
  }
  // Extremely defensive fallback: an easy puzzle is always reachable.
  // (Not expected to run; kept so generation can never hang the UI.)
  return generatePuzzle('easy', rng);
}

// --- Game state --------------------------------------------------------------

export interface SudokuState {
  difficulty: DifficultyId;
  /** Original givens (0 = not a given). Immutable during play. */
  givens: SudokuBoard;
  solution: SudokuBoard;
  /** Current board: givens plus the player's entries. */
  values: SudokuBoard;
  /** Pencil marks per cell (sorted unique digits), only on empty cells. */
  notes: number[][];
  /** Cells filled by a hint, for distinct styling. */
  hinted: boolean[];
  mistakes: number;
  hintsUsed: number;
  /** Correct entries placed by the player (hints excluded). */
  correctPlacements: number;
  /** True once the board equals the solution; victory fires exactly once. */
  completed: boolean;
}

export function createSudokuState(puzzle: SudokuPuzzle): SudokuState {
  return {
    difficulty: puzzle.difficulty,
    givens: [...puzzle.puzzle],
    solution: [...puzzle.solution],
    values: [...puzzle.puzzle],
    notes: Array.from({ length: SUDOKU_CELLS }, () => []),
    hinted: new Array(SUDOKU_CELLS).fill(false),
    mistakes: 0,
    hintsUsed: 0,
    correctPlacements: 0,
    completed: false,
  };
}

function withCompletion(state: SudokuState): SudokuState {
  if (state.completed) return state;
  const done = state.values.every((value, i) => value === state.solution[i]);
  return done ? { ...state, completed: true } : state;
}

/**
 * Place a digit. Givens are immutable and a completed puzzle accepts no
 * further input. A wrong digit stays on the board (shown as an error) and
 * counts one mistake; re-entering the same wrong digit does not recount.
 * A correct digit clears the cell's notes and removes the digit from peer
 * notes.
 */
export function placeDigit(state: SudokuState, index: number, digit: number): SudokuState {
  if (state.completed || state.givens[index] !== 0) return state;
  if (digit < 1 || digit > 9 || state.values[index] === digit) return state;
  const values = [...state.values];
  values[index] = digit;
  const notes = state.notes.map((cellNotes) => [...cellNotes]);
  notes[index] = [];
  const correct = digit === state.solution[index];
  if (correct) {
    for (const peer of PEERS[index]) {
      notes[peer] = notes[peer].filter((note) => note !== digit);
    }
  }
  return withCompletion({
    ...state,
    values,
    notes,
    mistakes: correct ? state.mistakes : state.mistakes + 1,
    correctPlacements: correct
      ? state.correctPlacements + 1
      : state.correctPlacements,
  });
}

/** Erase a player entry (and its notes). Givens cannot be erased. */
export function eraseCell(state: SudokuState, index: number): SudokuState {
  if (state.completed || state.givens[index] !== 0) return state;
  if (state.values[index] === 0 && state.notes[index].length === 0) return state;
  const values = [...state.values];
  values[index] = 0;
  const notes = state.notes.map((cellNotes) => [...cellNotes]);
  notes[index] = [];
  const hinted = [...state.hinted];
  hinted[index] = false;
  return { ...state, values, notes, hinted };
}

/** Toggle a pencil mark on an empty, non-given cell. */
export function toggleNote(state: SudokuState, index: number, digit: number): SudokuState {
  if (state.completed || state.givens[index] !== 0 || state.values[index] !== 0) {
    return state;
  }
  if (digit < 1 || digit > 9) return state;
  const notes = state.notes.map((cellNotes) => [...cellNotes]);
  notes[index] = notes[index].includes(digit)
    ? notes[index].filter((note) => note !== digit)
    : [...notes[index], digit].sort((a, b) => a - b);
  return { ...state, notes };
}

/**
 * Spend a hint: fills the correct digit into `index` when it is an empty
 * or wrong player cell, otherwise into the first such cell. Returns the
 * state unchanged when no hints remain or the puzzle is complete. The
 * hinted cell is marked so the UI can style it distinctly.
 */
export function useHint(state: SudokuState, index?: number): SudokuState {
  if (state.completed || state.hintsUsed >= SUDOKU_MAX_HINTS) return state;
  const needsHelp = (i: number) =>
    state.givens[i] === 0 && state.values[i] !== state.solution[i];
  const target =
    index !== undefined && needsHelp(index)
      ? index
      : state.values.findIndex((_, i) => needsHelp(i));
  if (target === -1) return state;
  const digit = state.solution[target];
  const values = [...state.values];
  values[target] = digit;
  const notes = state.notes.map((cellNotes) => [...cellNotes]);
  notes[target] = [];
  for (const peer of PEERS[target]) {
    notes[peer] = notes[peer].filter((note) => note !== digit);
  }
  const hinted = [...state.hinted];
  hinted[target] = true;
  return withCompletion({
    ...state,
    values,
    notes,
    hinted,
    hintsUsed: state.hintsUsed + 1,
  });
}

/** Restart the same puzzle from its givens (mistakes/hints reset). */
export function restartSudoku(state: SudokuState): SudokuState {
  return createSudokuState({
    difficulty: state.difficulty,
    puzzle: state.givens,
    solution: state.solution,
    givens: state.givens.filter((value) => value !== 0).length,
  });
}

/** Cells currently holding a wrong player entry. */
export function wrongCells(state: SudokuState): Set<number> {
  const wrong = new Set<number>();
  for (let i = 0; i < SUDOKU_CELLS; i += 1) {
    if (
      state.givens[i] === 0 &&
      state.values[i] !== 0 &&
      state.values[i] !== state.solution[i]
    ) {
      wrong.add(i);
    }
  }
  return wrong;
}

/** Empty cells remaining (correctly filled cells do not count). */
export function remainingCells(state: SudokuState): number {
  return state.values.filter((value, i) => value !== state.solution[i]).length;
}

/**
 * Score on the shared ~0–1000 scale: a difficulty base (harder puzzles
 * are worth more), minus a time penalty past a generous par, minus
 * mistakes and hints. Floored so finishing always counts.
 */
export function sudokuScore(input: {
  difficulty: DifficultyId;
  seconds: number;
  mistakes: number;
  hintsUsed: number;
}): number {
  const base: Record<DifficultyId, number> = { easy: 700, medium: 850, hard: 1000 };
  const parSeconds: Record<DifficultyId, number> = { easy: 300, medium: 600, hard: 900 };
  const timePenalty = Math.min(
    200,
    Math.max(0, input.seconds - parSeconds[input.difficulty]) / 10,
  );
  const raw =
    base[input.difficulty] - timePenalty - input.mistakes * 25 - input.hintsUsed * 40;
  return Math.max(50, Math.min(1000, Math.round(raw)));
}

/**
 * Placement accuracy for XP/achievements: correct player entries as a
 * share of correct + mistakes + hints. A flawless, hint-free solve is
 * 100; no entries at all is 0, never a fake 100.
 */
export function sudokuAccuracy(state: SudokuState): number {
  const outcomes = state.correctPlacements + state.mistakes + state.hintsUsed;
  if (outcomes === 0) return 0;
  return Math.round((state.correctPlacements / outcomes) * 100);
}

// --- Statistics from stored sessions ----------------------------------------

export interface SudokuHistoryEntry {
  difficulty: DifficultyId;
  seconds: number;
  mistakes: number;
  hintsUsed: number;
  score: number;
  playedAt: number;
}

export interface SudokuStats {
  completed: number;
  /** Best (fastest) completion seconds per difficulty, null when none. */
  bestSecondsByDifficulty: Record<DifficultyId, number | null>;
  averageSeconds: number;
  totalMistakes: number;
  averageHints: number;
  /** Most recent completions first. */
  history: SudokuHistoryEntry[];
}

/**
 * Sudoku statistics derived from the unified session history — no
 * separate storage. Only completed puzzles are recorded as sessions, so
 * every sudoku session counts as a completion.
 */
export function sudokuStats(sessions: readonly GameSession[]): SudokuStats {
  const mine = sessions
    .filter((session) => session.gameId === 'sudoku')
    .sort((a, b) => b.playedAt - a.playedAt);
  const history: SudokuHistoryEntry[] = mine.map((session) => ({
    difficulty: session.difficulty,
    seconds: session.metrics?.solveSeconds ?? session.durationSeconds,
    mistakes: session.metrics?.mistakes ?? 0,
    hintsUsed: session.metrics?.hintsUsed ?? 0,
    score: session.score,
    playedAt: session.playedAt,
  }));
  const best: Record<DifficultyId, number | null> = {
    easy: null,
    medium: null,
    hard: null,
  };
  for (const entry of history) {
    const current = best[entry.difficulty];
    if (current === null || entry.seconds < current) best[entry.difficulty] = entry.seconds;
  }
  const completed = history.length;
  return {
    completed,
    bestSecondsByDifficulty: best,
    averageSeconds:
      completed === 0
        ? 0
        : Math.round(history.reduce((sum, entry) => sum + entry.seconds, 0) / completed),
    totalMistakes: history.reduce((sum, entry) => sum + entry.mistakes, 0),
    averageHints:
      completed === 0
        ? 0
        : Math.round(
            (history.reduce((sum, entry) => sum + entry.hintsUsed, 0) / completed) * 10,
          ) / 10,
    history,
  };
}
