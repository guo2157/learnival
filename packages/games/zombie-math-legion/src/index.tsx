import { useCallback, useEffect, useRef, useState } from 'react';
import type { Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import './style.css';

/** 舞台 1024×768；丧尸从远处推进到防线前停下，纯视觉压力，不做任何扣人惩罚 */
const FIELD_TOP = 250;
const CEASE_Y = 470;
const SQUAD_BASE = 3;
/** 丧尸推进速度：像素/秒。刻意很慢，答完题前不会走到线 */
const SHAMBLE = 24;
/** 车道横向布局：1024 舞台内均分，卡片宽 200、间距 40 */
const CARD_W = 200;
const LANE_GAP = 40;
const STAGE_W = 1024;
const laneX = (lane: number, count: number) =>
  (STAGE_W - (count * CARD_W + (count - 1) * LANE_GAP)) / 2 + lane * (CARD_W + LANE_GAP);

interface Walker {
  id: string;
  label: string;
  x: number;
  y: number;
  lane: number;
}

function ZombieMathLegion({ ctx }: { ctx: GameContext }) {
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [misses, setMisses] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [killed, setKilled] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [walkers, setWalkers] = useState<Walker[]>([]);
  const [muzzle, setMuzzle] = useState(0);
  const busy = useRef(false);
  const started = useRef(false);
  const timers = useRef<number[]>([]);
  const walkersRef = useRef<Walker[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const advance = useCallback(() => {
    const next = ctx.nextQuestion();
    if (!next) {
      void ctx.finish();
      return;
    }
    setQ(next);
    setSeq((s) => s + 1);
    setMisses(0);
    setKilled(null);
    setShake(null);
    busy.current = false;
    // 每道题把选项排成一列推进的丧尸，错开纵向位置形成队列
    const count = next.choices.length;
    const list: Walker[] = next.choices.map((c, i) => ({
      id: c.id,
      label: c.label,
      x: laneX(i, count),
      // 相邻车道错开一点纵向起点，看起来像不整齐的尸群
      y: FIELD_TOP + i * 12,
      lane: i,
    }));
    walkersRef.current = list;
    setWalkers(list);
    void ctx.speakQuestion(next);
  }, [ctx]);

  // 实时推进：用 SDK 的统一 rAF 钩子，卸载时取消订阅
  useEffect(() => {
    const off = ctx.tick?.((dtMs) => {
      if (busy.current) return;
      let changed = false;
      const next = walkersRef.current.map((w) => {
        if (w.y >= CEASE_Y) return w;
        changed = true;
        return { ...w, y: Math.min(CEASE_Y, w.y + (SHAMBLE * dtMs) / 1000) };
      });
      if (changed) {
        walkersRef.current = next;
        setWalkers(next);
      }
    });
    return () => off?.();
  }, [ctx]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      advance();
    }
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, [advance]);

  const onPick = (choiceId: string) => {
    if (!q || busy.current) return;
    const r = ctx.answer(q, choiceId);
    if (!r.correct) {
      // 只抖动 + 柔和音效，不出现任何否定文字
      ctx.sfx('wrong');
      setShake((s) => ({ id: choiceId, n: (s?.n ?? 0) + 1 }));
      setCombo(0);
      setMisses((m) => m + 1);
      return;
    }
    busy.current = true;
    ctx.sfx('pop');
    setMuzzle((m) => m + 1);
    setKilled(choiceId);
    if (r.firstTry) setCombo((c) => c + 1);
    if (r.levelChange === 'up') {
      later(() => ctx.sfx('levelup'), 300);
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    later(advance, 1100);
  };

  const done = ctx.progress().done;
  const squad = Array.from({ length: SQUAD_BASE + done }, (_, i) => i);

  return (
    <div className="zm-root">
      <div className="zm-sky" />
      <div className="zm-moon" />
      <div className="zm-hill zm-hill-a" />
      <div className="zm-hill zm-hill-b" />
      <Hud ctx={ctx} combo={combo} onReplay={q ? () => void ctx.speakQuestion(q) : undefined} />
      {q && (
        <>
          <div className="zm-prompt" key={`p${seq}`}>{q.prompt}</div>
          <div className="zm-field" key={`f${seq}`}>
            {walkers.map((w) => {
              const isHit = killed === w.id;
              const hint = misses >= 2 && q.answer === w.id && killed === null;
              const shaking = shake?.id === w.id;
              return (
                <button
                  type="button"
                  key={shaking ? `z${w.id}-${shake?.n}` : `z${w.id}`}
                  className={`zm-zombie${isHit ? ' zm-down' : ''}${hint ? ' lv-hint' : ''}${shaking ? ' lv-shake' : ''}`}
                  style={{ top: `${w.y}px`, left: `${w.x}px`, zIndex: 10 + w.lane }}
                  onPointerDown={() => onPick(w.id)}
                  aria-label={`选项 ${w.label}`}
                >
                  <span className="zm-body" aria-hidden="true">🧟</span>
                  <span className="zm-card">{w.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <div className="zm-tracer" key={`m${muzzle}`} />
      <div className="zm-line" />
      <div className="zm-squad" aria-hidden="true">
        {squad.map((i) => (
          <span className="zm-soldier" key={i}>🪖</span>
        ))}
      </div>
      <Toast text={toast} />
    </div>
  );
}

const game: GameModule = {
  mount(el, ctx) {
    return mountReact(el, <ZombieMathLegion ctx={ctx} />);
  },
};

export default game;
