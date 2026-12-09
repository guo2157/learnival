import { useCallback, useEffect, useRef, useState } from 'react';
import type { Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, cssVars, mountReact } from '@learnival/game-sdk/react';
import './style.css';

const COLORS = ['#FF6B6B', '#FFC93C', '#4ECDC4', '#7C6CF0'];

function MathBalloon({ ctx }: { ctx: GameContext }) {
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [misses, setMisses] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [popped, setPopped] = useState<string | null>(null);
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
    setPopped(null);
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
      ctx.sfx('wrong');
      setShake((s) => ({ id: choiceId, n: (s?.n ?? 0) + 1 }));
      setCombo(0);
      setMisses((m) => m + 1);
      return;
    }
    busy.current = true;
    ctx.sfx('pop');
    setPopped(choiceId);
    if (r.firstTry) setCombo((c) => c + 1);
    if (r.levelChange === 'up') {
      later(() => ctx.sfx('levelup'), 300);
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    later(advance, 900);
  };

  return (
    <div className="mb-root">
      <div className="mb-cloud c1" />
      <div className="mb-cloud c2" />
      <div className="mb-ground" />
      <Hud ctx={ctx} combo={combo} onReplay={q ? () => void ctx.speakQuestion(q) : undefined} />
      {q && (
        <>
          <div className="mb-prompt" key={`p${seq}`}>{q.prompt}</div>
          <div className="mb-balloons" key={`b${seq}`}>
            {q.choices.map((c, i) => {
              const isPopped = popped === c.id;
              const flyAway = popped !== null && !isPopped;
              const hint = misses >= 2 && c.id === q.answer && popped === null;
              const shaking = shake?.id === c.id;
              return (
                <div
                  key={c.id}
                  className={`mb-float${flyAway ? ' mb-away' : ''}`}
                  style={{ animationDelay: `${i * 0.12}s, ${0.8 + i * 0.3}s` }}
                >
                  <button
                    type="button"
                    key={shaking ? `s${shake?.n}` : 'idle'}
                    className={`mb-balloon${isPopped ? ' mb-pop' : ''}${hint ? ' lv-hint' : ''}${shaking ? ' lv-shake' : ''}`}
                    style={cssVars({ '--c': COLORS[i % COLORS.length] })}
                    onPointerDown={() => onPick(c.id)}
                    aria-label={c.label}
                  >
                    <span className="mb-num">{c.label}</span>
                  </button>
                  <div className={`mb-string${isPopped ? ' mb-hide' : ''}`} />
                </div>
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
    return mountReact(el, <MathBalloon ctx={ctx} />);
  },
};

export default game;
