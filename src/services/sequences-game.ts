import type { DifficultyId } from '../types/game';
import { shuffle } from './memory-game.ts';

/**
 * Pure Number Sequences logic (Phase 2): question generation with a known
 * rule, four unique options and a Hebrew explanation. Randomness is
 * injectable so unit tests can seed it and verify invariants at scale.
 */

export const SEQUENCE_QUESTION_COUNT: Record<DifficultyId, number> = {
  easy: 8,
  medium: 10,
  hard: 10,
};

export interface SequenceQuestion {
  /** The displayed sequence; exactly one entry is null (the missing term). */
  sequence: (number | null)[];
  answer: number;
  /** Four unique options, shuffled, always containing the answer. */
  options: number[];
  patternHe: string;
  explanationHe: string;
}

type Rng = () => number;

function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

interface Pattern {
  values: number[];
  patternHe: string;
  explanationHe: string;
}

function arithmetic(rng: Rng, sign: 1 | -1): Pattern {
  const step = randInt(rng, 2, 9);
  const length = 6;
  const start = sign === 1 ? randInt(rng, 2, 30) : step * length + randInt(rng, 5, 40);
  const values = Array.from({ length }, (_, i) => start + sign * step * i);
  return {
    values,
    patternHe: sign === 1 ? 'חיבור קבוע' : 'חיסור קבוע',
    explanationHe:
      sign === 1 ? `כל איבר גדל ב־${step} מהקודם.` : `כל איבר קטן ב־${step} מהקודם.`,
  };
}

function geometric(rng: Rng): Pattern {
  const ratio = pick(rng, [2, 2, 3]);
  const start = ratio === 2 ? randInt(rng, 2, 6) : randInt(rng, 1, 3);
  const values = Array.from({ length: 5 }, (_, i) => start * ratio ** i);
  return {
    values,
    patternHe: 'כפל קבוע',
    explanationHe: `כל איבר הוא הקודם כפול ${ratio}.`,
  };
}

function squares(rng: Rng, offset: number): Pattern {
  const start = randInt(rng, 2, 6);
  const values = Array.from({ length: 5 }, (_, i) => (start + i) ** 2 + offset);
  return {
    values,
    patternHe: offset === 0 ? 'ריבועים' : 'ריבועים ועוד קבוע',
    explanationHe:
      offset === 0
        ? `אלה ריבועים של מספרים עוקבים: ${start}², ${start + 1}², ${start + 2}²…`
        : `כל איבר הוא ריבוע של מספר עוקב ועוד ${offset}.`,
  };
}

function multiplyAdd(rng: Rng): Pattern {
  const add = randInt(rng, 1, 9);
  const start = randInt(rng, 1, 6);
  const values = [start];
  for (let i = 1; i < 5; i += 1) values.push(values[i - 1] * 2 + add);
  return {
    values,
    patternHe: 'כפל וחיבור',
    explanationHe: `כל איבר הוא הקודם כפול 2 ועוד ${add}.`,
  };
}

function alternatingSteps(rng: Rng): Pattern {
  const first = randInt(rng, 3, 9);
  let second = randInt(rng, 2, 12);
  if (second === first) second += 3;
  const start = randInt(rng, 2, 20);
  const values = [start];
  for (let i = 1; i < 6; i += 1) values.push(values[i - 1] + (i % 2 === 1 ? first : second));
  return {
    values,
    patternHe: 'צעדים לסירוגין',
    explanationHe: `הצעדים מתחלפים: ועוד ${first}, ועוד ${second}, ועוד ${first}…`,
  };
}

function fibonacciLike(rng: Rng): Pattern {
  const a = randInt(rng, 1, 6);
  const b = randInt(rng, 2, 9);
  const values = [a, b];
  for (let i = 2; i < 6; i += 1) values.push(values[i - 1] + values[i - 2]);
  return {
    values,
    patternHe: 'סכום שני הקודמים',
    explanationHe: 'כל איבר הוא סכום שני האיברים שלפניו.',
  };
}

function interleaved(rng: Rng): Pattern {
  const stepA = randInt(rng, 3, 8);
  const stepB = randInt(rng, 4, 11);
  const startA = randInt(rng, 2, 15);
  const startB = randInt(rng, 20, 45);
  const values: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    values.push(startA + stepA * i);
    values.push(startB + stepB * i);
  }
  return {
    values,
    patternHe: 'שתי סדרות משולבות',
    explanationHe: `שתי סדרות לסירוגין: אחת גדלה ב־${stepA} והשנייה ב־${stepB}.`,
  };
}

function growingDifferences(rng: Rng): Pattern {
  const start = randInt(rng, 2, 12);
  let diff = randInt(rng, 2, 6);
  const growth = randInt(rng, 2, 4);
  const values = [start];
  for (let i = 1; i < 6; i += 1) {
    values.push(values[i - 1] + diff);
    diff += growth;
  }
  return {
    values,
    patternHe: 'הפרשים גדלים',
    explanationHe: `ההפרש בין איברים עוקבים גדל בכל פעם ב־${growth}.`,
  };
}

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61];

function primes(rng: Rng): Pattern {
  const startIndex = randInt(rng, 0, PRIMES.length - 6);
  return {
    values: PRIMES.slice(startIndex, startIndex + 6),
    patternHe: 'מספרים ראשוניים',
    explanationHe: 'אלה מספרים ראשוניים עוקבים.',
  };
}

function increasingMultiplier(rng: Rng): Pattern {
  const start = randInt(rng, 1, 3);
  const values = [start];
  for (let multiplier = 2; multiplier <= 5; multiplier += 1) {
    values.push(values[values.length - 1] * multiplier);
  }
  return {
    values,
    patternHe: 'כפל גדל',
    explanationHe: 'כופלים ב־2, אחר כך ב־3, אחר כך ב־4…',
  };
}

function cubes(rng: Rng): Pattern {
  const start = randInt(rng, 1, 3);
  const values = Array.from({ length: 5 }, (_, i) => (start + i) ** 3);
  return {
    values,
    patternHe: 'חזקות שלישיות',
    explanationHe: `אלה חזקות שלישיות של מספרים עוקבים: ${start}³, ${start + 1}³…`,
  };
}

const PATTERN_BUILDERS: Record<DifficultyId, ((rng: Rng) => Pattern)[]> = {
  easy: [
    (rng) => arithmetic(rng, 1),
    (rng) => arithmetic(rng, -1),
    geometric,
    (rng) => squares(rng, 0),
  ],
  medium: [
    multiplyAdd,
    alternatingSteps,
    fibonacciLike,
    (rng) => squares(rng, randInt(rng, 1, 5)),
    (rng) => arithmetic(rng, 1),
    geometric,
  ],
  hard: [interleaved, growingDifferences, primes, increasingMultiplier, cubes, fibonacciLike],
};

function buildOptions(answer: number, rng: Rng): number[] {
  const deltas = shuffle([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20], rng);
  const options = new Set<number>([answer]);
  for (const delta of deltas) {
    if (options.size >= 4) break;
    const candidate = rng() < 0.5 ? answer + delta : answer - delta;
    if (candidate > 0) options.add(candidate);
  }
  let extra = answer + 25;
  while (options.size < 4) {
    options.add(extra);
    extra += 7;
  }
  return shuffle([...options], rng);
}

export function generateSequenceQuestion(
  difficulty: DifficultyId,
  rng: Rng = Math.random,
): SequenceQuestion {
  const pattern = pick(rng, PATTERN_BUILDERS[difficulty])(rng);
  // Hide a term from the third position on, so the rule is inferable
  // from at least two visible terms before the gap.
  const missingIndex = randInt(rng, 2, pattern.values.length - 1);
  const answer = pattern.values[missingIndex];
  const sequence = pattern.values.map((value, index) =>
    index === missingIndex ? null : value,
  );
  return {
    sequence,
    answer,
    options: buildOptions(answer, rng),
    patternHe: pattern.patternHe,
    explanationHe: pattern.explanationHe,
  };
}

/** A full session of questions, avoiding exact repeats where possible. */
export function generateSequenceSession(
  difficulty: DifficultyId,
  rng: Rng = Math.random,
): SequenceQuestion[] {
  const count = SEQUENCE_QUESTION_COUNT[difficulty];
  const questions: SequenceQuestion[] = [];
  const seen = new Set<string>();
  let attempts = 0;
  while (questions.length < count && attempts < count * 30) {
    attempts += 1;
    const question = generateSequenceQuestion(difficulty, rng);
    const key = question.sequence.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push(question);
  }
  while (questions.length < count) {
    questions.push(generateSequenceQuestion(difficulty, rng));
  }
  return questions;
}

/**
 * Points for one question: 100 for a correct answer plus a speed bonus of
 * up to 50 that decays by 5 per second. Wrong answers score 0.
 */
export function sequenceQuestionScore(correct: boolean, seconds: number): number {
  if (!correct) return 0;
  const bonus = Math.max(0, 50 - 5 * Math.floor(Math.max(0, seconds)));
  return 100 + bonus;
}
