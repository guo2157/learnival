import { describe, expect, it } from 'vitest';
import {
  CARD_H,
  CARD_W,
  HURRY,
  LANE_GAP,
  LINE_Y,
  SHAMBLE,
  STACK_H,
  STAGE_W,
  HIT_RADIUS,
  ZOMBIE_H,
  burst,
  distToSegment,
  fireBullet,
  hitTest,
  laneX,
  makeWave,
  stepBullets,
  stepSparks,
  stepWalkers,
  type Bullet,
  type Walker,
} from './engine';

function walker(patch: Partial<Walker> = {}): Walker {
  return {
    id: 'a',
    label: '7',
    x: 512,
    y: 430,
    halted: false,
    dying: 0,
    jolt: 0,
    flash: 0,
    ...patch,
  };
}

describe('laneX', () => {
  it('三个选项整体居中，间距等于卡片宽加间距', () => {
    const xs = [0, 1, 2].map((i) => laneX(i, 3));
    const total = 3 * CARD_W + 2 * LANE_GAP;
    expect(xs[0]).toBeCloseTo((STAGE_W - total) / 2 + CARD_W / 2, 5);
    expect(xs[1] - xs[0]).toBe(CARD_W + LANE_GAP);
    expect(xs[2] - xs[1]).toBe(CARD_W + LANE_GAP);
  });

  it('只有一个选项时正好居中', () => {
    expect(laneX(0, 1)).toBeCloseTo(STAGE_W / 2, 5);
  });

  it('所有车道都落在舞台内', () => {
    for (let i = 0; i < 4; i++) {
      const x = laneX(i, 4);
      expect(x - CARD_W / 2).toBeGreaterThanOrEqual(0);
      expect(x + CARD_W / 2).toBeLessThanOrEqual(STAGE_W);
    }
  });
});

describe('makeWave', () => {
  it('每道选项生成一只丧尸，携带 id 与标签', () => {
    const wave = makeWave([
      { id: '7', label: '7' },
      { id: '8', label: '8' },
    ]);
    expect(wave).toHaveLength(2);
    expect(wave.map((w) => w.id)).toEqual(['7', '8']);
    expect(wave.map((w) => w.label)).toEqual(['7', '8']);
  });

  it('相邻车道纵向错开，且初始状态都是活的', () => {
    const wave = makeWave([
      { id: '1', label: '1' },
      { id: '2', label: '2' },
      { id: '3', label: '3' },
    ]);
    expect(wave[1].y).toBeGreaterThan(wave[0].y);
    expect(wave[2].y).toBeGreaterThan(wave[1].y);
    for (const w of wave) {
      expect(w.halted).toBe(false);
      expect(w.dying).toBe(0);
    }
  });
});

describe('stepWalkers', () => {
  it('正常推进时按速度下移', () => {
    const [w] = stepWalkers([walker({ y: 430 })], 1, false);
    expect(w.y).toBeCloseTo(430 + SHAMBLE, 5);
    expect(w.halted).toBe(false);
  });

  it('提速状态下移动更快', () => {
    const normal = stepWalkers([walker()], 1, false)[0];
    const hurry = stepWalkers([walker()], 1, true)[0];
    expect(hurry.y - 430).toBeCloseTo(SHAMBLE * HURRY, 5);
    expect(hurry.y).toBeGreaterThan(normal.y);
  });

  it('抵达防线后停在线上，不会越界', () => {
    const [w] = stepWalkers([walker({ y: LINE_Y - 2 })], 1, false);
    expect(w.y).toBe(LINE_Y);
    expect(w.halted).toBe(true);
  });

  it('已停住的丧尸不会再移动', () => {
    const [w] = stepWalkers([walker({ y: LINE_Y, halted: true })], 1, true);
    expect(w.y).toBe(LINE_Y);
  });

  it('被打中的丧尸倒地并逐渐下沉，进度封顶为 1', () => {
    const once = stepWalkers([walker({ dying: 0.001 })], 1, false)[0];
    expect(once.dying).toBeGreaterThan(0);
    expect(once.y).toBeGreaterThan(430);
    const many = stepWalkers([walker({ dying: 0.9 })], 1, false)[0];
    expect(many.dying).toBe(1);
  });

  it('抖动与闪白按秒衰减，不会变成负数', () => {
    const [w] = stepWalkers([walker({ jolt: 0.2, flash: 0.1 })], 0.5, false);
    expect(w.jolt).toBe(0);
    expect(w.flash).toBe(0);
  });
});

describe('fireBullet', () => {
  it('朝目标胸口方向飞行，速度归一化到给定值', () => {
    const target = walker({ x: 700, y: 500 });
    const b = fireBullet(512, 638, target, 1000);
    expect(b.targetId).toBe('a');
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(1000, 5);
    // 目标是右上方：vx > 0 且 vy < 0
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('目标与枪口重合时仍然产出合法速度（不会除零）', () => {
    const target = walker({ x: 512, y: 638 + ZOMBIE_H * 0.6 });
    const b = fireBullet(512, 638, target);
    expect(Number.isFinite(b.vx)).toBe(true);
    expect(Number.isFinite(b.vy)).toBe(true);
  });
});

describe('stepBullets', () => {
  it('飞抵目标附近即判定命中并从列表移除', () => {
    const target = walker({ x: 512, y: 500 });
    const bullet: Bullet = { x: 512, y: 420, vx: 0, vy: 0, targetId: 'a', life: 1 };
    const r = stepBullets([bullet], [target], 0.016);
    expect(r.hits).toEqual(['a']);
    expect(r.bullets).toHaveLength(0);
  });

  it('距离尚远时子弹继续飞行', () => {
    const target = walker({ x: 900, y: 500 });
    const bullet: Bullet = { x: 512, y: 640, vx: 600, vy: -200, targetId: 'a', life: 1 };
    const r = stepBullets([bullet], [target], 0.016);
    expect(r.hits).toHaveLength(0);
    expect(r.bullets).toHaveLength(1);
    expect(r.bullets[0].x).toBeGreaterThan(512);
  });

  it('寿命耗尽的子弹被丢弃，避免无限累积', () => {
    const bullet: Bullet = { x: 0, y: 0, vx: 0, vy: 0, targetId: 'a', life: 0.01 };
    const r = stepBullets([bullet], [], 0.02);
    expect(r.bullets).toHaveLength(0);
  });

  it('高速子弹单帧跨过目标时仍能命中（防隧道效应）', () => {
    // 目标胸口 y=420，子弹本帧从 y=800 直接飞到 y=0，端点距离都远大于半径
    const target = walker({ x: 512, y: 500 });
    const bullet: Bullet = { x: 512, y: 800, vx: 0, vy: -48000, targetId: 'a', life: 1 };
    const r = stepBullets([bullet], [target], 0.016);
    expect(r.hits).toEqual(['a']);
  });

  it('目标已倒地时不再重复命中', () => {
    const target = walker({ x: 512, y: 500, dying: 0.4 });
    const bullet: Bullet = { x: 512, y: 420, vx: 0, vy: 0, targetId: 'a', life: 1 };
    const r = stepBullets([bullet], [target], 0.016);
    expect(r.hits).toHaveLength(0);
    expect(r.bullets).toHaveLength(1);
  });
});

describe('distToSegment', () => {
  it('点在线段上时距离为 0', () => {
    expect(distToSegment(5, 0, 0, 0, 10, 0)).toBeCloseTo(0, 5);
  });

  it('点在投影范围内时取垂足距离', () => {
    expect(distToSegment(5, 3, 0, 0, 10, 0)).toBeCloseTo(3, 5);
  });

  it('点在投影范围外时退化为端点距离', () => {
    expect(distToSegment(-4, 3, 0, 0, 10, 0)).toBeCloseTo(5, 5);
    expect(distToSegment(14, 3, 0, 0, 10, 0)).toBeCloseTo(5, 5);
  });

  it('零长度线段退化为点距，不会除零', () => {
    const d = distToSegment(3, 4, 0, 0, 0, 0);
    expect(d).toBeCloseTo(5, 5);
    expect(Number.isFinite(d)).toBe(true);
  });
});

describe('粒子', () => {
  it('爆开指定数量，参数都在合理范围内', () => {
    const sparks = burst(400, 300, '#ffd25c', 12);
    expect(sparks).toHaveLength(12);
    for (const s of sparks) {
      expect(s.life).toBeGreaterThan(0);
      expect(s.life).toBeLessThanOrEqual(s.maxLife);
      expect(s.size).toBeGreaterThan(0);
      expect(s.color).toBe('#ffd25c');
    }
  });

  it('受重力影响下落，寿命归零后被回收', () => {
    const [s] = burst(0, 0, '#fff', 1);
    const after = stepSparks([{ ...s, vx: 0, vy: 0, life: 0.1, maxLife: 0.1 }], 0.05);
    expect(after).toHaveLength(1);
    expect(after[0].vy).toBeGreaterThan(0);
    const gone = stepSparks(after, 0.2);
    expect(gone).toHaveLength(0);
  });
});

describe('hitTest', () => {
  it('点中卡片区域算命中', () => {
    const w = walker({ x: 512, y: 596 });
    const top = 596 - STACK_H;
    expect(hitTest([w], 512, top + CARD_H / 2)).not.toBeNull();
  });

  it('点中身体区域也算命中，可点击范围远大于 64px', () => {
    const w = walker({ x: 512, y: 596 });
    expect(hitTest([w], 512, 596 - 20)).not.toBeNull();
    const height = STACK_H;
    expect(height).toBeGreaterThan(64);
  });

  it('点在卡片外返回 null', () => {
    const w = walker({ x: 512, y: 596 });
    expect(hitTest([w], 512 - CARD_W, 596 - CARD_H)).toBeNull();
    expect(hitTest([w], 512, 596 + 100)).toBeNull();
  });

  it('已倒地的丧尸不再响应点击', () => {
    const w = walker({ x: 512, y: 596, dying: 0.3 });
    expect(hitTest([w], 512, 596 - CARD_H / 2)).toBeNull();
  });

  it('重叠时优先选中后绘制的（更靠前）那只', () => {
    const back = walker({ id: 'back', x: 512, y: 596 });
    const front = walker({ id: 'front', x: 512, y: 600 });
    expect(hitTest([back, front], 512, 580)?.id).toBe('front');
  });
});
