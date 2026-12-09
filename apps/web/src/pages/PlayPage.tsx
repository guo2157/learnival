import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { createSession, sfx, speak, stopSpeech, type RoundSummary } from '@learnival/game-sdk';
import { ResultOverlay } from '../components/ResultOverlay';
import { useProfile } from '../profile';
import { findGame } from '../registry';
import { useStageScale } from '../useStageScale';

export default function PlayPage() {
  const { gameId } = useParams();
  const manifest = findGame(gameId);
  const { profile } = useProfile();
  const profileId = profile?.id;
  const nav = useNavigate();
  const scale = useStageScale();
  const hostRef = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0);
  const [summary, setSummary] = useState<RoundSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!manifest || !profileId || !host) return;
    let cancelled = false;
    let unmount: (() => void) | null = null;
    // 每次挂载新建一个子节点，避免 StrictMode 双挂载时两个 root 抢同一个容器
    const child = document.createElement('div');
    child.className = 'game-host';
    host.appendChild(child);
    setSummary(null);
    setError(null);

    Promise.all([
      manifest.load(),
      createSession({
        profileId,
        manifest,
        onFinish: (s) => {
          if (cancelled) return;
          setSummary(s);
          sfx('win');
          window.setTimeout(() => void speak(s.stars === 3 ? '太棒了！' : '真不错，继续加油！'), 700);
        },
      }),
    ])
      .then(([mod, ctx]) => {
        if (cancelled) return;
        unmount = mod.default.mount(child, ctx);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      cancelled = true;
      stopSpeech();
      const u = unmount;
      // 延迟卸载，避免在 React 渲染过程中同步卸载另一个 root
      window.setTimeout(() => {
        u?.();
        child.remove();
      }, 0);
    };
  }, [manifest, profileId, round]);

  if (!manifest) return <Navigate to="/" replace />;

  return (
    <div className="play">
      <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div ref={hostRef} className="stage-host" />
        <button type="button" className="home-btn" onClick={() => nav('/')} aria-label="回首页">
          🏠
        </button>
        {error && <div className="play-error">游戏加载失败：{error}</div>}
        {summary && (
          <ResultOverlay summary={summary} onAgain={() => setRound((r) => r + 1)} onHome={() => nav('/')} />
        )}
      </div>
    </div>
  );
}
