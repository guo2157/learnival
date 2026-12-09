import { useCallback, useEffect, useRef, useState } from 'react';
import type { Question } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import './style.css';

function WordListen({ ctx }: { ctx: GameContext }) {
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [misses, setMisses] = useState(0);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [solved, setSolved] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busy = useRef(false);
  const started = useRef(false);
  const speakToken = useRef(0);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const say = useCallback(
    async (question: Question) => {
      const token = ++speakToken.current;
      setSpeaking(true);
      try {
        await ctx.speakQuestion(question);
      } finally {
        if (token === speakToken.current) setSpeaking(false);
      }
    },
    [ctx],
  );

  const advance = useCallback(() => {
    const next = ctx.nextQuestion();
    if (!next) {
      void ctx.finish();
      return;
    }
    setQ(next);
    setSeq((s) => s + 1);
    setMisses(0);
    setShake(null);
    setSolved(false);
    busy.current = false;
    later(() => void say(next), 300);
  }, [ctx, later, say]);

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
      setMisses((m) => m + 1);
      later(() => void say(q), 500);
      return;
    }
    busy.current = true;
    ctx.sfx('right');
    setSolved(true);
    later(() => void say(q), 350);
    if (r.levelChange === 'up') {
      later(() => ctx.sfx('levelup'), 900);
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    later(advance, 1800);
  };

  const zhRaw = q?.payload?.zh;
  const zh = typeof zhRaw === 'string' ? zhRaw : '';

  return (
    <div className="wl-root">
      <Hud ctx={ctx} />
      {q && (
        <>
          <button
            type="button"
            className={`wl-speaker${speaking ? ' speaking' : ''}`}
            onClick={() => void say(q)}
            aria-label="再听一遍"
          >
            🔊
          </button>
          <div className="wl-cards" key={`c${seq}`}>
            {q.choices.map((c, i) => {
              const isAnswer = c.id === q.answer;
              const shaking = shake?.id === c.id;
              const cls = [
                'wl-card',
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
                  style={{ animationDelay: `${i * 0.08}s` }}
                  onPointerDown={() => onPick(c.id)}
                  aria-label={solved ? c.label : `图片 ${i + 1}`}
                >
                  <span className="wl-emoji">{c.image}</span>
                  {solved && isAnswer && (
                    <span className="wl-word">
                      <b>{c.label}</b>
                      <small>{zh}</small>
                    </span>
                  )}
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
    return mountReact(el, <WordListen ctx={ctx} />);
  },
};

export default game;
