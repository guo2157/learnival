import { describe, expect, it } from 'vitest';
import type { Level, Question } from '@learnival/content';
import { AdaptiveEngine } from './difficulty';

function fakeGen() {
  let n = 0;
  return (level: Level): Question => {
    n++;
    return {
      id: `q${n}`, skillId: 'test', level, prompt: `q${n}`,
      speech: { text: '', lang: 'zh-CN' },
      choices: [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }, { id: 'c', label: 'c' }],
      answer: 'a',
    };
  };
}

describe('AdaptiveEngine', () => {
  it('连对 3 题升一级', () => {
    const e = new AdaptiveEngine(fakeGen(), 1);
    expect(e.record(e.next(), true)).toBeNull();
    expect(e.record(e.next(), true)).toBeNull();
    expect(e.record(e.next(), true)).toBe('up');
    expect(e.level).toBe(2);
  });

  it('从 L2 连错 2 题降到 L1', () => {
    const e = new AdaptiveEngine(fakeGen(), 2);
    expect(e.record(e.next(), false)).toBeNull();
    expect(e.record(e.next(), false)).toBe('down');
    expect(e.level).toBe(1);
  });

  it('L3 不再升，L1 不再降', () => {
    const up = new AdaptiveEngine(fakeGen(), 3);
    for (let i = 0; i < 6; i++) expect(up.record(up.next(), true)).toBeNull();
    expect(up.level).toBe(3);
    const down = new AdaptiveEngine(fakeGen(), 1);
    for (let i = 0; i < 4; i++) expect(down.record(down.next(), false)).toBeNull();
    expect(down.level).toBe(1);
  });

  it('答错的题在之后第 3 次 next() 回流，带 isRetry 且 choices 是新数组', () => {
    const e = new AdaptiveEngine(fakeGen(), 1);
    const wrong = e.next();
    e.record(wrong, false);
    const a = e.next();
    e.record(a, true);
    const b = e.next();
    e.record(b, true);
    expect(a.id).not.toBe(wrong.id);
    expect(b.id).not.toBe(wrong.id);
    const retry = e.next();
    expect(retry.id).toBe(wrong.id);
    expect(retry.isRetry).toBe(true);
    expect(retry.choices).not.toBe(wrong.choices);
    expect(retry.choices.map((c) => c.id).sort()).toEqual(['a', 'b', 'c']);
    expect(e.pendingRetries).toBe(0);
  });

  it('本局只剩 1 题时优先出回流题', () => {
    const e = new AdaptiveEngine(fakeGen(), 1);
    const wrong = e.next();
    e.record(wrong, false);
    const q = e.next(1);
    expect(q.id).toBe(wrong.id);
    expect(q.isRetry).toBe(true);
  });
});
