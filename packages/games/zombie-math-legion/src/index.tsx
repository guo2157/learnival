import { useCallback, useEffect, useRef, useState } from 'react';
import type { Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import './style.css';

/** 小队常驻的基础人数；每答对一题补一名，纯视觉反馈 */
const BASE_SQUAD = 3;

function ZombieMathLegion({ ctx }: { ctx: GameContext }) {
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [misses, setMisses] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [downed, setDowned] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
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
    setQ(next);
    setSeq((s) => s + 1);
    setMisses(0);
    setDowned(null);
    setShake(null);
    busy.current = false;
    void ctx.speakQuestion(next);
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
    setDowned(choiceId);
    if (r.firstTry) setCombo((c) => c + 1);
    if (r.levelChange === 'up') {
      later(() => ctx.sfx('levelup'), 300);
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    later(advance, 1000);
  };

  const done = ctx.progress().done;
  const squad = Array.from({ length: BASE_SQUAD + done }, (_, i) => i);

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
            {q.choices.map((c, i) => {
              const isDown = downed === c.id;
              const hint = misses >= 2 && c.id === q.answer && downed === null;
              const shaking = shake?.id === c.id;
              return (
                <button
                  type="button"
                  key={shaking ? `z${c.id}-${shake?.n}` : `z${c.id}`}
                  className={`zm-zombie${isDown ? ' zm-down' : ''}${hint ? ' lv-hint' : ''}${shaking ? ' lv-shake' : ''}`}
                  style={{ animationDelay: `${i * 0.08}s` }}
                  onPointerDown={() => onPick(c.id)}
                  aria-label={`选项 ${c.label}`}
                >
                  <span className="zm-body" aria-hidden="true">🧟</span>
                  <span className="zm-card">{c.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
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
