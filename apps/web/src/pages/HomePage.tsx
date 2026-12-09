import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, speak, type MasteryRecord } from '@learnival/game-sdk';
import { useProfile } from '../profile';
import { games } from '../registry';

export default function HomePage() {
  const { profile } = useProfile();
  const nav = useNavigate();
  const profileId = profile?.id;

  const mastery = useLiveQuery(
    () => (profileId ? db.mastery.where('profileId').equals(profileId).toArray() : []),
    [profileId],
  );
  const bySkill = useMemo(() => {
    const m = new Map<string, MasteryRecord>();
    for (const r of mastery ?? []) m.set(r.skillId, r);
    return m;
  }, [mastery]);

  useEffect(() => {
    void speak('选一个游戏吧');
  }, []);

  if (!profile) return null;

  return (
    <div className="page home">
      <header className="home-top">
        <button type="button" className="me" onClick={() => nav('/profiles')} aria-label="换一个小朋友">
          <span className="me-avatar">{profile.avatar}</span>
          <span className="me-name">{profile.nickname}</span>
        </button>
        <div className="logo">🎪 学趣嘉年华</div>
        <button type="button" className="lock" onClick={() => nav('/parent')} aria-label="家长入口">
          🔒
        </button>
      </header>
      <main className="game-grid">
        {games.map((g) => {
          const rec = bySkill.get(g.skillId);
          const level = rec?.level ?? 0;
          const played = rec !== undefined;
          return (
            <button
              type="button"
              key={g.id}
              className="game-card"
              style={{ background: g.color }}
              onClick={() => nav(`/play/${g.id}`)}
            >
              {rec?.status === 'mastered' && <span className="medal">🏅</span>}
              <span className="game-icon">{g.icon}</span>
              <span className="game-title">{g.title}</span>
              <span className="game-stars" aria-label={played ? `第 ${level} 关` : '还没玩过'}>
                {[1, 2, 3].map((i) => (
                  <span key={i} className={played && i <= level ? 'gs on' : 'gs'}>★</span>
                ))}
              </span>
              <span className="game-intro">{g.intro}</span>
            </button>
          );
        })}
        {games.length === 0 && <p className="empty">还没有游戏，去 packages/games 下新建一个吧</p>}
      </main>
    </div>
  );
}
