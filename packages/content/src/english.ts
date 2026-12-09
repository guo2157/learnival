import type { Level, Question } from './types';
import { pick, sample, shuffle } from './util';

export const WORD_SKILL = 'english.words';

/**
 * 把录音放到 apps/web/public/audio/en/{word}.mp3 后改为 true，
 * 会优先播放录音；播放失败自动回退系统 TTS。
 */
export const RECORDED_AUDIO = false;

export type WordCategory = 'color' | 'number' | 'fruit' | 'animal' | 'body' | 'school';

export interface Word {
  en: string;
  zh: string;
  /** 先用 emoji 做配图，后续可换 OpenMoji SVG */
  emoji: string;
  cat: WordCategory;
  grade: 1 | 2;
}

type Raw = [en: string, zh: string, emoji: string];
const group = (cat: WordCategory, grade: 1 | 2, list: Raw[]): Word[] =>
  list.map(([en, zh, emoji]) => ({ en, zh, emoji, cat, grade }));

export const WORDS: Word[] = [
  ...group('color', 1, [
    ['red', '红色', '🔴'], ['blue', '蓝色', '🔵'], ['green', '绿色', '🟢'],
    ['yellow', '黄色', '🟡'], ['orange', '橙色', '🟠'], ['purple', '紫色', '🟣'],
    ['brown', '棕色', '🟤'], ['black', '黑色', '⚫'], ['white', '白色', '⚪'],
  ]),
  ...group('number', 1, [
    ['one', '一', '1️⃣'], ['two', '二', '2️⃣'], ['three', '三', '3️⃣'], ['four', '四', '4️⃣'],
    ['five', '五', '5️⃣'], ['six', '六', '6️⃣'], ['seven', '七', '7️⃣'], ['eight', '八', '8️⃣'],
    ['nine', '九', '9️⃣'], ['ten', '十', '🔟'],
  ]),
  ...group('fruit', 1, [
    ['apple', '苹果', '🍎'], ['banana', '香蕉', '🍌'], ['grape', '葡萄', '🍇'],
    ['pear', '梨', '🍐'], ['peach', '桃子', '🍑'], ['watermelon', '西瓜', '🍉'],
    ['strawberry', '草莓', '🍓'], ['lemon', '柠檬', '🍋'], ['cherry', '樱桃', '🍒'],
    ['pineapple', '菠萝', '🍍'],
  ]),
  ...group('animal', 1, [
    ['cat', '猫', '🐱'], ['dog', '狗', '🐶'], ['pig', '猪', '🐷'], ['duck', '鸭子', '🦆'],
    ['rabbit', '兔子', '🐰'], ['panda', '熊猫', '🐼'], ['monkey', '猴子', '🐵'],
    ['tiger', '老虎', '🐯'], ['lion', '狮子', '🦁'], ['elephant', '大象', '🐘'],
    ['bird', '鸟', '🐦'], ['fish', '鱼', '🐟'], ['bear', '熊', '🐻'], ['horse', '马', '🐴'],
    ['cow', '奶牛', '🐮'],
  ]),
  ...group('body', 2, [
    ['eye', '眼睛', '👁️'], ['ear', '耳朵', '👂'], ['nose', '鼻子', '👃'],
    ['mouth', '嘴巴', '👄'], ['hand', '手', '✋'], ['foot', '脚', '🦶'],
  ]),
  ...group('school', 2, [
    ['book', '书', '📖'], ['pen', '钢笔', '🖊️'], ['pencil', '铅笔', '✏️'],
    ['bag', '书包', '🎒'], ['ruler', '尺子', '📏'],
  ]),
];

/**
 * L1：2 选 1，干扰项来自不同类别（苹果 vs 小猫）
 * L2：3 选 1，同类别（苹果 vs 香蕉 vs 梨）
 * L1/L2 只用 1 年级词
 * L3：4 选 1，同类别，并加入 2 年级词
 */
export function genWordListen(level: Level): Question {
  const bank = level === 3 ? WORDS : WORDS.filter((w) => w.grade === 1);
  const target = pick(bank);
  const pool = bank.filter(
    (w) => w.en !== target.en && (level === 1 ? w.cat !== target.cat : w.cat === target.cat),
  );
  const distractors = sample(pool, level);
  const choices = shuffle([target, ...distractors]).map((w) => ({ id: w.en, label: w.en, image: w.emoji }));
  return {
    id: `word:${target.en}`,
    skillId: WORD_SKILL,
    level,
    prompt: '听一听，选一选',
    speech: {
      text: target.en,
      lang: 'en-US',
      audio: RECORDED_AUDIO ? `audio/en/${target.en}.mp3` : undefined,
    },
    choices,
    answer: target.en,
    payload: { zh: target.zh },
  };
}
