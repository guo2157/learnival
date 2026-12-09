export function Splash({ onStart }: { onStart: () => void }) {
  return (
    <div className="splash">
      <div className="splash-icon">🎪</div>
      <h1 className="splash-title">学趣嘉年华</h1>
      <p className="splash-sub">Learnival</p>
      <button type="button" className="splash-play" onClick={onStart} aria-label="开始玩">
        ▶
      </button>
    </div>
  );
}
