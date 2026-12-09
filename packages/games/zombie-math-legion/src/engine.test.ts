import { describe, expect, it } from 'vitest';
import {
  BATTLE_PAD,
  BATTLE_W,
  BRUTE_SPEED,
  GATE_X,
  LINE_Y,
  MAX_DRAWN,
  SLOT_DX,
  START_ARMY,
  ZOMBIE_SPEED,
  applyHits,
  applyOp,
  makeZombie,
  parseGate,
  rowCounts,
  soldierPositions,
  squadSlots,
  stepBullets,
  stepZombies,
  volley,
  volleyInterval,
  type Bullet,
  type Zombie,
} from './engine';

function zombie(patch: Partial<Zombie> = {}): Zombie {
  return { id: 1, x: GATE_X, y: 200, hp: 1, maxHp: 1, kind: 'walker', hurt: 0, ...patch };
}

describe('applyOp', () => {
  it('加法累加、减法递减', () => {
    expect(applyOp('+', 5, 10)).toBe(15);
    expect(applyOp('-', 4, 10)).toBe(6);
  });

  it('人数不会减到负数', () => {
    expect(applyOp('-', 9, 4)).toBe(0);
    expect(applyOp('-', 999, 0)).toBe(0);
  });

  it('人数上限 999', () => {
    expect(applyOp('+', 9, 999)).toBe(999);
    expect(applyOp('+', 100, 950)).toBe(999);
  });
});

describe('parseGate', () => {
  it('解析加法门', () => {
    expect(parseGate('12 + 5 = ?')).toEqual({ op: '+', value: 5 });
  });

  it('解析减法门（半角与全角减号都要认）', () => {
    expect(parseGate('12 - 5 = ?')).toEqual({ op: '-', value: 5 });
    expect(parseGate('12 − 5 = ?')).toEqual({ op: '-', value: 5 });
  });

  it('容忍多余空格', () => {
    expect(parseGate('  8  +  3 = ?  ')).toEqual({ op: '+', value: 3 });
  });

  it('格式不匹配时返回 null，不会乱解析', () => {
    expect(parseGate('形状配对')).toBeNull();
    expect(parseGate('12 + 5')).toBeNull();
    expect(parseGate('')).toBeNull();
  });
});

describe('rowCounts', () => {
  it('20 人 5 行按 1:3:4:5:7 分配，总和等于人数', () => {
    const rows = rowCounts(20, 5);
    expect(rows).toEqual([1, 3, 4, 5, 7]);
    expect(rows.reduce((a, b) => a + b, 0)).toBe(20);
  });

  it('84 人 6 行按 4:8:12:16:20:24 分配', () => {
    const rows = rowCounts(84, 6);
    expect(rows).toEqual([4, 8, 12, 16, 20, 24]);
    expect(rows.reduce((a, b) => a + b, 0)).toBe(84);
  });

  it('任意人数都能精确分配，不丢也不多', () => {
    for (let n = 1; n <= 84; n++) {
      const rows = Math.max(1, Math.ceil(Math.sqrt(n)));
      const counts = rowCounts(n, Math.min(6, rows));
      expect(counts.reduce((a, b) => a + b, 0)).toBe(n);
      expect(counts.every((v) => v >= 1)).toBe(true);
    }
  });

  it('非法输入返回空数组', () => {
    expect(rowCounts(0, 3)).toEqual([]);
    expect(rowCounts(5, 0)).toEqual([]);
  });
});

describe('squadSlots', () => {
  it('1 人时只有一排一个位置，且横向居中', () => {
    const slots = squadSlots(1);
    expect(slots).toHaveLength(1);
    expect(slots[0].x).toBe(0);
    expect(slots[0].y).toBe(0);
  });

  it('6 人排成 3 行，形成朝上的楔形（越往后越宽）', () => {
    const slots = squadSlots(6);
    expect(slots).toHaveLength(6);
    const rows = new Map<number, number>();
    for (const s of slots) rows.set(s.y, (rows.get(s.y) ?? 0) + 1);
    const widths = [...rows.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    expect(widths).toEqual([1, 2, 3]);
  });

  it('同一行内相邻两人横向间距等于 SLOT_DX', () => {
    const slots = squadSlots(3);
    const lastRow = slots.filter((s) => s.y === Math.max(...slots.map((v) => v.y)));
    if (lastRow.length >= 2) {
      expect(lastRow[1].x - lastRow[0].x).toBeCloseTo(SLOT_DX, 5);
    }
  });

  it('人数超过绘制上限时只画 84 个，不会无限增长', () => {
    expect(squadSlots(500)).toHaveLength(MAX_DRAWN);
  });

  it('0 人或负数时没有任何位置', () => {
    expect(squadSlots(0)).toEqual([]);
    expect(squadSlots(-5)).toEqual([]);
  });
});

describe('soldierPositions', () => {
  it('全部落在战场范围内，不会越到答题纸那一侧', () => {
    for (const army of [1, 6, 20, 40, 84, 200]) {
      for (const s of soldierPositions(army)) {
        expect(s.x).toBeGreaterThanOrEqual(BATTLE_PAD - 0.001);
        expect(s.x).toBeLessThanOrEqual(BATTLE_W - BATTLE_PAD + 0.001);
      }
    }
  });

  it('人数少时整体居中于枪口中线', () => {
    const slots = soldierPositions(1);
    expect(slots[0].x).toBeCloseTo(GATE_X, 5);
  });
});

describe('makeZombie', () => {
  it('小丧尸 1 血，大块头 3 血', () => {
    expect(makeZombie(1, 100, 'walker').maxHp).toBe(1);
    expect(makeZombie(2, 100, 'brute').maxHp).toBe(3);
  });

  it('初始在屏幕上方之外，血量满格', () => {
    const z = makeZombie(1, 100);
    expect(z.y).toBe(-60);
    expect(z.hp).toBe(z.maxHp);
    expect(z.hurt).toBe(0);
  });
});

describe('stepZombies', () => {
  it('按各自速度向下推进', () => {
    const [w] = stepZombies([zombie({ y: 100 })], 1).zombies;
    expect(w.y).toBeCloseTo(100 + ZOMBIE_SPEED, 5);
    const [b] = stepZombies([zombie({ y: 100, kind: 'brute' })], 1).zombies;
    expect(b.y).toBeCloseTo(100 + BRUTE_SPEED, 5);
  });

  it('大块头比小丧尸慢', () => {
    expect(BRUTE_SPEED).toBeLessThan(ZOMBIE_SPEED);
  });

  it('抵达防线即记一次换命并从列表移除', () => {
    const r = stepZombies([zombie({ y: LINE_Y - 1 })], 1);
    expect(r.breaches).toBe(1);
    expect(r.zombies).toHaveLength(0);
  });

  it('多只同时压线时换命数等于只数', () => {
    const list = [zombie({ id: 1, y: LINE_Y - 1 }), zombie({ id: 2, y: LINE_Y - 1 }), zombie({ id: 3, y: 100 })];
    const r = stepZombies(list, 1);
    expect(r.breaches).toBe(2);
    expect(r.zombies).toHaveLength(1);
  });

  it('已经死亡的丧尸不再参与推进', () => {
    const r = stepZombies([zombie({ hp: 0 })], 1);
    expect(r.zombies).toHaveLength(0);
    expect(r.breaches).toBe(0);
  });

  it('受击闪白按秒衰减，不会变成负数', () => {
    const [z] = stepZombies([zombie({ hurt: 0.1 })], 0.3).zombies;
    expect(z.hurt).toBe(0);
  });
});

describe('volleyInterval', () => {
  it('人越多齐射越密', () => {
    expect(volleyInterval(60)).toBeLessThan(volleyInterval(10));
  });

  it('有下限，不会糊成一道光墙', () => {
    expect(volleyInterval(1000)).toBe(0.24);
  });

  it('人少时有上限', () => {
    expect(volleyInterval(0)).toBe(0.92);
  });
});

describe('volley', () => {
  it('一人一发：6 人就射 6 发，40 人就射 40 发', () => {
    expect(volley(soldierPositions(6), 1)).toHaveLength(6);
    expect(volley(soldierPositions(40), 1)).toHaveLength(40);
  });

  it('弹道纯垂直：vx 恒为 0，vy 向上', () => {
    for (const b of volley(soldierPositions(10), 1)) {
      expect(b.vy).toBeLessThan(0);
      expect('vx' in b).toBe(false);
    }
  });

  it('子弹 x 与士兵 x 一致，不追踪、不拐弯', () => {
    const slots = soldierPositions(8);
    const bullets = volley(slots, 1);
    slots.forEach((s, i) => expect(bullets[i].x).toBeCloseTo(s.x, 5));
  });

  it('id 连续递增，便于区分', () => {
    const bullets = volley(soldierPositions(4), 100);
    expect(bullets.map((b) => b.id)).toEqual([100, 101, 102, 103]);
  });

  it('没有士兵就没有子弹', () => {
    expect(volley([], 1)).toEqual([]);
  });
});

describe('stepBullets', () => {
  it('命中正上方的小丧尸，一次即击杀（1 血）', () => {
    const z = zombie({ x: 300, y: 300, hp: 1 });
    const b: Bullet = { id: 1, x: 300, y: 420, vy: -620, life: 2 };
    const r = stepBullets([b], [z], 0.2);
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].hp).toBe(0);
    expect(r.bullets).toHaveLength(0);
  });

  it('大块头挨一发只掉 1 血，不会一枪死', () => {
    const z = zombie({ x: 300, y: 300, kind: 'brute', hp: 3, maxHp: 3 });
    const b: Bullet = { id: 1, x: 300, y: 420, vy: -620, life: 2 };
    const r = stepBullets([b], [z], 0.2);
    expect(r.hits[0].hp).toBe(2);
  });

  it('横向偏离超过半个身位时打不中', () => {
    const z = zombie({ x: 300, y: 300 });
    const b: Bullet = { id: 1, x: 400, y: 420, vy: -620, life: 2 };
    const r = stepBullets([b], [z], 0.2);
    expect(r.hits).toHaveLength(0);
    expect(r.bullets).toHaveLength(1);
  });

  it('单帧跨过丧尸也能命中（防隧道效应）', () => {
    // 本帧从 y=800 一路飞到 y=-400，端点都远在丧尸之外
    const z = zombie({ x: 300, y: 300 });
    const b: Bullet = { id: 1, x: 300, y: 800, vy: -30000, life: 2 };
    const r = stepBullets([b], [z], 0.04);
    expect(r.hits).toHaveLength(1);
  });

  it('子弹在丧尸下方且尚未接触时不命中', () => {
    const z = zombie({ x: 300, y: 100 });
    const b: Bullet = { id: 1, x: 300, y: 400, vy: -620, life: 2 };
    const r = stepBullets([b], [z], 0.01);
    expect(r.hits).toHaveLength(0);
  });

  it('寿命耗尽的子弹被回收，避免无限累积', () => {
    const b: Bullet = { id: 1, x: 300, y: 700, vy: -620, life: 0.01 };
    const r = stepBullets([b], [], 0.02);
    expect(r.bullets).toHaveLength(0);
  });

  it('已经 0 血的丧尸不会被重复计入命中', () => {
    const z = zombie({ x: 300, y: 300, hp: 0 });
    const b: Bullet = { id: 1, x: 300, y: 340, vy: -620, life: 2 };
    const r = stepBullets([b], [z], 0.01);
    expect(r.hits).toHaveLength(0);
  });
});

describe('applyHits', () => {
  it('把剩余血量写回，并标记受击闪白', () => {
    const z = zombie({ id: 1, x: 300, y: 300, kind: 'brute', hp: 3, maxHp: 3 });
    const r = applyHits([z], [{ id: 1, hp: 2 }]);
    expect(r.killed).toEqual([]);
    expect(r.zombies[0].hp).toBe(2);
    expect(r.zombies[0].hurt).toBeGreaterThan(0);
  });

  it('血量归零的丧尸进入击杀名单并从列表移除', () => {
    const z = zombie({ id: 7, hp: 1 });
    const r = applyHits([z], [{ id: 7, hp: 0 }]);
    expect(r.killed).toEqual([7]);
    expect(r.zombies).toHaveLength(0);
  });

  it('同一只被多发子弹命中时取最小剩余血量', () => {
    const z = zombie({ id: 1, kind: 'brute', hp: 3, maxHp: 3 });
    const r = applyHits([z], [
      { id: 1, hp: 2 },
      { id: 1, hp: 1 },
    ]);
    expect(r.zombies[0].hp).toBe(1);
  });

  it('没有命中时原样返回新数组，不修改入参', () => {
    const z = zombie();
    const list = [z];
    const r = applyHits(list, []);
    expect(r.killed).toEqual([]);
    expect(r.zombies).toHaveLength(1);
    expect(r.zombies).not.toBe(list);
  });
});

describe('起始条件', () => {
  it('起始人数为正，否则开局就没有队伍', () => {
    expect(START_ARMY).toBeGreaterThan(0);
  });

  it('防线在战场下方，丧尸有足够的推进距离', () => {
    expect(LINE_Y).toBeGreaterThan(300);
  });
});
