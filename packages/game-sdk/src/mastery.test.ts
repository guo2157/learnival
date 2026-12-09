import { describe, expect, it } from 'vitest';
import type { Level } from '@learnival/content';
import { evaluateMastery, median } from './mastery';
import type { Attempt } from './types';

function attempts(n: number, opts: { level: Level; correct: number; ms: number }): Attempt[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `a${i}`, profileId: 'p', gameId: 'g', skillId: 's', questionId: `q${i}`,
    level: opts.level, correct: i < opts.correct, ms: opts.ms, isRetry: false, at: i,
  }));
}

describe('evaluateMastery', () => {
  it('L3 10 题对 9 题、用时快 → mastered', () => {
    const r = evaluateMastery(attempts(10, { level: 3, correct: 9, ms: 3000 }), 6000);
    expect(r.status).toBe('mastered');
    expect(r.accuracy).toBeCloseTo(0.9);
    expect(r.medianMs).toBe(3000);
  });

  it('正确率够但太慢 → learning', () => {
    expect(evaluateMastery(attempts(10, { level: 3, correct: 9, ms: 9000 }), 6000).status).toBe('learning');
  });

  it('只在 L2 练习 → learning', () => {
    expect(evaluateMastery(attempts(10, { level: 2, correct: 10, ms: 2000 }), 6000).status).toBe('learning');
  });

  it('正确率不足 → learning', () => {
    expect(evaluateMastery(attempts(10, { level: 3, correct: 7, ms: 2000 }), 6000).status).toBe('learning');
  });

  it('空记录 → new', () => {
    expect(evaluateMastery([], 6000).status).toBe('new');
  });

  it('只看最高难度的最近 10 题', () => {
    const old = attempts(10, { level: 3, correct: 0, ms: 2000 });
    const recent = attempts(10, { level: 3, correct: 10, ms: 2000 }).map((a, i) => ({ ...a, id: `b${i}`, at: 100 + i }));
    expect(evaluateMastery([...old, ...recent], 6000).status).toBe('mastered');
  });
});

describe('median', () => {
  it('奇数和偶数个', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});
