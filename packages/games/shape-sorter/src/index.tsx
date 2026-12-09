import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { SHAPES, type Question, type ShapeKind } from '@learnival/content';
import type { GameContext, GameModule } from '@learnival/game-sdk';
import { Hud, Toast, mountReact } from '@learnival/game-sdk/react';
import { ShapeSvg } from './ShapeSvg';
import './style.css';

interface DragStart {
  x: number;
  y: number;
  scale: number;
  pointerId: number;
}

function ShapeSorter({ ctx }: { ctx: GameContext }) {
  const [q, setQ] = useState<Question | null>(null);
  const [seq, setSeq] = useState(0);
  const [misses, setMisses] = useState(0);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [solved, setSolved] = useState(false);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [returning, setReturning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const pieceRef = useRef<HTMLDivElement>(null);
  const holeRefs = useRef(new Map<string, HTMLDivElement>());
  const start = useRef<DragStart | null>(null);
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
    holeRefs.current.clear();
    setQ(next);
    setSeq((s) => s + 1);
    setMisses(0);
    setShake(null);
    setSolved(false);
    setDrag(null);
    setReturning(false);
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

  const piece = (q?.payload?.piece ?? 'circle') as ShapeKind;
  const color = (q?.payload?.color ?? '#FF6B6B') as string;

  const bounce = () => {
    start.current = null;
    setReturning(true);
    setDrag(null);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!q || solved || busy.current || start.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const root = rootRef.current;
    // 舞台被 transform: scale() 缩放，位移要除以缩放比例
    const scale = root && root.offsetWidth > 0 ? root.getBoundingClientRect().width / root.offsetWidth : 1;
    start.current = { x: e.clientX, y: e.clientY, scale: scale || 1, pointerId: e.pointerId };
    setReturning(false);
    setDrag({ dx: 0, dy: 0 });
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.pointerId) return;
    setDrag({ dx: (e.clientX - s.x) / s.scale, dy: (e.clientY - s.y) / s.scale });
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.pointerId || !q || !pieceRef.current) return;
    start.current = null;
    const pr = pieceRef.current.getBoundingClientRect();
    const cx = pr.left + pr.width / 2;
    const cy = pr.top + pr.height / 2;
    let hit: string | null = null;
    for (const [id, el] of holeRefs.current) {
      const r = el.getBoundingClientRect();
      if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) {
        hit = id;
        break;
      }
    }
    if (!hit) {
      bounce();
      return;
    }
    const r = ctx.answer(q, hit);
    if (!r.correct) {
      ctx.sfx('wrong');
      setShake((sh) => ({ id: hit as string, n: (sh?.n ?? 0) + 1 }));
      setMisses((m) => m + 1);
      bounce();
      return;
    }
    busy.current = true;
    ctx.sfx('right');
    setSolved(true);
    setDrag(null);
    void ctx.speak(`对啦，这是${SHAPES[piece].zh}！`);
    if (r.levelChange === 'up') {
      later(() => ctx.sfx('levelup'), 400);
      setToast('升级啦 ⭐');
      later(() => setToast(null), 1300);
    }
    later(advance, 1600);
  };

  const pieceStyle = drag
    ? { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.08)`, transition: 'none' }
    : { transform: 'translate(0, 0)', transition: returning ? 'transform 0.35s cubic-bezier(0.3, 1.4, 0.5, 1)' : 'none' };

  return (
    <div className="ss-root" ref={rootRef}>
      <Hud ctx={ctx} onReplay={q ? () => void ctx.speakQuestion(q) : undefined} />
      {q && (
        <>
          <div className="ss-prompt" key={`p${seq}`}>{q.prompt}</div>
          <div className="ss-holes" key={`h${seq}`}>
            {q.choices.map((c) => {
              const kind = c.id as ShapeKind;
              const isTarget = c.id === q.answer;
              const shaking = shake?.id === c.id;
              return (
                <div
                  key={shaking ? `${c.id}-s${shake?.n}` : c.id}
                  ref={(el) => {
                    if (el) holeRefs.current.set(c.id, el);
                  }}
                  className={`ss-hole${shaking ? ' lv-shake' : ''}${misses >= 2 && isTarget && !solved ? ' lv-hint' : ''}`}
                  onClick={() => void ctx.speak(SHAPES[kind].zh)}
                >
                  {solved && isTarget ? (
                    <div className="ss-filled">
                      <ShapeSvg kind={kind} size={130} fill={color} stroke="rgba(0,0,0,0.15)" />
                    </div>
                  ) : (
                    <ShapeSvg kind={kind} size={130} stroke="#b9a98f" dashed />
                  )}
                </div>
              );
            })}
          </div>
          <div className="ss-tray">
            {!solved && (
              <div
                key={`piece${seq}`}
                ref={pieceRef}
                className={`ss-piece${drag ? ' dragging' : ''}`}
                style={pieceStyle}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={bounce}
              >
                <ShapeSvg kind={piece} size={160} fill={color} stroke="rgba(0,0,0,0.15)" />
              </div>
            )}
          </div>
        </>
      )}
      <Toast text={toast} />
    </div>
  );
}

const game: GameModule = {
  mount(el, ctx) {
    return mountReact(el, <ShapeSorter ctx={ctx} />);
  },
};

export default game;
