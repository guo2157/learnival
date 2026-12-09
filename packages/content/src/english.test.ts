import { describe, expect, it } from 'vitest';
import { WORDS, genWordListen, type Word } from './english';

const byEn = new Map<string, Word>(WORDS.map((w) => [w.en, w]));
const get = (en: string): Word => {
  const w = byEn.get(en);
  if (!w) throw new Error(`unknown word ${en}`);
  return w;
};

describe('english words', () => {
  it('词表 55 个且不重复', () => {
    expect(WORDS).toHaveLength(55);
    expect(byEn.size).toBe(55);
  });

  for (const level of [1, 2, 3] as const) {
    it(`L${level}：选项数量与类别规则`, () => {
      for (let i = 0; i < 300; i++) {
        const q = genWordListen(level);
        expect(q.choices).toHaveLength(level + 1);
        expect(new Set(q.choices.map((c) => c.id)).size).toBe(level + 1);
        const target = get(q.answer);
        const others = q.choices.filter((c) => c.id !== q.answer).map((c) => get(c.id));
        for (const w of others) {
          if (level === 1) expect(w.cat).not.toBe(target.cat);
          else expect(w.cat).toBe(target.cat);
        }
        if (level < 3) for (const w of [target, ...others]) expect(w.grade).toBe(1);
        expect(q.speech).toMatchObject({ text: target.en, lang: 'en-US' });
      }
    });
  }
});
