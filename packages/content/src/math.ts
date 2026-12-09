import type { Choice, Level, Question } from './types';
import { randInt, shuffle } from './util';

export const ADD_SUB_SKILL = 'math.addsub20';

/** 生成与答案接近的干扰项（±1、±2、±3、±10），避免一眼排除 */
export function makeNumberChoices(answer: number, count: number, min: number, max: number): Choice[] {
  const set = new Set<number>([answer]);
  for (const d of shuffle([-1, 1, -2, 2, -3, 3, 10, -10])) {
    if (set.size >= count) break;
    const n = answer + d;
    if (n >= min && n <= max) set.add(n);
  }
  while (set.size < count) set.add(randInt(min, max));
  return shuffle([...set]).map((n) => ({ id: String(n), label: String(n) }));
}

/**
 * L1：10 以内加法（3 个选项）
 * L2：10 以内加减（4 个选项）
 * L3：20 以内加减（4 个选项），保证涉及 10 以上的数
 */
export function genAddSub(level: Level): Question {
  const max = level === 3 ? 20 : 10;
  for (;;) {
    const op: '+' | '-' = level === 1 || Math.random() < 0.5 ? '+' : '-';
    let a: number;
    let b: number;
    if (op === '+') {
      a = randInt(1, max - 1);
      b = randInt(1, max - a); // 和不超过 max
    } else {
      a = randInt(2, max);
      b = randInt(1, a - 1); // 不出负数、不出 0
    }
    const answer = op === '+' ? a + b : a - b;
    if (level === 3 && Math.max(a, answer) <= 10) continue;

    return {
      id: `${a}${op}${b}`,
      skillId: ADD_SUB_SKILL,
      level,
      prompt: `${a} ${op} ${b} = ?`,
      speech: { text: `${a} ${op === '+' ? '加' : '减'} ${b} 等于几？`, lang: 'zh-CN' },
      choices: makeNumberChoices(answer, level === 1 ? 3 : 4, 0, max),
      answer: String(answer),
    };
  }
}
