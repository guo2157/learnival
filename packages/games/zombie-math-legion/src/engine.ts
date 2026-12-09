/**
 * 丧尸数学军团的战斗内核：纯计算，不碰 DOM、不碰计时器、不碰随机。
 * 世界坐标固定 1024×768，与门户舞台一致；所有函数接收状态返回新状态，便于单测。
 */

export const STAGE_W = 1024;
export const STAGE_H = 768;
/** 横屏分区：左半是战场（路 + 门 + 小队），右半是答题纸 */
export const BATTLE_W = 560;
/** 战场离屏幕边缘的安全留白 */
export const BATTLE_PAD = 64;

/** 防线：丧尸走到这里就和一名士兵同归于尽 */
export const LINE_Y = 470;
/** 小队最前排的脚底位置 */
export const SQUAD_TOP_Y = 528;
/** 门停下弹题的位置 */
export const GATE_STOP_Y = 236;
/** 门与题目共用的横向中心：战场正中 */
export const GATE_X = BATTLE_W / 2;
/** 门生成的起点（屏幕上方之外） */
export const GATE_SPAWN_Y = -140;

/** 起始人数 */
export const START_ARMY = 10;
/** 小丧尸推进速度，像素/秒 */
export const ZOMBIE_SPEED = 34;
/** 大块头更慢但更耐打 */
export const BRUTE_SPEED = 22;
/** 丧尸生成间隔，秒 */
export const SPAWN_INTERVAL = 3.4;

/** 楔形阵：最多 6 行、最多画 84 人 */
export const SLOT_DX = 34;
export const SLOT_DY = 26;
export const MAX_ROWS = 6;
export const MAX_DRAWN = 84;

/** 子弹 */
export const BULLET_SPEED = 620;
export const BULLET_DAMAGE = 1;
/** 齐射间隔：人越多越密，但有下限 */
export function volleyInterval(army: number): number {
  return Math.max(0.24, Math.min(0.92, 0.92 - army * 0.011));
}

export interface Slot {
  x: number;
  y: number;
}

export type ZombieKind = 'walker' | 'brute';

export interface Zombie {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  kind: ZombieKind;
  /** 受击闪白剩余秒数 */
  hurt: number;
}

export interface Bullet {
  id: number;
  x: number;
  y: number;
  vy: number;
  /** 剩余寿命秒，飞出场外后回收 */
  life: number;
}

export interface Gate {
  op: '+' | '-';
  value: number;
  /** 门牌当前的纵坐标 */
  y: number;
}

/** 血量钳制在 0–999，减法不会变负 */
export function applyOp(op: '+' | '-', value: number, army: number): number {
  const next = op === '+' ? army + value : army - value;
  return Math.max(0, Math.min(999, next));
}

/** 从题目 prompt（形如 `12 - 5 = ?`）里抽出门的符号与数值；格式不匹配返回 null */
export function parseGate(prompt: string): { op: '+' | '-'; value: number } | null {
  const m = /^(\d+)\s*([+\-\u2212])\s*(\d+)\s*=\s*\?$/.exec(prompt.trim());
  if (!m) return null;
  return { op: m[2] === '+' ? '+' : '-', value: Number(m[3]) };
}

/**
 * 每行人数：按 1,2,3… 的宽度权重分配。
 * 20 人 → [1,3,4,5,7]；84 人 6 行 → [4,8,12,16,20,24]，与原项目数值一致。
 */
export function rowCounts(count: number, rows: number): number[] {
  if (rows <= 0 || count <= 0) return [];
  const T = (rows * (rows + 1)) / 2;
  const exact = Array.from({ length: rows }, (_, r) => (count * (r + 1)) / T);
  const out = exact.map((v) => Math.max(1, Math.floor(v)));
  let sum = out.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (sum < count) {
    out[order[k % order.length].i] += 1;
    sum += 1;
    k += 1;
  }
  while (sum > count) {
    let maxI = 0;
    for (let i = 1; i < rows; i++) if (out[i] > out[maxI]) maxI = i;
    if (out[maxI] <= 1) break;
    out[maxI] -= 1;
    sum -= 1;
  }
  return out;
}

/** 阵型在战场内可用的最大横向跨度 */
export const SQUAD_MAX_SPREAD = BATTLE_W - 2 * BATTLE_PAD;

/**
 * 楔形阵型：返回每名士兵相对枪口中线的偏移（y 向下为正）。
 * 人数多到最宽一行放不下时，按比例压缩横向间距——宁可挤一点，也不让队伍越出战场。
 */
export function squadSlots(army: number): Slot[] {
  const count = Math.min(Math.max(0, Math.floor(army)), MAX_DRAWN);
  if (count === 0) return [];
  const rows = Math.min(MAX_ROWS, Math.max(1, Math.ceil(Math.sqrt(count))));
  const counts = rowCounts(count, rows);
  const widest = Math.max(...counts);
  // 理想间距是 SLOT_DX，放不下就等比压缩（只有 1 人时无需压缩）
  const dx = widest > 1 ? Math.min(SLOT_DX, SQUAD_MAX_SPREAD / (widest - 1)) : SLOT_DX;
  const slots: Slot[] = [];
  counts.forEach((n, r) => {
    for (let i = 0; i < n; i++) {
      slots.push({ x: (i - (n - 1) / 2) * dx, y: r * SLOT_DY });
    }
  });
  return slots;
}

/** 把相对偏移落到世界坐标；靠边时整队内移，保证不出屏 */
export function soldierPositions(army: number, baseX = GATE_X, baseY = SQUAD_TOP_Y): Slot[] {
  const slots = squadSlots(army);
  if (slots.length === 0) return [];
  const minX = Math.min(...slots.map((s) => s.x));
  const maxX = Math.max(...slots.map((s) => s.x));
  let cx = baseX;
  // 靠边时整队内移：只在战场范围内留白，不越到答题纸那一侧
  if (cx + minX < BATTLE_PAD) cx = BATTLE_PAD - minX;
  if (cx + maxX > BATTLE_W - BATTLE_PAD) cx = BATTLE_W - BATTLE_PAD - maxX;
  return slots.map((s) => ({ x: cx + s.x, y: baseY + s.y }));
}

/** 生成一只丧尸；小丧尸 1 血，大块头 3 血 */
export function makeZombie(id: number, x: number, kind: ZombieKind = 'walker', y = -60): Zombie {
  const hp = kind === 'brute' ? 3 : 1;
  return { id, x, y, hp, maxHp: hp, kind, hurt: 0 };
}

export interface ZombieStep {
  zombies: Zombie[];
  /** 本帧撞到防线的数量，每个都要和一名士兵换命 */
  breaches: number;
}

/** 逐帧推进：走到防线即消失并计一次换命 */
export function stepZombies(zombies: readonly Zombie[], dtSec: number): ZombieStep {
  let breaches = 0;
  const out: Zombie[] = [];
  for (const z of zombies) {
    if (z.hp <= 0) continue;
    const speed = z.kind === 'brute' ? BRUTE_SPEED : ZOMBIE_SPEED;
    const y = z.y + speed * dtSec;
    if (y >= LINE_Y) {
      breaches += 1;
      continue;
    }
    out.push({ ...z, y, hurt: Math.max(0, z.hurt - dtSec) });
  }
  return { zombies: out, breaches };
}

/**
 * 齐射：每名士兵各打一发，弹道纯垂直（vx = 0），不追踪、不拐弯。
 * 打不到任何丧尸的子弹也会射出，飞出屏幕后由寿命回收。
 */
export function volley(shooters: readonly Slot[], startId: number, speed = BULLET_SPEED): Bullet[] {
  return shooters.map((s, i) => ({
    id: startId + i,
    x: s.x,
    y: s.y - 14,
    vy: -speed,
    life: 2.2,
  }));
}

export interface BulletHit {
  id: number;
  hp: number;
}

export interface BulletStep {
  bullets: Bullet[];
  hits: BulletHit[];
}

/** 子弹飞行一步；命中判定按本帧位移线段扫过丧尸躯干，避免低帧率穿模 */
export function stepBullets(
  bullets: readonly Bullet[],
  zombies: readonly Zombie[],
  dtSec: number,
): BulletStep {
  const hits: BulletHit[] = [];
  const hpMap = new Map<number, number>();
  for (const z of zombies) if (z.hp > 0) hpMap.set(z.id, z.hp);
  const remain: Bullet[] = [];

  for (const b of bullets) {
    const life = b.life - dtSec;
    if (life <= 0) continue;
    const ny = b.y + b.vy * dtSec;
    const lo = Math.min(b.y, ny);
    const hi = Math.max(b.y, ny);

    let hitId: number | null = null;
    for (const z of zombies) {
      if ((hpMap.get(z.id) ?? 0) <= 0) continue;
      // 横向：只打正上方，半个身位内
      if (Math.abs(z.x - b.x) > 30) continue;
      // 纵向：丧尸躯干占 y-70 到 y
      if (hi < z.y - 70 || lo > z.y) continue;
      hitId = z.id;
      break;
    }

    if (hitId !== null) {
      const hp = (hpMap.get(hitId) ?? 0) - BULLET_DAMAGE;
      hpMap.set(hitId, hp);
      hits.push({ id: hitId, hp });
      continue;
    }
    remain.push({ ...b, y: ny, life });
  }
  return { bullets: remain, hits };
}

/** 把命中结果写回丧尸列表，返回存活列表与被击杀的 id */
export function applyHits(
  zombies: readonly Zombie[],
  hits: readonly BulletHit[],
): { zombies: Zombie[]; killed: number[] } {
  if (hits.length === 0) return { zombies: [...zombies], killed: [] };
  // 同一只可能被多颗子弹命中，取最小剩余血量
  const hpMap = new Map<number, number>();
  for (const h of hits) {
    const prev = hpMap.get(h.id);
    hpMap.set(h.id, prev === undefined ? h.hp : Math.min(prev, h.hp));
  }
  const killed: number[] = [];
  const out: Zombie[] = [];
  for (const z of zombies) {
    const hp = hpMap.get(z.id);
    if (hp === undefined) {
      out.push(z);
      continue;
    }
    if (hp <= 0) {
      killed.push(z.id);
      continue;
    }
    out.push({ ...z, hp, hurt: 0.18 });
  }
  return { zombies: out, killed };
}
