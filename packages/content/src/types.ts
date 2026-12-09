export type Subject = 'math' | 'shape' | 'english';
export type Level = 1 | 2 | 3;
export const MAX_LEVEL: Level = 3;
export type Lang = 'zh-CN' | 'en-US';

export interface Speech {
  text: string;
  lang: Lang;
  /** 可选的录音文件地址；播放失败时自动回退系统 TTS */
  audio?: string;
}

export interface Choice {
  id: string;
  /** 显示文字：数字 / 形状名 / 单词 */
  label: string;
  /** emoji 或图片地址 */
  image?: string;
}

export interface Question {
  /** 稳定 key：同一道题 id 相同（如 '3+5'、'shape:circle'、'word:apple'），用于去重和错题回流 */
  id: string;
  skillId: string;
  level: Level;
  /** 屏幕题面 */
  prompt: string;
  /** 自动朗读内容（1–2 年级默认不认字） */
  speech: Speech;
  choices: Choice[];
  /** 正确 choice 的 id */
  answer: string;
  /** 游戏专用数据 */
  payload?: Record<string, unknown>;
  /** 错题回流标记（由难度引擎设置） */
  isRetry?: boolean;
}

export interface SkillDef {
  id: string;
  subject: Subject;
  grade: 1 | 2;
  title: string;
  /** 掌握判定：答对题的中位用时须 ≤ 此值（毫秒） */
  targetMs: number;
  /** 按难度等级现场生成一道题，不需要题库 */
  generate(level: Level): Question;
}
