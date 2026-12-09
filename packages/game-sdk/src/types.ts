import type { Lang, Level, Question, Subject } from '@learnival/content';

/** 每个游戏目录下 manifest.ts 默认导出的描述 */
export interface GameManifest {
  /** 与目录名一致，如 'math-balloon' */
  id: string;
  title: string;
  /** 一句话玩法说明（给家长看） */
  intro: string;
  /** emoji 图标 */
  icon: string;
  /** 卡片底色 */
  color: string;
  subject: Subject;
  grades: number[];
  /** 第一版：一个游戏对应一个知识点 */
  skillId: string;
  /** 首页排序，越小越靠前 */
  order?: number;
  /** 懒加载游戏实现 */
  load: () => Promise<{ default: GameModule }>;
}

export interface GameModule {
  /** 挂载到 el，返回卸载函数。框架无关：React / Canvas / Phaser 都可以 */
  mount(el: HTMLElement, ctx: GameContext): () => void;
}

export type SfxName = 'right' | 'wrong' | 'pop' | 'levelup' | 'win';

export interface AnswerResult {
  correct: boolean;
  /** 是否本题第一次作答 */
  firstTry: boolean;
  /** 仅首次作答可能非 null */
  levelChange: 'up' | 'down' | null;
}

export interface GameContext {
  readonly level: Level;
  readonly questionsPerRound: number;
  /** 本局题目答完返回 null → 游戏应调用 finish() */
  nextQuestion(): Question | null;
  /** SDK 负责判对错、计时、记录 */
  answer(q: Question, choiceId: string): AnswerResult;
  progress(): { done: number; total: number };
  /** 幂等；写入掌握度并触发结算 */
  finish(): Promise<void>;
  speak(text: string, lang?: Lang, audio?: string): Promise<void>;
  speakQuestion(q: Question): Promise<void>;
  sfx(name: SfxName): void;
  /**
   * 可选的实时帧钩子：需要连续模拟（移动、弹道、呼吸动画）的游戏在这里注册回调。
   * SDK 用统一的 requestAnimationFrame 驱动，回调参数是距上一帧的毫秒增量（钳制在 1–50ms，
   * 避免切到后台再回来时一次跳很远）。返回取消订阅函数，游戏必须在卸载时调用它。
   * 钩子只提供时钟，不涉及判对错、计时和写库——那些仍然只能走 answer()。
   */
  tick?(cb: (dtMs: number) => void): () => void;
}

// ---------- 本地数据 ----------
export type MasteryStatus = 'new' | 'learning' | 'mastered';

export interface Profile {
  id: string;
  nickname: string;
  avatar: string;
  createdAt: number;
  updatedAt: number;
}

export interface Attempt {
  id: string;
  profileId: string;
  gameId: string;
  skillId: string;
  questionId: string;
  level: Level;
  correct: boolean;
  ms: number;
  isRetry: boolean;
  at: number;
}

export interface MasteryRecord {
  profileId: string;
  skillId: string;
  /** 下次开局使用的难度等级 */
  level: Level;
  status: MasteryStatus;
  accuracy: number;
  medianMs: number | null;
  attempts: number;
  masteredAt?: number;
  updatedAt: number;
}

export interface RoundSummary {
  gameId: string;
  skillId: string;
  skillTitle: string;
  total: number;
  firstTryCorrect: number;
  stars: 1 | 2 | 3;
  levelBefore: Level;
  levelAfter: Level;
  status: MasteryStatus;
  becameMastered: boolean;
}

export interface BackupFile {
  app: 'learnival';
  version: 1;
  exportedAt: number;
  profiles: Profile[];
  attempts: Attempt[];
  mastery: MasteryRecord[];
}
