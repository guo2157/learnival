import { describe, expect, it } from 'vitest';
import { COUNT_RANGE, genCount } from './count';

describe('genCount', () => {
  for (const level of [1, 2, 3] as const) {
    it(`L${level}：数量在范围内，选项正确，车厢数正确`, () => {
      const [lo, hi] = COUNT_RANGE[level];
      const optionMax = level === 1 ? 5 : level === 2 ? 10 : 20;
      const seen = new Set<number>();
      for (let i = 0; i < 500; i++) {
        const q = genCount(level);
        const n = Number(q.answer);
        seen.add(n);
        expect(n).toBeGreaterThanOrEqual(lo);
        expect(n).toBeLessThanOrEqual(hi);
        expect(q.payload?.count).toBe(n);
        expect(q.payload?.cars).toBe(level === 3 ? 2 : 1);
        const ids = q.choices.map((c) => Number(c.id));
        expect(ids).toHaveLength(level === 1 ? 3 : 4);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain(n);
        for (const x of ids) {
          expect(x).toBeGreaterThanOrEqual(1);
          expect(x).toBeLessThanOrEqual(optionMax);
        }
        expect(q.speech.lang).toBe('zh-CN');
      }
      // 500 次随机应覆盖整个范围
      expect(seen.size).toBe(hi - lo + 1);
    });
  }
});
