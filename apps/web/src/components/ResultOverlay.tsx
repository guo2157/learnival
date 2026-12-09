import type { RoundSummary } from '@learnival/game-sdk';

interface Props {
  summary: RoundSummary;
  onAgain: () => void;
  onHome: () => void;
}

export function ResultOverlay({ summary, onAgain, onHome }: Props) {
  const levelUp = summary.levelAfter > summary.levelBefore;
  return (
    <div className="result">
      <div className="result-card">
        <div className="result-stars">
          {[1, 2, 3].map((i) => (
            <span
              key={i}
              className={i <= summary.stars ? 'rs on' : 'rs'}
              style={{ animationDelay: `${0.2 + i * 0.3}s` }}
            >
              ★
            </span>
          ))}
        </div>
        <p className="result-score">
          答对 {summary.firstTryCorrect} / {summary.total}
        </p>
        {levelUp && <p className="result-badge">⬆️ 升到第 {summary.levelAfter} 关</p>}
        {summary.becameMastered && <p className="result-badge gold">🏅 学会啦：{summary.skillTitle}</p>}
        <div className="result-actions">
          <button type="button" className="big-btn" onClick={onAgain} aria-label="再玩一局">🔁</button>
          <button type="button" className="big-btn secondary" onClick={onHome} aria-label="回首页">🏠</button>
        </div>
      </div>
    </div>
  );
}
