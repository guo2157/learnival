import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { createProfile, db, speak } from '@learnival/game-sdk';
import { useProfile } from '../profile';

const AVATARS = ['🐱', '🐶', '🐼', '🦊', '🐰', '🐯', '🐸', '🐵', '🐨', '🦁'];

export default function ProfilePage() {
  const profiles = useLiveQuery(() => db.profiles.orderBy('createdAt').toArray(), []);
  const { select } = useProfile();
  const nav = useNavigate();
  const [creating, setCreating] = useState(false);
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [name, setName] = useState('');

  useEffect(() => {
    void speak('你是谁呀？点一点你的头像');
  }, []);

  if (profiles === undefined) return null;
  const showForm = creating || profiles.length === 0;

  const choose = (id: string) => {
    select(id);
    nav('/');
  };

  const create = async () => {
    const p = await createProfile(name.trim() || '小朋友', avatar);
    select(p.id);
    nav('/');
  };

  return (
    <div className="page profiles">
      <h1 className="page-title">你是谁呀？</h1>
      {!showForm ? (
        <div className="profile-grid">
          {profiles.map((p) => (
            <button type="button" key={p.id} className="profile-card" onClick={() => choose(p.id)}>
              <span className="profile-avatar">{p.avatar}</span>
              <span className="profile-name">{p.nickname}</span>
            </button>
          ))}
          <button type="button" className="profile-card add" onClick={() => setCreating(true)} aria-label="新建">
            <span className="profile-avatar">➕</span>
          </button>
        </div>
      ) : (
        <div className="profile-form">
          <div className="avatar-pick">
            {AVATARS.map((a) => (
              <button
                type="button"
                key={a}
                className={a === avatar ? 'avatar-opt on' : 'avatar-opt'}
                onClick={() => setAvatar(a)}
              >
                {a}
              </button>
            ))}
          </div>
          <input
            className="name-input"
            value={name}
            maxLength={8}
            placeholder="名字（请家长帮忙输入）"
            onChange={(e) => setName(e.target.value)}
          />
          <div className="form-actions">
            {profiles.length > 0 && (
              <button type="button" className="big-btn secondary" onClick={() => setCreating(false)} aria-label="返回">
                ↩
              </button>
            )}
            <button type="button" className="big-btn" onClick={() => void create()} aria-label="好了">
              ✔
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
