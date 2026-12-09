import type { Level, Question } from './types';
import { pick, shuffle } from './util';

export const SHAPE_SKILL = 'shape.plane';

export type ShapeKind = 'circle' | 'square' | 'triangle' | 'rectangle' | 'parallelogram';

export const SHAPES: Record<ShapeKind, { zh: string; en: string }> = {
  circle: { zh: '圆形', en: 'circle' },
  square: { zh: '正方形', en: 'square' },
  triangle: { zh: '三角形', en: 'triangle' },
  rectangle: { zh: '长方形', en: 'rectangle' },
  parallelogram: { zh: '平行四边形', en: 'parallelogram' },
};

/** L1 三种基础图形；L2 加入长方形（与正方形易混）；L3 加入平行四边形 */
export const LEVEL_SHAPES: Record<Level, ShapeKind[]> = {
  1: ['circle', 'square', 'triangle'],
  2: ['circle', 'square', 'triangle', 'rectangle'],
  3: ['circle', 'square', 'triangle', 'rectangle', 'parallelogram'],
};

export const SHAPE_COLORS = ['#FF6B6B', '#4ECDC4', '#FFC93C', '#7C6CF0', '#FF9F43', '#45AAF2'];

export function genShapeSort(level: Level): Question {
  const kinds = LEVEL_SHAPES[level];
  const piece = pick(kinds);
  const name = SHAPES[piece].zh;
  return {
    id: `shape:${piece}`,
    skillId: SHAPE_SKILL,
    level,
    prompt: `把${name}送回家`,
    speech: { text: `请把${name}送回家`, lang: 'zh-CN' },
    choices: shuffle(kinds).map((k) => ({ id: k, label: SHAPES[k].zh })),
    answer: piece,
    payload: { piece, color: pick(SHAPE_COLORS) },
  };
}
