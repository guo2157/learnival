import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import {
  BATTLE_PAD,
  BATTLE_W,
  GATE_SPAWN_Y,
  GATE_STOP_Y,
  GATE_X,
  LINE_Y,
  STAGE_H,
  STAGE_W,
  START_ARMY,
  SPAWN_INTERVAL,
  applyHits,
  applyOp,
  makeZombie,
  parseGate,
  soldierPositions,
  stepBullets,
  stepZombies,
  volley,
  volleyInterval,
  type Bullet,
  type Gate,
  type Zombie,
} from './engine';
import './style.css';

/** 唯一的三支强调色：暖灯只给「光与人数」，薄荷只给「加与正确」，番茄只给「减与告急」 */
const C = {
  ink: '#1b1830',
  ink2: '#241f3d',
  dusk: '#332c56',
  dusk2: '#453d6e',
  paper: '#fdf8ee',
  paperShade: '#efe6d4',
  paperRule: '#cbbfa8',
  chalk: '#eef0ea',
  ui: '#b9b2d0',
  uiDim: '#8b83a8',
  lantern: '#ffc25c',
  lanternHi: '#ffd98a',
  mint: '#3ec48b',
  tomato: '#ff6a5a',
};

/** 右半区：答题纸 */
const SHEET_X = BATTLE_W + 16;
const SHEET_W = STAGE_W - SHEET_X - 16;

/** 贴纸键帽：3 列 × 4 行 */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '确定'] as const;
const KEY_W = 126;
const KEY_H = 62;
const KEY_GX = 10;
const KEY_GY = 10;
const KEYS_X0 = SHEET_X + (SHEET_W - (3 * KEY_W + 2 * KEY_GX)) / 2;
const KEYS_Y0 = 356;

function keyRect(i: number): { x: number; y: number; w: number; h: number } {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return {
    x: KEYS_X0 + col * (KEY_W + KEY_GX),
    y: KEYS_Y0 + row * (KEY_H + KEY_GY),
    w: KEY_W,
    h: KEY_H,
  };
}

function inRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

type Phase = 'march' | 'ask' | 'clear' | 'dead';

interface GameState {
  army: number;
  zombies: Zombie[];
  bullets: Bullet[];
  sparks: Spark[];
  gate: Gate | null;
  gateY: number;
  question: Question | null;
  input: string;
  phase: Phase;
  marchLeft: number;
  clearLeft: number;
  deadLeft: number;
  wrongShake: number;
  wrongCount: number;
  correctFlash: number;
  hurtFlash: number;
  shake: number;
  time: number;
  spawnTimer: number;
  volleyTimer: number;
  nextZid: number;
  nextBid: number;
  cleared: number;
  total: number;
  dead: boolean;
  finished: boolean;
  keyPress: Record<string, number>;
}

function createState(): GameState {
  return {
    army: START_ARMY,
    zombies: [],
    bullets: [],
    sparks: [],
    gate: null,
    gateY: GATE_SPAWN_Y,
    question: null,
    input: '',
    phase: 'march',
    marchLeft: 3.2,
    clearLeft: 0,
    deadLeft: 0,
    wrongShake: 0,
    wrongCount: 0,
    correctFlash: 0,
    hurtFlash: 0,
    shake: 0,
    time: 0,
    spawnTimer: 0.9,
    volleyTimer: 0.4,
    nextZid: 1,
    nextBid: 1,
    cleared: 0,
    total: 10,
    dead: false,
    finished: false,
    keyPress: {},
  };
}

// ---------- 绘制辅助 ----------

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

/** 撕边纸：上下边缘是锯齿，像从小学生作业本上撕下来的一页 */
function tornPaper(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, teeth = 26, depth = 5): void {
  c.beginPath();
  c.moveTo(x, y + depth);
  const step = w / teeth;
  for (let i = 0; i < teeth; i++) {
    const px = x + step * i;
    c.lineTo(px + step / 2, y + (i % 2 === 0 ? 0 : depth * 2));
    c.lineTo(px + step, y + depth);
  }
  c.lineTo(x + w, y + h - depth);
  for (let i = teeth - 1; i >= 0; i--) {
    const px = x + step * i;
    c.lineTo(px + step / 2, y + h - (i % 2 === 0 ? 0 : depth * 2));
    c.lineTo(px, y + h - depth);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

const numFont = (px: number) => `800 ${px}px "LV Baloo", "Baloo 2", "PingFang SC", "Microsoft YaHei", sans-serif`;
const uiFont = (px: number) => `${px}px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;

// ---------- 战场 ----------

function drawWorld(c: CanvasRenderingContext2D, t: number, danger: boolean): void {
  // 夜空
  const g = c.createLinearGradient(0, 0, 0, STAGE_H);
  g.addColorStop(0, C.ink);
  g.addColorStop(0.5, C.ink2);
  g.addColorStop(1, C.dusk);
  c.fillStyle = g;
  c.fillRect(0, 0, BATTLE_W, STAGE_H);

  // 层叠剪影：远山与近丘
  c.fillStyle = '#2a2445';
  c.beginPath();
  c.moveTo(-40, 420);
  c.lineTo(90, 330);
  c.lineTo(200, 400);
  c.lineTo(320, 320);
  c.lineTo(440, 402);
  c.lineTo(600, 340);
  c.lineTo(600, 500);
  c.lineTo(-40, 500);
  c.closePath();
  c.fill();

  c.fillStyle = C.dusk2;
  c.beginPath();
  c.moveTo(-40, 470);
  c.lineTo(120, 410);
  c.lineTo(260, 470);
  c.lineTo(400, 408);
  c.lineTo(600, 468);
  c.lineTo(600, 620);
  c.lineTo(-40, 620);
  c.closePath();
  c.fill();

  // 被手电照亮的土路：上窄下宽的梯形
  const road = c.createLinearGradient(0, 300, 0, STAGE_H);
  road.addColorStop(0, '#3a3360');
  road.addColorStop(1, '#4d4478');
  c.fillStyle = road;
  c.beginPath();
  c.moveTo(GATE_X - 68, 300);
  c.lineTo(GATE_X + 68, 300);
  c.lineTo(GATE_X + 236, STAGE_H);
  c.lineTo(GATE_X - 236, STAGE_H);
  c.closePath();
  c.fill();

  // 路面碎石
  c.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let i = 0; i < 22; i++) {
    const py = 330 + ((i * 71) % 420);
    const spread = 70 + ((py - 300) / 468) * 170;
    const px = GATE_X + ((i * 137) % 200) - 100;
    if (Math.abs(px - GATE_X) < spread) c.fillRect(px, py, 9, 3);
  }

  // 防线：虚线，告急时转番茄色并流动
  const dashed = (t * (danger ? 46 : 0)) % 28;
  c.save();
  c.strokeStyle = danger ? C.tomato : C.lantern;
  c.globalAlpha = danger ? 0.9 : 0.5;
  c.lineWidth = 4;
  c.setLineDash([16, 12]);
  c.lineDashOffset = -dashed;
  c.beginPath();
  c.moveTo(BATTLE_PAD - 30, LINE_Y);
  c.lineTo(BATTLE_W - BATTLE_PAD + 30, LINE_Y);
  c.stroke();
  c.restore();

  // 手电光池
  const pool = c.createRadialGradient(GATE_X, LINE_Y + 40, 10, GATE_X, LINE_Y + 40, 220);
  pool.addColorStop(0, 'rgba(255, 194, 92, 0.16)');
  pool.addColorStop(1, 'rgba(255, 194, 92, 0)');
  c.fillStyle = pool;
  c.fillRect(0, LINE_Y - 180, BATTLE_W, 380);

  // 右侧分割：战场到纸的过渡
  const seam = c.createLinearGradient(BATTLE_W - 30, 0, BATTLE_W + 16, 0);
  seam.addColorStop(0, 'rgba(27, 24, 48, 0)');
  seam.addColorStop(1, C.paper);
  c.fillStyle = seam;
  c.fillRect(BATTLE_W - 30, 0, 46, STAGE_H);
}

function drawZombie(c: CanvasRenderingContext2D, z: Zombie, t: number): void {
  const bob = Math.sin(t * 5 + z.id) * 2;
  const scale = z.kind === 'brute' ? 1.24 : 1;
  c.save();
  c.translate(z.x, z.y + bob);
  c.scale(scale, scale);

  // 影子
  c.fillStyle = 'rgba(0, 0, 0, 0.35)';
  c.beginPath();
  c.ellipse(0, 0, 20, 6, 0, 0, Math.PI * 2);
  c.fill();

  const body = z.hurt > 0 ? '#ffffff' : z.kind === 'brute' ? '#4a3a63' : '#3f5a38';
  const skin = z.hurt > 0 ? '#ffffff' : z.kind === 'brute' ? '#8a7a6a' : '#7ea868';

  // 腿
  c.fillStyle = '#241f35';
  c.fillRect(-11, -26, 8, 26);
  c.fillRect(3, -26, 8, 26);
  // 躯干
  c.fillStyle = body;
  c.fillRect(-15, -58, 30, 34);
  // 手臂
  c.fillStyle = skin;
  c.fillRect(-24, -56, 9, 9);
  c.fillRect(15, -56, 9, 9);
  // 头
  c.fillStyle = skin;
  c.fillRect(-11, -80, 22, 24);
  // 眼睛
  c.fillStyle = z.hurt > 0 ? '#333' : '#ffd25c';
  c.fillRect(-7, -72, 5, 5);
  c.fillRect(2, -72, 5, 5);

  c.restore();

  // 大块头血条
  if (z.kind === 'brute' && z.hp < z.maxHp) {
    const w = 46;
    const x = z.x - w / 2;
    const y = z.y - 96;
    c.fillStyle = 'rgba(0, 0, 0, 0.5)';
    c.fillRect(x, y, w, 6);
    c.fillStyle = C.tomato;
    c.fillRect(x, y, (w * z.hp) / z.maxHp, 6);
  }
}

function drawSoldier(c: CanvasRenderingContext2D, x: number, y: number, t: number, i: number): void {
  const bob = Math.sin(t * 3.4 + i * 0.7) * 1.4;
  c.save();
  c.translate(x, y + bob);

  c.fillStyle = 'rgba(0, 0, 0, 0.32)';
  c.beginPath();
  c.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
  c.fill();

  // 腿
  c.fillStyle = '#22304a';
  c.fillRect(-7, -13, 5, 13);
  c.fillRect(2, -13, 5, 13);
  // 躯干
  c.fillStyle = '#2f7fc0';
  c.fillRect(-9, -32, 18, 20);
  // 腰带
  c.fillStyle = '#e8f6ff';
  c.fillRect(-9, -18, 18, 4);
  // 头
  c.fillStyle = '#ffe1b0';
  c.fillRect(-7, -42, 14, 12);
  // 头盔
  c.fillStyle = '#8fd0ff';
  c.fillRect(-8, -46, 16, 6);
  // 枪
  c.fillStyle = '#3a3a48';
  c.fillRect(5, -32, 15, 4);

  c.restore();
}

function drawBullet(c: CanvasRenderingContext2D, b: Bullet): void {
  c.strokeStyle = 'rgba(255, 217, 138, 0.35)';
  c.lineWidth = 8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(b.x, b.y + 26);
  c.lineTo(b.x, b.y);
  c.stroke();
  c.strokeStyle = '#fff6c9';
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(b.x, b.y + 14);
  c.lineTo(b.x, b.y);
  c.stroke();
}

/** 纸门牌：+n 薄荷带 / −n 番茄带，牌下方点阵是数字的物理化 */
function drawGate(c: CanvasRenderingContext2D, gate: Gate, y: number): void {
  const w = 108;
  const h = 132;
  const x = GATE_X - w / 2;
  const plus = gate.op === '+';

  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.5)';
  c.shadowBlur = 20;
  c.shadowOffsetY = 8;
  tornPaper(c, x, y, w, h, C.paper, 10, 4);
  c.restore();

  // 彩带
  c.fillStyle = plus ? C.mint : C.tomato;
  c.fillRect(x + 6, y + 14, w - 12, 34);

  // 运算符 + 数值
  c.fillStyle = '#ffffff';
  c.font = numFont(30);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(`${plus ? '+' : '−'}${gate.value}`, GATE_X, y + 32);

  // 点阵：把数值画成一个个小圆，让 6 岁的孩子能「看见」数字大小
  const dots = Math.min(gate.value, 12);
  const cols = 4;
  const r = 5;
  const gap = 15;
  const startY = y + 66;
  for (let i = 0; i < dots; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const dx = GATE_X - ((cols - 1) * gap) / 2 + col * gap;
    c.beginPath();
    c.arc(dx, startY + row * gap, r, 0, Math.PI * 2);
    c.fillStyle = plus ? C.mint : C.tomato;
    c.globalAlpha = 0.85;
    c.fill();
    c.globalAlpha = 1;
  }

  // 门柱
  c.fillStyle = C.dusk2;
  c.fillRect(GATE_X - 74, y + 10, 10, h - 10);
  c.fillRect(GATE_X + 64, y + 10, 10, h - 10);
}

function drawSpark(c: CanvasRenderingContext2D, s: Spark): void {
  c.globalAlpha = Math.max(0, s.life / s.max);
  c.fillStyle = s.color;
  c.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  c.globalAlpha = 1;
}

function drawBattleHud(c: CanvasRenderingContext2D, st: GameState): void {
  // 门进度点：结构即进度，不写 3/8
  const dots = Math.max(1, Math.min(st.total, 12));
  const gap = 18;
  const startX = 24;
  for (let i = 0; i < dots; i++) {
    c.beginPath();
    c.arc(startX + i * gap, 26, 5, 0, Math.PI * 2);
    c.fillStyle = i < st.cleared ? C.lantern : 'rgba(255, 255, 255, 0.2)';
    c.fill();
  }

  // 人数：小人图标 + 数字，告急时转番茄色
  const danger = st.army <= 4;
  c.fillStyle = danger ? C.tomato : C.lantern;
  c.font = numFont(34);
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.fillText(String(st.army), BATTLE_W - 34, 34);
  // 小人
  c.beginPath();
  c.arc(BATTLE_W - 96, 24, 7, 0, Math.PI * 2);
  c.fill();
  c.fillRect(BATTLE_W - 104, 33, 16, 16);
  c.font = uiFont(13);
  c.textAlign = 'right';
  c.fillStyle = C.uiDim;
  c.fillText('人数', BATTLE_W - 26, 62);

  if (danger) {
    c.fillStyle = C.tomato;
    c.font = uiFont(15);
    c.textAlign = 'center';
    c.globalAlpha = 0.6 + Math.sin(st.time * 6) * 0.4;
    c.fillText('小心！', GATE_X, 150);
    c.globalAlpha = 1;
  }
}

// ---------- 答题纸 ----------

function drawSheet(c: CanvasRenderingContext2D, st: GameState, hint: string): void {
  // 纸底
  c.fillStyle = C.paperShade;
  c.fillRect(SHEET_X - 8, 0, SHEET_W + 16, STAGE_H);
  tornPaper(c, SHEET_X, 18, SHEET_W, STAGE_H - 36, C.paper, 22, 6);

  if (st.dead) {
    c.fillStyle = C.tomato;
    c.font = numFont(40);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('队伍走散了', SHEET_X + SHEET_W / 2, 220);
    c.fillStyle = C.uiDim;
    c.font = uiFont(16);
    c.fillText('本局结束', SHEET_X + SHEET_W / 2, 274);
    return;
  }

  const q = st.question;
  if (!q) {
    c.fillStyle = C.uiDim;
    c.font = uiFont(18);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('队伍正在前进…', SHEET_X + SHEET_W / 2, 200);
    return;
  }

  const cx = SHEET_X + SHEET_W / 2;

  // 算式：把 "12 - 5 = ?" 显示成 "12 − 5 ="，等号右边留给下方虚线框
  c.fillStyle = C.ink;
  c.font = numFont(44);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const expr = q.prompt.replace(/=\s*\?/, '=').replace(/-/g, '−').replace(/\s+/g, ' ').trim();
  c.fillText(expr, cx, 114);

  // 答案框：虚线，填了就有粗圆数字
  const bw = 196;
  const bh = 84;
  const bx = cx - bw / 2;
  const by = 168;
  c.save();
  c.setLineDash([10, 8]);
  c.lineWidth = 3;
  c.strokeStyle = st.correctFlash > 0 ? C.mint : C.paperRule;
  roundRect(c, bx, by, bw, bh, 14);
  c.stroke();
  c.restore();
  if (st.correctFlash > 0) {
    c.save();
    c.lineWidth = 5;
    c.strokeStyle = C.mint;
    roundRect(c, bx - 3, by - 3, bw + 6, bh + 6, 16);
    c.stroke();
    c.restore();
  }
  c.fillStyle = C.ink;
  c.font = numFont(52);
  c.fillText(st.input || '', cx, by + bh / 2 + 2);

  // 提示行
  c.font = uiFont(16);
  c.textAlign = 'center';
  c.fillStyle = st.correctFlash > 0 ? C.mint : C.uiDim;
  c.fillText(hint, cx, 284);

  // 贴纸键盘
  const dim = st.correctFlash > 0 ? 0.42 : 1;
  c.globalAlpha = dim;
  KEYS.forEach((label, i) => {
    const r = keyRect(i);
    const pressed = st.keyPress[label] !== undefined;
    const sink = pressed ? 3 : 0;
    const isConfirm = label === '确定';
    const isClear = label === '清除';
    const face = isConfirm ? C.mint : isClear ? C.paperShade : '#ffffff';
    const text = isConfirm ? '#ffffff' : C.ink;

    // 底面阴影
    c.fillStyle = isConfirm ? '#2b9c6c' : C.paperRule;
    roundRect(c, r.x, r.y + 4, r.w, r.h, 12);
    c.fill();
    // 键帽
    c.fillStyle = face;
    roundRect(c, r.x, r.y + sink, r.w, r.h, 12);
    c.fill();
    c.strokeStyle = 'rgba(120, 104, 74, 0.22)';
    c.lineWidth = 2;
    c.stroke();

    c.fillStyle = text;
    c.font = label.length > 1 ? uiFont(20) : numFont(30);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + sink + 1);
  });
  c.globalAlpha = 1;
}

function draw(c: CanvasRenderingContext2D, st: GameState, hint: string): void {
  c.clearRect(0, 0, STAGE_W, STAGE_H);
  c.save();
  if (st.shake > 0.01) {
    const amp = st.shake * 8;
    c.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
  }

  const danger = st.zombies.some((z) => z.y > LINE_Y - 90);
  drawWorld(c, st.time, danger);

  // 门
  if (st.gate) drawGate(c, st.gate, st.gateY);

  // 丧尸（靠前的后画）
  const sorted = [...st.zombies].sort((a, b) => a.y - b.y);
  for (const z of sorted) drawZombie(c, z, st.time);

  // 小队：楔形阵
  const slots = soldierPositions(st.army);
  slots.forEach((s, i) => drawSoldier(c, s.x, s.y, st.time, i));

  // 子弹
  for (const b of st.bullets) drawBullet(c, b);
  for (const s of st.sparks) drawSpark(c, s);

  // 受击红闪
  if (st.hurtFlash > 0) {
    c.fillStyle = `rgba(255, 106, 90, ${st.hurtFlash * 0.18})`;
    c.fillRect(0, 0, BATTLE_W, STAGE_H);
  }

  drawBattleHud(c, st);
  c.restore();

  drawSheet(c, st, hint);
}

// ---------- 组件 ----------

function ZombieMathLegion({ gctx }: { gctx: GameContext }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef<GameState>(createState());
  const timers = useRef<number[]>([]);
  const [combo, setCombo] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const started = useRef(false);
  const hintRef = useRef('算一算，填入答案');

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  /** 出下一题；没有题了就结算 */
  const askNext = useCallback(() => {
    const s = st.current;
    if (s.finished) return;
    const next = gctx.nextQuestion();
    if (!next) {
      s.finished = true;
      s.question = null;
      s.gate = null;
      void gctx.finish();
      return;
    }
    s.question = next;
    s.input = '';
    s.wrongCount = 0;
    s.correctFlash = 0;
    const g = parseGate(next.prompt);
    s.gate = g ? { op: g.op, value: g.value, y: 0 } : null;
    s.gateY = GATE_STOP_Y;
    s.phase = 'ask';
    hintRef.current = '算一算，填入答案';
    void gctx.speakQuestion(next);
  }, [gctx]);

  /** 提交答案 */
  const submit = useCallback(() => {
    const s = st.current;
    const q = s.question;
    if (!q || s.phase !== 'ask' || s.dead) return;
    if (s.input === '') {
      hintRef.current = '先填上答案哦';
      return;
    }
    const r = gctx.answer(q, s.input);
    if (!r.correct) {
      s.wrongCount += 1;
      s.wrongShake = 0.42;
      s.input = '';
      const g = parseGate(q.prompt);
      const base = q.prompt.split(/[+\-−]/)[0].trim();
      hintRef.current =
        s.wrongCount >= 2 && g
          ? g.op === '+'
            ? `从 ${base} 往后数 ${g.value} 下`
            : `从 ${base} 往前数 ${g.value} 下`
          : '再算一次';
      gctx.sfx('wrong');
      return;
    }
    // 答对：人数按门值更新，门飘走，队伍继续
    const g = parseGate(q.prompt);
    if (g) s.army = applyOp(g.op, g.value, s.army);
    s.cleared += 1;
    s.correctFlash = 1;
    s.phase = 'clear';
    s.clearLeft = 0.95;
    hintRef.current = '答对啦，队伍出发';
    if (r.firstTry) setCombo((v) => v + 1);
    if (r.levelChange === 'up') {
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    gctx.sfx('right');
    // 门向上飘出
    later(() => {
      const s2 = st.current;
      if (s2.phase === 'clear') {
        s2.gate = null;
        s2.question = null;
      }
    }, 700);
  }, [gctx, later]);

  /** 键盘输入 */
  const press = useCallback(
    (label: string) => {
      const s = st.current;
      if (s.dead || s.phase !== 'ask' || s.correctFlash > 0) return;
      s.keyPress[label] = s.time;
      if (label === '清除') {
        s.input = s.input.slice(0, -1);
        return;
      }
      if (label === '确定') {
        submit();
        return;
      }
      if (s.input.length >= 3) return;
      s.input = s.input === '0' ? label : s.input + label;
    },
    [submit],
  );

  // 帧循环
  useEffect(() => {
    const off = gctx.tick?.((dtMs) => {
      const s = st.current;
      const dt = dtMs / 1000;
      s.time += dt;
      s.wrongShake = Math.max(0, s.wrongShake - dt);
      s.correctFlash = Math.max(0, s.correctFlash - dt * 0.9);
      s.hurtFlash = Math.max(0, s.hurtFlash - dt * 1.6);
      s.shake = Math.max(0, s.shake - dt * 2.6);
      // 键帽按压反馈 120ms
      for (const k of Object.keys(s.keyPress)) {
        if (s.time - s.keyPress[k] > 0.12) delete s.keyPress[k];
      }

      if (s.dead) {
        s.deadLeft -= dt;
        if (s.deadLeft <= 0 && !s.finished) {
          s.finished = true;
          void gctx.finish();
        }
        s.sparks = stepSparks(s.sparks, dt);
        paint();
        return;
      }

      // 阶段推进
      if (s.phase === 'march') {
        s.marchLeft -= dt;
        stepWorld(dt);
        // stepWorld 里可能因为换命而阵亡，此时不再出题
        if (s.marchLeft <= 0 && !s.dead && s.phase === 'march') askNext();
      } else if (s.phase === 'ask') {
        // 世界暂停：与原项目一致，答题时不推进、不扣人
        if (s.sparks.length > 0) s.sparks = stepSparks(s.sparks, dt);
      } else if (s.phase === 'clear') {
        s.clearLeft -= dt;
        // 门向上飘
        if (s.gate) s.gateY = Math.max(GATE_SPAWN_Y, s.gateY - dt * 420);
        stepWorld(dt);
        if (s.clearLeft <= 0) {
          s.phase = 'march';
          s.marchLeft = 3.2;
        }
      }

      paint();
    });
    return () => off?.();

    function stepSparks(list: Spark[], d: number): Spark[] {
      const out: Spark[] = [];
      for (const sp of list) {
        const life = sp.life - d;
        if (life <= 0) continue;
        out.push({ ...sp, x: sp.x + sp.vx * d, y: sp.y + sp.vy * d, vy: sp.vy + 620 * d, life });
      }
      return out;
    }

    function stepWorld(d: number): void {
      const s = st.current;
      // 丧尸推进
      const zr = stepZombies(s.zombies, d);
      s.zombies = zr.zombies;
      if (s.sparks.length > 0) s.sparks = stepSparks(s.sparks, d);
      if (zr.breaches > 0) {
        // 一命换一命
        s.army = Math.max(0, s.army - zr.breaches);
        s.hurtFlash = 1;
        s.shake = 1;
        gctx.sfx('wrong');
        for (let i = 0; i < zr.breaches; i++) {
          for (let k = 0; k < 10; k++) {
            const ang = (Math.PI * 2 * k) / 10;
            s.sparks.push({
              x: GATE_X + (Math.random() - 0.5) * 120,
              y: LINE_Y,
              vx: Math.cos(ang) * 150,
              vy: Math.sin(ang) * 150 - 60,
              life: 0.5,
              max: 0.5,
              color: C.tomato,
              size: 4,
            });
          }
        }
        if (s.army <= 0) {
          s.dead = true;
          s.phase = 'dead';
          s.deadLeft = 1.8;
          s.gate = null;
          s.question = null;
          return;
        }
      }

      // 生成丧尸
      s.spawnTimer -= d;
      if (s.spawnTimer <= 0) {
        s.spawnTimer = SPAWN_INTERVAL * (0.75 + Math.random() * 0.5);
        const kind = Math.random() < 0.18 ? 'brute' : 'walker';
        const x = BATTLE_PAD + 40 + Math.random() * (BATTLE_W - 2 * BATTLE_PAD - 80);
        s.zombies.push(makeZombie(s.nextZid++, x, kind, -60));
      }

      // 齐射：一人一发，纯垂直
      const shooters = soldierPositions(s.army);
      s.volleyTimer -= d;
      if (s.volleyTimer <= 0 && shooters.length > 0) {
        s.volleyTimer = volleyInterval(s.army);
        const b = volley(shooters, s.nextBid);
        s.nextBid += b.length;
        s.bullets = s.bullets.concat(b);
      }

      // 子弹与命中
      if (s.bullets.length > 0) {
        const br = stepBullets(s.bullets, s.zombies, d);
        s.bullets = br.bullets;
        if (br.hits.length > 0) {
          // 先在移除前记下位置，击杀时才能在该处炸开粒子
          const where = new Map<number, { x: number; y: number }>();
          for (const z of s.zombies) where.set(z.id, { x: z.x, y: z.y - 50 });
          const ar = applyHits(s.zombies, br.hits);
          s.zombies = ar.zombies;
          for (const id of ar.killed) {
            const p = where.get(id);
            if (!p) continue;
            for (let k = 0; k < 12; k++) {
              const ang = (Math.PI * 2 * k) / 12;
              const sp = 90 + Math.random() * 160;
              s.sparks.push({
                x: p.x,
                y: p.y,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp - 60,
                life: 0.42,
                max: 0.42,
                color: k % 3 === 0 ? C.mint : C.lantern,
                size: 3 + Math.random() * 3,
              });
            }
          }
        }
      }
    }

    function paint(): void {
      const cv = canvasRef.current;
      if (!cv) return;
      const cw = cv.clientWidth;
      const ch = cv.clientHeight;
      if (cw === 0 || ch === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const wpx = Math.round(cw * dpr);
      const hpx = Math.round(ch * dpr);
      if (cv.width !== wpx || cv.height !== hpx) {
        cv.width = wpx;
        cv.height = hpx;
      }
      const c = cv.getContext('2d');
      if (!c) return;
      c.setTransform((cw / STAGE_W) * dpr, 0, 0, (ch / STAGE_H) * dpr, 0, 0);
      c.textBaseline = 'middle';
      draw(c, st.current, hintRef.current);
    }
  }, [gctx, askNext]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      st.current.total = gctx.questionsPerRound;
      // 字体加载后再画一次，避免第一帧用回退字体
      void document.fonts?.load('800 40px "LV Baloo"').catch(() => undefined);
      askNext();
    }
    const list = timers.current;
    return () => list.forEach((x) => window.clearTimeout(x));
  }, [askNext]);

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    const s = st.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    // 舞台被 transform: scale() 缩放，必须换算回 1024×768 逻辑坐标
    const x = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const y = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    if (s.dead) return;
    const idx = KEYS.findIndex((_, i) => inRect(x, y, keyRect(i)));
    if (idx >= 0) press(KEYS[idx]);
  };

  const q = st.current.question;

  return (
    <div className="zm-root">
      <canvas
        ref={canvasRef}
        className="zm-canvas"
        onPointerDown={onPointerDown}
        role="application"
        aria-label="丧尸数学军团：小队自动开枪，走到算术门前停下，用数字键盘填空，答对才加减人数"
      />
      <Hud ctx={gctx} combo={combo} onReplay={q ? () => void gctx.speakQuestion(q) : undefined} />
      <Toast text={toast} />
    </div>
  );
}

const game: GameModule = {
  mount(el, ctx) {
    return mountReact(el, <ZombieMathLegion gctx={ctx} />);
  },
};

export default game;
