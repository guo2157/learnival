// 纯函数：不得引入 Dexie 或任何浏览器全局对象
import { MAX_LEVEL } from '@learnival/content';
import type { Attempt, MasteryStatus } from './types';

export const MASTERY_WINDOW = 10;
export const MASTERY_ACCURACY = 0.8;

export function median(nums: readonly number[]): number | null {
  if (nums.length === 0) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface MasteryEvaluation {
  status: MasteryStatus;
  accuracy: number;
  medianMs: number | null;
  /** 参与计算的样本数 */
  sample: number;
}

/**
 * 正确率 + 答题速度：
 * 最高难度下最近 10 题正确率 ≥ 80%，且答对题的中位用时 ≤ targetMs → mastered。
 * 用中位数而非平均数，避免孩子走神造成的极端值。
 */
export function evaluateMastery(attempts: readonly Attempt[], targetMs: number): MasteryEvaluation {
  if (attempts.length === 0) return { status: 'new', accuracy: 0, medianMs: null, sample: 0 };
  const sorted = [...attempts].sort((a, b) => a.at - b.at);
  const top = sorted.filter((a) => a.level === MAX_LEVEL).slice(-MASTERY_WINDOW);
  const window = top.length > 0 ? top : sorted.slice(-MASTERY_WINDOW);
  const correct = window.filter((a) => a.correct);
  const accuracy = correct.length / window.length;
  const medianMs = median(correct.map((a) => a.ms));
  const mastered =
    top.length >= MASTERY_WINDOW &&
    accuracy >= MASTERY_ACCURACY &&
    medianMs !== null &&
    medianMs <= targetMs;
  return { status: mastered ? 'mastered' : 'learning', accuracy, medianMs, sample: window.length };
}
