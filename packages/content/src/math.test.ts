import { describe, expect, it } from 'vitest';
import { genAddSub } from './math';

describe('genAddSub', () => {
  for (const level of [1, 2, 3] as const) {
    it(`L${level}：答案在范围内，选项包含答案且不重复`, () => {
      const max = level === 3 ? 20 : 10;
      for (let i = 0; i < 500; i++) {
        const q = genAddSub(level);
        const ans = Number(q.answer);
        expect(ans).toBeGreaterThanOrEqual(1);
        expect(ans).toBeLessThanOrEqual(max);
        const ids = q.choices.map((c) => c.id);
        expect(ids).toContain(q.answer);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toHaveLength(level === 1 ? 3 : 4);
        const a = Number(q.prompt.split(' ')[0]);
        if (level === 1) expect(q.prompt).toContain('+');
        if (level === 3) expect(Math.max(a, ans)).toBeGreaterThan(10);
        expect(q.speech.lang).toBe('zh-CN');
      }
    });
  }
});
