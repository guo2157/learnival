import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Profile } from '@learnival/game-sdk';

const KEY = 'learnival.currentProfileId';

interface ProfileCtx {
  /** undefined = 加载中，null = 未选择 */
  profile: Profile | null | undefined;
  profileId: string | null;
  select(id: string | null): void;
}

const Ctx = createContext<ProfileCtx | null>(null);

function readStored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profileId, setProfileId] = useState<string | null>(readStored);

  const profile = useLiveQuery(
    async () => (profileId ? ((await db.profiles.get(profileId)) ?? null) : null),
    [profileId],
  );

  const select = useCallback((id: string | null) => {
    try {
      if (id) localStorage.setItem(KEY, id);
      else localStorage.removeItem(KEY);
    } catch {
      /* 隐私模式下 localStorage 可能不可用 */
    }
    setProfileId(id);
  }, []);

  const value = useMemo(() => ({ profile, profileId, select }), [profile, profileId, select]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProfile(): ProfileCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useProfile 必须在 ProfileProvider 内使用');
  return c;
}

export function RequireProfile({ children }: { children: ReactNode }) {
  const { profile } = useProfile();
  if (profile === undefined) return null;
  if (profile === null) return <Navigate to="/profiles" replace />;
  return <>{children}</>;
}
