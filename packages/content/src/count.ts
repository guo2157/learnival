import type { Level, Question } from './types';
import { makeNumberChoices } from './math';
import { pick, randInt } from './util';

export const COUNT_SKILL = 'math.count20';

/** 数数用的小动物：量词统一用"只"，方便朗读 */
export const COUNT_ANIMALS: ReadonlyArray<readonly [emoji: string, name: string]> = [
  ['🐱', '小猫'], ['🐶', '小狗'], ['🐰', '小兔'], ['🐼', '熊猫'], ['🐥', '小鸡'],
  ['🐷', '小猪'], ['🐵', '小猴'], ['🐸', '青蛙'], ['🐻', '小熊'], ['🦆', '鸭子'],
];

/** 每节车厢 10 个座位（2 排 × 5 个，即"十格阵"），帮助孩子建立"10 个一组"的概念 */
export const SEATS_PER_CAR = 10;

export const COUNT_RANGE: Record<Level, readonly [min: number, max: number]> = {
  1: [1, 5],   // 一节车厢，只坐第一排
  2: [6, 10],  // 一节车厢，坐满第一排再坐第二排
  3: [11, 20], // 两节车厢：第一节坐满 10 只，第二节是"多出来的几只"
};

export interface CountPayload {
  count: number;
  emoji: string;
  name: string;
  cars: number;
}

/**
 * L1：1–5，3 个选项（选项范围 1–5）
 * L2：6–10，4 个选项（选项范围 1–10）
 * L3：11–20，4 个选项（选项范围 1–20；±10 的干扰项能检查"有没有把满的一节车厢算进去"）
 */
export function genCount(level: Level): Question {
  const [lo, hi] = COUNT_RANGE[level];
  const count = randInt(lo, hi);
  const [emoji, name] = pick(COUNT_ANIMALS);
  const optionMax = level === 1 ? 5 : level === 2 ? 10 : 20;
  const payload: CountPayload = { count, emoji, name, cars: Math.ceil(count / SEATS_PER_CAR) };
  return {
    id: `count:${count}`,
    skillId: COUNT_SKILL,
    level,
    prompt: `数一数，有几只${name}？`,
    speech: { text: `数一数，小火车上有几只${name}？`, lang: 'zh-CN' },
    choices: makeNumberChoices(count, level === 1 ? 3 : 4, 1, optionMax),
    answer: String(count),
    payload: { ...payload },
  };
}
