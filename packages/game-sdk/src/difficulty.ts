// 纯逻辑：自动升降级 + 错题回流。不得引入 Dexie 或任何浏览器全局对象
import { MAX_LEVEL, shuffle, type Level, type Question } from '@learnival/content';

export const UP_AFTER = 3;
export const DOWN_AFTER = 2;
/** 答错后第 3 次 next() 回流，即中间隔 2 道新题 */
export const REFLOW_GAP = 3;

interface Reflow {
  q: Question;
  due: number;
}

export class AdaptiveEngine {
  level: Level;
  private readonly generate: (level: Level) => Question;
  private rightStreak = 0;
  private wrongStreak = 0;
  private queue: Reflow[] = [];
  private lastId: string | null = null;

  constructor(generate: (level: Level) => Question, startLevel: Level = 1) {
    this.generate = generate;
    this.level = startLevel;
  }

  get pendingRetries(): number {
    return this.queue.length;
  }

  /** @param remaining 本局还剩几题；回流题数量 ≥ remaining 时优先出回流题 */
  next(remaining = Infinity): Question {
    for (const r of this.queue) r.due -= 1;
    let idx = this.queue.findIndex((r) => r.due <= 0);
    if (idx < 0 && this.queue.length > 0 && this.queue.length >= remaining) idx = 0;
    if (idx >= 0) {
      const [r] = this.queue.splice(idx, 1);
      const q: Question = { ...r.q, choices: shuffle(r.q.choices), isRetry: true };
      this.lastId = q.id;
      return q;
    }
    let q = this.generate(this.level);
    for (let i = 0; i < 5 && q.id === this.lastId; i++) q = this.generate(this.level);
    this.lastId = q.id;
    return q;
  }

  /** 只应在每道题的第一次作答时调用 */
  record(q: Question, correct: boolean): 'up' | 'down' | null {
    if (correct) {
      this.rightStreak++;
      this.wrongStreak = 0;
    } else {
      this.wrongStreak++;
      this.rightStreak = 0;
      if (!this.queue.some((r) => r.q.id === q.id)) this.queue.push({ q, due: REFLOW_GAP });
    }
    if (this.rightStreak >= UP_AFTER && this.level < MAX_LEVEL) {
      this.level = (this.level + 1) as Level;
      this.rightStreak = 0;
      this.wrongStreak = 0;
      return 'up';
    }
    if (this.wrongStreak >= DOWN_AFTER && this.level > 1) {
      this.level = (this.level - 1) as Level;
      this.rightStreak = 0;
      this.wrongStreak = 0;
      return 'down';
    }
    return null;
  }
}
