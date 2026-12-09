import Dexie, { type Table } from 'dexie';
import type { Level, SkillDef } from '@learnival/content';
import { evaluateMastery } from './mastery';
import type { Attempt, BackupFile, MasteryRecord, Profile } from './types';

export type LearnivalDB = Dexie & {
  profiles: Table<Profile, string>;
  attempts: Table<Attempt, string>;
  mastery: Table<MasteryRecord, [string, string]>;
};

export const db = new Dexie('learnival') as LearnivalDB;
db.version(1).stores({
  profiles: 'id, createdAt',
  attempts: 'id, profileId, [profileId+skillId], at',
  mastery: '[profileId+skillId], profileId',
});

/** crypto.randomUUID 只在安全上下文可用（局域网 http 下没有），需要回退 */
export function newId(): string {
  const c: Crypto | undefined = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    try {
      return c.randomUUID();
    } catch {
      /* 非安全上下文，走下面的回退 */
    }
  }
  if (c && typeof c.getRandomValues === 'function') {
    const b = c.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export async function createProfile(nickname: string, avatar: string): Promise<Profile> {
  const now = Date.now();
  const p: Profile = { id: newId(), nickname, avatar, createdAt: now, updatedAt: now };
  await db.profiles.add(p);
  return p;
}

/** 级联删除该孩子的作答记录与掌握度 */
export async function deleteProfile(id: string): Promise<void> {
  await db.transaction('rw', db.profiles, db.attempts, db.mastery, async () => {
    await db.attempts.where('profileId').equals(id).delete();
    await db.mastery.where('profileId').equals(id).delete();
    await db.profiles.delete(id);
  });
}

export async function exportBackup(): Promise<BackupFile> {
  const [profiles, attempts, mastery] = await Promise.all([
    db.profiles.toArray(),
    db.attempts.toArray(),
    db.mastery.toArray(),
  ]);
  return { app: 'learnival', version: 1, exportedAt: Date.now(), profiles, attempts, mastery };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** 校验 app / version 后合并写入（同 id 覆盖） */
export async function importBackup(data: unknown): Promise<{ profiles: number }> {
  if (!isRecord(data) || data.app !== 'learnival') throw new Error('这不是 Learnival 的进度文件');
  if (data.version !== 1) throw new Error(`不支持的进度文件版本：${String(data.version)}`);
  const { profiles, attempts, mastery } = data;
  if (!Array.isArray(profiles) || !Array.isArray(attempts) || !Array.isArray(mastery)) {
    throw new Error('进度文件内容不完整');
  }
  const ok = (arr: unknown[], keys: string[]) => arr.every((x) => isRecord(x) && keys.every((k) => k in x));
  if (!ok(profiles, ['id', 'nickname']) || !ok(attempts, ['id', 'profileId', 'skillId']) || !ok(mastery, ['profileId', 'skillId'])) {
    throw new Error('进度文件格式不正确');
  }
  await db.transaction('rw', db.profiles, db.attempts, db.mastery, async () => {
    await db.profiles.bulkPut(profiles as Profile[]);
    await db.attempts.bulkPut(attempts as Attempt[]);
    await db.mastery.bulkPut(mastery as MasteryRecord[]);
  });
  return { profiles: profiles.length };
}

/** 申请持久化存储，降低 Safari 自动清除数据的概率 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function isStoragePersisted(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persisted) return false;
    return await navigator.storage.persisted();
  } catch {
    return false;
  }
}

export function getMastery(profileId: string, skillId: string): Promise<MasteryRecord | undefined> {
  return db.mastery.get([profileId, skillId]);
}

export async function refreshMastery(profileId: string, skill: SkillDef, level: Level): Promise<MasteryRecord> {
  const attempts = await db.attempts.where('[profileId+skillId]').equals([profileId, skill.id]).toArray();
  const ev = evaluateMastery(attempts, skill.targetMs);
  const prev = await getMastery(profileId, skill.id);
  const now = Date.now();
  const rec: MasteryRecord = {
    profileId,
    skillId: skill.id,
    level,
    status: ev.status,
    accuracy: ev.accuracy,
    medianMs: ev.medianMs,
    attempts: attempts.length,
    masteredAt: prev?.masteredAt ?? (ev.status === 'mastered' ? now : undefined),
    updatedAt: now,
  };
  await db.mastery.put(rec);
  return rec;
}
