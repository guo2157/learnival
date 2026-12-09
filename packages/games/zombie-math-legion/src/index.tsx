import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import {
  CARD_H,
  CARD_W,
  LINE_Y,
  SQUAD_Y,
  STACK_H,
  STAGE_H,
  STAGE_W,
  ZOMBIE_H,
  burst,
  fireBullet,
  hitTest,
  makeWave,
  stepBullets,
  stepSparks,
  stepWalkers,
  type Bullet,
  type Spark,
  type Walker,
} from './engine';
import './style.css';

/** 枪口：小队正上方，所有子弹都从这里射出 */
const MUZZLE_X = STAGE_W / 2;
const MUZZLE_Y = SQUAD_Y - 62;
/** 小队基础人数，之后随答题进度增长 */
const SQUAD_BASE = 3;
/** 答对后等多久进下一题，留给玩家看到弹道与倒地 */
const ADVANCE_DELAY = 780;

interface GameState {
  walkers: Walker[];
  bullets: Bullet[];
  sparks: Spark[];
  question: Question | null;
  /** 剩余提速秒数：答错后丧尸走快一点，制造压迫感 */
  hurry: number;
  /** 本题已答错次数，达到 2 次后给正确答案发光提示 */
  misses: number;
  shake: number;
  muzzle: number;
  squad: number;
  time: number;
  busy: boolean;
  finished: boolean;
}

function freshState(): GameState {
  return {
    walkers: [],
    bullets: [],
    sparks: [],
    question: null,
    hurry: 0,
    misses: 0,
    shake: 0,
    muzzle: 0,
    squad: SQUAD_BASE,
    time: 0,
    busy: false,
    finished: false,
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

function drawSky(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(0, 0, 0, STAGE_H);
  g.addColorStop(0, '#151d2e');
  g.addColorStop(0.42, '#243349');
  g.addColorStop(0.72, '#33465c');
  g.addColorStop(1, '#3d4a3a');
  c.fillStyle = g;
  c.fillRect(0, 0, STAGE_W, STAGE_H);

  // 星星：固定伪随机，避免每帧闪烁
  c.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 137) % 1000) + 12;
    const y = ((i * 79) % 260) + 20;
    const s = i % 5 === 0 ? 3 : 2;
    c.fillRect(x, y, s, s);
  }
}

function drawMoon(c: CanvasRenderingContext2D): void {
  c.save();
  c.shadowColor = 'rgba(255, 238, 178, 0.65)';
  c.shadowBlur = 70;
  c.fillStyle = '#fff6d8';
  c.beginPath();
  c.arc(846, 152, 62, 0, Math.PI * 2);
  c.fill();
  c.restore();
  // 月坑
  c.fillStyle = 'rgba(228, 214, 168, 0.6)';
  c.beginPath();
  c.arc(824, 136, 13, 0, Math.PI * 2);
  c.arc(866, 170, 9, 0, Math.PI * 2);
  c.arc(852, 122, 6, 0, Math.PI * 2);
  c.fill();
}

function drawHills(c: CanvasRenderingContext2D): void {
  c.fillStyle = '#2b3a30';
  c.beginPath();
  c.moveTo(-60, 620);
  c.quadraticCurveTo(160, 470, 430, 600);
  c.lineTo(-60, 620);
  c.closePath();
  c.fill();

  c.fillStyle = '#33452f';
  c.beginPath();
  c.moveTo(560, 630);
  c.quadraticCurveTo(820, 452, 1120, 610);
  c.lineTo(1120, 630);
  c.closePath();
  c.fill();
}

function drawGround(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(0, 600, 0, STAGE_H);
  g.addColorStop(0, '#3f4d3a');
  g.addColorStop(1, '#25301f');
  c.fillStyle = g;
  c.fillRect(0, 600, STAGE_W, STAGE_H - 600);

  // 地面纹理
  c.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 26; i++) {
    const x = ((i * 211) % 1024) + 8;
    const y = 620 + ((i * 47) % 130);
    c.fillRect(x, y, 34, 5);
  }
}

function drawLine(c: CanvasRenderingContext2D, t: number): void {
  // 防线：发光的带电铁丝网
  const pulse = 0.55 + Math.sin(t * 3) * 0.18;
  c.strokeStyle = `rgba(255, 214, 120, ${pulse})`;
  c.lineWidth = 4;
  c.setLineDash([18, 14]);
  c.beginPath();
  c.moveTo(0, LINE_Y + 6);
  c.lineTo(STAGE_W, LINE_Y + 6);
  c.stroke();
  c.setLineDash([]);

  // 立柱
  c.fillStyle = '#5b5340';
  for (let x = 40; x < STAGE_W; x += 168) {
    c.fillRect(x, LINE_Y - 10, 10, 40);
  }
}

function drawSoldier(c: CanvasRenderingContext2D, x: number, y: number, t: number, index: number): void {
  const bob = Math.sin(t * 3.2 + index * 0.8) * 3;
  c.save();
  c.translate(x, y + bob);

  // 影子
  c.fillStyle = 'rgba(0, 0, 0, 0.3)';
  c.beginPath();
  c.ellipse(0, 2, 18, 6, 0, 0, Math.PI * 2);
  c.fill();

  // 腿
  c.fillStyle = '#22304a';
  c.fillRect(-10, -22, 8, 22);
  c.fillRect(2, -22, 8, 22);
  // 躯干
  c.fillStyle = '#2f7fc0';
  c.fillRect(-13, -52, 26, 32);
  // 腰带
  c.fillStyle = '#e8f6ff';
  c.fillRect(-13, -28, 26, 6);
  // 头盔
  c.fillStyle = '#8fd0ff';
  c.fillRect(-12, -72, 24, 10);
  // 头
  c.fillStyle = '#ffe1b0';
  c.fillRect(-10, -66, 20, 20);
  // 眼睛
  c.fillStyle = '#22304a';
  c.fillRect(-5, -60, 4, 4);
  c.fillRect(2, -60, 4, 4);
  // 枪
  c.fillStyle = '#3a3a48';
  c.fillRect(8, -50, 26, 7);
  c.fillStyle = '#5c5c70';
  c.fillRect(30, -52, 8, 4);
  c.restore();
}

function drawZombie(c: CanvasRenderingContext2D, w: Walker, t: number): void {
  const alpha = w.dying > 0 ? Math.max(0, 1 - w.dying * 1.15) : 1;
  if (alpha <= 0) return;
  const swing = w.halted ? Math.sin(t * 3.4) * 2 : Math.sin(t * 6.4 + w.y * 0.03) * 5;
  const tilt = w.dying > 0 ? w.dying * 0.9 : 0;
  const jolt = w.jolt > 0 ? Math.sin(w.jolt * 62) * 7 : 0;
  const body = w.flash > 0 ? '#ffffff' : '#5f7d4e';
  const skin = w.flash > 0 ? '#ffffff' : '#a5d183';

  c.save();
  c.globalAlpha = alpha;
  c.translate(w.x + jolt, w.y);
  c.rotate(tilt);

  // 影子
  c.fillStyle = 'rgba(0, 0, 0, 0.32)';
  c.beginPath();
  c.ellipse(0, 2, 32, 10, 0, 0, Math.PI * 2);
  c.fill();

  // 腿
  c.fillStyle = '#2b3328';
  c.fillRect(-17 + swing, -46, 13, 46);
  c.fillRect(4 - swing, -46, 13, 46);
  // 躯干
  c.fillStyle = body;
  c.fillRect(-23, -98, 46, 56);
  // 破洞
  c.fillStyle = 'rgba(0, 0, 0, 0.28)';
  c.fillRect(-12, -84, 11, 11);
  c.fillRect(7, -70, 9, 9);
  // 手臂前伸
  c.fillStyle = skin;
  c.fillRect(-36, -94, 14, 13);
  c.fillRect(22, -94, 14, 13);
  // 头
  c.fillStyle = skin;
  c.fillRect(-17, -134, 34, 40);
  // 眼睛
  c.fillStyle = '#16220f';
  c.fillRect(-11, -122, 8, 8);
  c.fillRect(4, -122, 8, 8);
  // 嘴
  c.fillStyle = '#33502a';
  c.fillRect(-9, -104, 18, 6);
  // 牙
  c.fillStyle = '#e8f6d8';
  c.fillRect(-6, -104, 3, 6);
  c.fillRect(3, -104, 3, 6);

  c.restore();
}

function drawCard(c: CanvasRenderingContext2D, w: Walker, hint: boolean, t: number): void {
  if (w.dying > 0) return;
  const top = w.y - STACK_H;
  const left = w.x - CARD_W / 2;
  const jolt = w.jolt > 0 ? Math.sin(w.jolt * 62) * 7 : 0;

  c.save();
  c.translate(jolt, 0);

  // 投影
  c.fillStyle = 'rgba(0, 0, 0, 0.4)';
  roundRect(c, left, top + 9, CARD_W, CARD_H, 24);
  c.fill();

  // 发光提示
  if (hint) {
    c.save();
    c.shadowColor = 'rgba(255, 236, 120, 0.95)';
    c.shadowBlur = 26 + Math.sin(t * 5) * 12;
    c.fillStyle = '#fff8e6';
    roundRect(c, left, top, CARD_W, CARD_H, 24);
    c.fill();
    c.restore();
  }

  // 卡面
  c.fillStyle = hint ? '#fffdf2' : '#fff8e6';
  roundRect(c, left, top, CARD_W, CARD_H, 24);
  c.fill();
  c.strokeStyle = hint ? '#ffd34d' : 'rgba(120, 104, 74, 0.35)';
  c.lineWidth = hint ? 5 : 3;
  c.stroke();

  // 数字
  c.fillStyle = '#22303f';
  c.font = '900 62px "Baloo 2", "PingFang SC", system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(w.label, left + CARD_W / 2, top + CARD_H / 2 + 3);

  c.restore();
}

function drawBullets(c: CanvasRenderingContext2D, bullets: readonly Bullet[]): void {
  for (const b of bullets) {
    const sp = Math.hypot(b.vx, b.vy) || 1;
    const nx = b.vx / sp;
    const ny = b.vy / sp;
    // 拖尾
    c.strokeStyle = 'rgba(255, 214, 110, 0.35)';
    c.lineWidth = 11;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(b.x - nx * 46, b.y - ny * 46);
    c.lineTo(b.x, b.y);
    c.stroke();
    // 弹体
    c.strokeStyle = '#fff6c9';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(b.x - nx * 24, b.y - ny * 24);
    c.lineTo(b.x, b.y);
    c.stroke();
    // 弹头
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
    c.fill();
  }
}

function drawSparks(c: CanvasRenderingContext2D, sparks: readonly Spark[]): void {
  for (const s of sparks) {
    c.globalAlpha = Math.max(0, s.life / s.maxLife);
    c.fillStyle = s.color;
    c.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  }
  c.globalAlpha = 1;
}

function drawMuzzle(c: CanvasRenderingContext2D, st: GameState): void {
  if (st.muzzle <= 0) return;
  const a = st.muzzle;
  c.save();
  c.globalAlpha = a;
  c.fillStyle = 'rgba(255, 226, 130, 0.95)';
  c.beginPath();
  c.moveTo(MUZZLE_X, MUZZLE_Y - 26 * a);
  c.lineTo(MUZZLE_X + 17 * a, MUZZLE_Y);
  c.lineTo(MUZZLE_X, MUZZLE_Y + 26 * a);
  c.lineTo(MUZZLE_X - 17 * a, MUZZLE_Y);
  c.closePath();
  c.fill();
  c.restore();
}

function drawPrompt(c: CanvasRenderingContext2D, q: Question | null): void {
  if (!q) return;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // 底板
  c.font = '900 68px "Baloo 2", "PingFang SC", system-ui, sans-serif';
  const w = c.measureText(q.prompt).width + 72;
  c.fillStyle = 'rgba(12, 18, 28, 0.62)';
  roundRect(c, STAGE_W / 2 - w / 2, 128, w, 96, 28);
  c.fill();
  // 文字
  c.shadowColor = 'rgba(255, 214, 120, 0.5)';
  c.shadowBlur = 22;
  c.fillStyle = '#fff6dd';
  c.fillText(q.prompt, STAGE_W / 2, 178);
  c.restore();
}

function draw(c: CanvasRenderingContext2D, st: GameState): void {
  const t = st.time;
  c.clearRect(0, 0, STAGE_W, STAGE_H);
  c.save();
  if (st.shake > 0.01) {
    const amp = st.shake * 9;
    c.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
  }

  drawSky(c);
  drawMoon(c);
  drawHills(c);
  drawGround(c);
  drawLine(c, t);

  // 丧尸按纵坐标排序，靠后的先画，保证遮挡关系自然
  const ordered = [...st.walkers].sort((a, b) => a.y - b.y);
  const hintId = st.question && st.question.choices.length > 0 ? st.question.answer : '';
  // 同一题答错 2 次后，正确答案才发光
  const showHint = !st.busy && !st.finished && st.misses >= 2;
  for (const w of ordered) drawZombie(c, w, t);
  for (const w of ordered) {
    const hint = showHint && w.id === hintId && w.dying === 0;
    drawCard(c, w, hint, t);
  }

  drawBullets(c, st.bullets);
  drawSparks(c, st.sparks);

  // 小队
  const n = Math.max(1, st.squad);
  const gap = 46;
  const startX = STAGE_W / 2 - ((n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) drawSoldier(c, startX + i * gap, SQUAD_Y, t, i);

  drawMuzzle(c, st);
  drawPrompt(c, st.question);

  c.restore();
}

// ---------- 组件 ----------

function ZombieMathLegion({ gctx }: { gctx: GameContext }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(freshState());
  const timers = useRef<number[]>([]);
  const [seq, setSeq] = useState(0);
  const [combo, setCombo] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const started = useRef(false);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const advance = useCallback(() => {
    const st = stateRef.current;
    if (st.finished) return;
    const next = gctx.nextQuestion();
    if (!next) {
      st.finished = true;
      st.question = null;
      void gctx.finish();
      return;
    }
    st.question = next;
    st.walkers = makeWave(next.choices);
    st.bullets = [];
    st.sparks = [];
    st.hurry = 0;
    st.misses = 0;
    st.busy = false;
    st.squad = SQUAD_BASE + gctx.progress().done;
    setSeq((s) => s + 1);
    void gctx.speakQuestion(next);
  }, [gctx]);

  const pick = useCallback(
    (id: string) => {
      const st = stateRef.current;
      const q = st.question;
      if (!q || st.busy || st.finished) return;
      const r = gctx.answer(q, id);
      if (!r.correct) {
        // 只抖动 + 柔和音效，不出现任何否定文字
        gctx.sfx('wrong');
        const w = st.walkers.find((x) => x.id === id);
        if (w) w.jolt = 0.5;
        st.hurry = 2.4;
        st.misses += 1;
        st.shake = Math.min(1, st.shake + 0.35);
        setCombo(0);
        return;
      }
      st.busy = true;
      st.muzzle = 1;
      const w = st.walkers.find((x) => x.id === id);
      if (w) st.bullets.push(fireBullet(MUZZLE_X, MUZZLE_Y, w));
      if (r.firstTry) setCombo((v) => v + 1);
      if (r.levelChange === 'up') {
        setToast('升级啦 ⭐');
        later(() => setToast(null), 1300);
      }
      later(advance, ADVANCE_DELAY);
    },
    [gctx, advance, later],
  );

  // 实时循环：推丧尸、飞子弹、炸粒子、重绘
  useEffect(() => {
    const off = gctx.tick?.((dtMs) => {
      const st = stateRef.current;
      const dt = dtMs / 1000;
      st.time += dt;
      st.hurry = Math.max(0, st.hurry - dt);
      st.shake = Math.max(0, st.shake - dt * 2.4);
      st.muzzle = Math.max(0, st.muzzle - dt * 6);

      st.walkers = stepWalkers(st.walkers, dt, st.hurry > 0);

      if (st.bullets.length > 0) {
        const shot = stepBullets(st.bullets, st.walkers, dt);
        st.bullets = shot.bullets;
        for (const id of shot.hits) {
          const w = st.walkers.find((x) => x.id === id);
          if (w && w.dying === 0) {
            w.dying = 0.001;
            w.flash = 0;
            st.sparks.push(...burst(w.x, w.y - ZOMBIE_H * 0.6, '#ffd25c', 18));
            st.shake = Math.min(1, st.shake + 0.55);
            gctx.sfx('right');
          }
        }
      }
      if (st.sparks.length > 0) st.sparks = stepSparks(st.sparks, dt);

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
      draw(c, st);
    });
    return () => off?.();
  }, [gctx]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      advance();
    }
    const list = timers.current;
    return () => list.forEach((x) => window.clearTimeout(x));
  }, [advance]);

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current;
    const st = stateRef.current;
    if (!cv || !st.question || st.busy) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    // 舞台被 transform: scale() 缩放，必须换算回 1024×768 逻辑坐标
    const x = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const y = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    const target = hitTest(st.walkers, x, y);
    if (target) pick(target.id);
  };

  const q = stateRef.current.question;
  void seq;

  return (
    <div className="zm-root">
      <canvas
        ref={canvasRef}
        className="zm-canvas"
        onPointerDown={onPointerDown}
        aria-label="丧尸数学军团：点选丧尸头顶的答案卡开火，答对即可击倒丧尸"
        role="application"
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
