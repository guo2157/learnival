import { useCallback, useEffect, useRef, useState } from 'react';
import { SEATS_PER_CAR, type Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import { Engine } from './Engine';
import './style.css';

const CAR_COLORS = ['#ffc93c', '#4ecdc4'];

function readPayload(q: Question | null) {
  const p = q?.payload ?? {};
  const count = typeof p.count === 'number' ? p.count : Number(q?.answer ?? 0);
  return {
    count,
    emoji: typeof p.emoji === 'string' ? p.emoji : '🐱',
    name: typeof p.name === 'string' ? p.name : '小动物',
    cars: Math.max(1, Math.ceil(count / SEATS_PER_CAR)),
  };
}

function CountTrain({ ctx }: { ctx: GameContext }) {
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [misses, setMisses] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [solved, setSolved] = useState(false);
  /** 孩子点过的座位，按点击顺序排列；序号 = 下标 + 1 */
  const [counted, setCounted] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const countedRef = useRef<number[]>([]);
  const busy = useRef(false);
  const started = useRef(false);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const advance = useCallback(() => {
    const next = ctx.nextQuestion();
    if (!next) {
      void ctx.finish();
      return;
    }
    countedRef.current = [];
    setCounted([]);
    setQ(next);
    setSeq((s) => s + 1);
    setMisses(0);
    setShake(null);
    setSolved(false);
    busy.current = false;
    // 等火车开进站再读题
    later(() => void ctx.speakQuestion(next), 700);
  }, [ctx, later]);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      advance();
    }
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, [advance]);

  const { count, emoji, name, cars } = readPayload(q);

  /** 点一只小动物：标上序号并读出来，帮助孩子一一对应地数。不算作答 */
  const onTapSeat = (seat: number) => {
    if (solved || countedRef.current.includes(seat)) return;
    const list = [...countedRef.current, seat];
    countedRef.current = list;
    setCounted(list);
    ctx.sfx('pop');
    void ctx.speak(String(list.length));
  };

  const onPick = (choiceId: string) => {
    if (!q || busy.current) return;
    const r = ctx.answer(q, choiceId);
    if (!r.correct) {
      ctx.sfx('wrong');
      setShake((s) => ({ id: choiceId, n: (s?.n ?? 0) + 1 }));
      setCombo(0);
      setMisses((m) => m + 1);
      if (countedRef.current.length === 0) later(() => void ctx.speak('点一点小动物，一个一个数'), 500);
      return;
    }
    busy.current = true;
    ctx.sfx('right');
    setSolved(true);
    if (r.firstTry) setCombo((c) => c + 1);
    void ctx.speak(`对啦，一共${count}只${name}！`);
    if (r.levelChange === 'up') {
      later(() => ctx.sfx('levelup'), 600);
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    later(advance, 2300);
  };

  return (
    <div className="ct-root">
      <div className="ct-hill h1" />
      <div className="ct-hill h2" />
      <Hud ctx={ctx} combo={combo} onReplay={q ? () => void ctx.speakQuestion(q) : undefined} />
      {q && (
        <>
          <div className="ct-prompt" key={`p${seq}`}>
            数一数，有几只 <span className="ct-prompt-emoji">{emoji}</span>？
          </div>

          <div className="ct-track">
            <div className={`ct-train${solved ? ' ct-leave' : ''}`} key={`t${seq}`}>
              <Engine />
              {Array.from({ length: cars }, (_, car) => (
                <div className="ct-car" key={car} style={{ background: CAR_COLORS[car % CAR_COLORS.length] }}>
                  {Array.from({ length: SEATS_PER_CAR }, (_, i) => {
                    const seat = car * SEATS_PER_CAR + i;
                    if (seat >= count) return <div className="ct-seat empty" key={seat} />;
                    const order = counted.indexOf(seat);
                    return (
                      <button
                        type="button"
                        key={seat}
                        className={`ct-seat${order >= 0 ? ' counted' : ''}`}
                        onPointerDown={() => onTapSeat(seat)}
                        aria-label={order >= 0 ? `第 ${order + 1} 只` : name}
                      >
                        <span className="ct-animal">{emoji}</span>
                        {order >= 0 && <span className="ct-badge">{order + 1}</span>}
                      </button>
                    );
                  })}
                  <span className="ct-wheel w1" />
                  <span className="ct-wheel w2" />
                </div>
              ))}
            </div>
            <div className="ct-rail" />
          </div>

          <div className="ct-choices" key={`c${seq}`}>
            {q.choices.map((c, i) => {
              const isAnswer = c.id === q.answer;
              const shaking = shake?.id === c.id;
              const cls = [
                'ct-num',
                solved && isAnswer ? 'right' : '',
                solved && !isAnswer ? 'faded' : '',
                shaking ? 'lv-shake' : '',
                misses >= 2 && isAnswer && !solved ? 'lv-hint' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  type="button"
                  key={shaking ? `${c.id}-s${shake?.n}` : c.id}
                  className={cls}
                  style={{ animationDelay: `${0.6 + i * 0.08}s` }}
                  onPointerDown={() => onPick(c.id)}
                  aria-label={c.label}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </>
      )}
      <Toast text={toast} />
    </div>
  );
}

const game: GameModule = {
  mount(el, ctx) {
    return mountReact(el, <CountTrain ctx={ctx} />);
  },
};

export default game;
