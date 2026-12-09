import { ADD_SUB_SKILL, genAddSub } from './math';
import { COUNT_SKILL, genCount } from './count';
import { SHAPE_SKILL, genShapeSort } from './shapes';
import { WORD_SKILL, genWordListen } from './english';
import type { SkillDef } from './types';

/** 全部知识点。新增知识点 = 写一个 generate 函数 + 在这里注册 */
export const SKILLS: Record<string, SkillDef> = {
  [COUNT_SKILL]: {
    id: COUNT_SKILL, subject: 'math', grade: 1,
    // 数 11–20 时孩子要看出"满车 10 只 + 几只"，比加减慢一些，阈值放宽到 9 秒
    title: '数数 1–20', targetMs: 9000, generate: genCount,
  },
  [ADD_SUB_SKILL]: {
    id: ADD_SUB_SKILL, subject: 'math', grade: 1,
    title: '20 以内加减法', targetMs: 6000, generate: genAddSub,
  },
  [SHAPE_SKILL]: {
    id: SHAPE_SKILL, subject: 'shape', grade: 1,
    title: '认识平面图形', targetMs: 7000, generate: genShapeSort,
  },
  [WORD_SKILL]: {
    id: WORD_SKILL, subject: 'english', grade: 1,
    title: '英语单词听力', targetMs: 6000, generate: genWordListen,
  },
};

export function getSkill(id: string): SkillDef {
  const skill = SKILLS[id];
  if (!skill) throw new Error(`Unknown skill: ${id}`);
  return skill;
}
