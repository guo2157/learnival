/**
 * 丧尸数学军团的战斗内核：只做纯计算，不碰 DOM、不碰计时器。
 * 所有函数接收当前状态返回新状态，方便单测与回放。
 */

/** 舞台逻辑尺寸，与门户 stage 一致 */
export const STAGE_W = 1024;
export const STAGE_H = 768;

/** 防线：丧尸脚底推进到这里就停下徘徊，不造成任何惩罚 */
export const LINE_Y = 596;
/** 小队站位（脚底） */
export const SQUAD_Y = 700;

/** 丧尸基础推进速度，像素/秒。刻意很慢，答完一题前不会挤到线 */
export const SHAMBLE = 26;
/** 答错后提速倍率：压迫感增强，但不阻断游戏 */
export const HURRY = 1.9;

/** 答案卡片尺寸与车道间距 */
export const CARD_W = 168;
export const CARD_H = 92;
export const LANE_GAP = 44;
/** 丧尸身体总高（腿 + 躯干 + 头），用于算卡片位置和点击区域 */
export const ZOMBIE_H = 132;
/** 卡片与头顶的间隙 */
export const CARD_GAP = 8;

/** 僵尸脚底到卡片顶部的总高度 */
export const STACK_H = ZOMBIE_H + CARD_GAP + CARD_H;

export interface ChoiceLike {
  id: string;
  label: string;
}

export interface Walker {
  /** 等于 Question.choices[i].id */
  id: string;
  label: string;
  /** 丧尸脚底的横坐标 */
  x: number;
  /** 丧尸脚底的纵坐标 */
  y: number;
  /** 已抵达防线，停在线上徘徊 */
  halted: boolean;
  /** 被击中的倒地进度 0 → 1 */
  dying: number;
  /** 答错抖动剩余秒数 */
  jolt: number;
  /** 中弹闪白剩余秒数 */
  flash: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetId: string;
  /** 剩余寿命秒，超时丢弃避免泄漏 */
  life: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

/** 车道横向布局：给定数量，整体居中均分，返回该车道的中心 x */
export function laneX(index: number, count: number): number {
  const total = count * CARD_W + (count - 1) * LANE_GAP;
  const start = (STAGE_W - total) / 2;
  return start + index * (CARD_W + LANE_GAP) + CARD_W / 2;
}

/** 一道题生成一波丧尸，相邻车道纵向错开一点，看起来像不整齐的尸群 */
export function makeWave(choices: readonly ChoiceLike[]): Walker[] {
  const count = choices.length;
  return choices.map((c, i) => ({
    id: c.id,
    label: c.label,
    x: laneX(i, count),
    y: 430 + i * 18,
    halted: false,
    dying: 0,
    jolt: 0,
    flash: 0,
  }));
}

/** 逐帧推进：到线的停住，被打中的进入倒地动画，其余按速度前进 */
export function stepWalkers(walkers: readonly Walker[], dtSec: number, hurry: boolean): Walker[] {
  const speed = SHAMBLE * (hurry ? HURRY : 1);
  return walkers.map((w) => {
    const jolt = Math.max(0, w.jolt - dtSec);
    const flash = Math.max(0, w.flash - dtSec);
    if (w.dying > 0) {
      return {
        ...w,
        jolt,
        flash,
        dying: Math.min(1, w.dying + dtSec * 3),
        y: Math.min(LINE_Y + 46, w.y + dtSec * 34),
      };
    }
    if (w.halted) return { ...w, jolt, flash };
    const y = w.y + speed * dtSec;
    return y >= LINE_Y ? { ...w, y: LINE_Y, halted: true, jolt, flash } : { ...w, y, jolt, flash };
  });
}

/** 从枪口射向目标胸口的一发子弹 */
export function fireBullet(fromX: number, fromY: number, target: Walker, speed = 1400): Bullet {
  const tx = target.x;
  const ty = target.y - ZOMBIE_H * 0.6;
  const dx = tx - fromX;
  const dy = ty - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  return {
    x: fromX,
    y: fromY,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    targetId: target.id,
    life: 1.5,
  };
}

/** 点到线段的最短距离：子弹每帧位移可能远大于目标半径，必须按线段判定而不是按端点 */
export function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  // 投影参数钳制到 [0,1]，落在延长线上时退化为端点距离
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** 命中判定半径：略大于僵尸躯干，容错但不至于误伤别的车道 */
export const HIT_RADIUS = 46;

export interface BulletStep {
  /** 仍在飞行的子弹 */
  bullets: Bullet[];
  /** 本帧命中的丧尸 id（可能重复） */
  hits: string[];
}

/** 子弹飞行一步，返回存活子弹与命中列表 */
export function stepBullets(
  bullets: readonly Bullet[],
  walkers: readonly Walker[],
  dtSec: number,
): BulletStep {
  const hits: string[] = [];
  const remain: Bullet[] = [];
  for (const b of bullets) {
    const life = b.life - dtSec;
    if (life <= 0) continue;
    const nx = b.x + b.vx * dtSec;
    const ny = b.y + b.vy * dtSec;
    const target = walkers.find((w) => w.id === b.targetId && w.dying === 0);
    if (target) {
      const ty = target.y - ZOMBIE_H * 0.6;
      // 用本帧的位移线段做判定，避免 1400px/s 在低帧率下直接穿过目标
      if (distToSegment(target.x, ty, b.x, b.y, nx, ny) < HIT_RADIUS) {
        hits.push(target.id);
        continue;
      }
    }
    remain.push({ ...b, x: nx, y: ny, life });
  }
  return { bullets: remain, hits };
}

/** 命中时炸开的碎片 */
export function burst(x: number, y: number, color: string, count = 16): Spark[] {
  const out: Spark[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
    const speed = 90 + Math.random() * 220;
    const life = 0.35 + Math.random() * 0.4;
    out.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 70,
      life,
      maxLife: life,
      color,
      size: 3 + Math.random() * 4,
    });
  }
  return out;
}

/** 碎片受重力下落并逐渐消亡 */
export function stepSparks(sparks: readonly Spark[], dtSec: number): Spark[] {
  const out: Spark[] = [];
  for (const s of sparks) {
    const life = s.life - dtSec;
    if (life <= 0) continue;
    out.push({
      ...s,
      x: s.x + s.vx * dtSec,
      y: s.y + s.vy * dtSec,
      vy: s.vy + 620 * dtSec,
      life,
    });
  }
  return out;
}

/** 点击命中测试：整个「卡片 + 丧尸」的包围盒都算可点，远超 64px 红线 */
export function hitTest(walkers: readonly Walker[], x: number, y: number): Walker | null {
  for (let i = walkers.length - 1; i >= 0; i--) {
    const w = walkers[i];
    if (w.dying > 0) continue;
    const left = w.x - CARD_W / 2;
    const top = w.y - STACK_H;
    if (x >= left && x <= left + CARD_W && y >= top && y <= w.y + 8) return w;
  }
  return null;
}
