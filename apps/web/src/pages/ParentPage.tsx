import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { SKILLS } from '@learnival/content';
import {
  db,
  deleteProfile,
  exportBackup,
  importBackup,
  isStoragePersisted,
  requestPersistentStorage,
  type MasteryRecord,
  type MasteryStatus,
} from '@learnival/game-sdk';
import { useProfile } from '../profile';

const STATUS_LABEL: Record<MasteryStatus, string> = {
  new: '未开始',
  learning: '练习中',
  mastered: '已掌握 🏅',
};

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 家长验证：随机一道表内乘法 */
function Gate({ onPass }: { onPass: () => void }) {
  const [[a, b], setQ] = useState(() => [rand(6, 9), rand(6, 9)]);
  const [input, setInput] = useState('');
  const [wrong, setWrong] = useState(0);

  const press = (k: string) => {
    if (k === '⌫') return setInput((s) => s.slice(0, -1));
    if (k === '✓') {
      if (Number(input) === a * b) onPass();
      else {
        setWrong((w) => w + 1);
        setInput('');
        setQ([rand(6, 9), rand(6, 9)]);
      }
      return;
    }
    setInput((s) => (s.length >= 2 ? s : s + k));
  };

  return (
    <div className="gate">
      <h2>家长验证</h2>
      <p className="gate-q">
        {a} × {b} = <span className="gate-input">{input || '?'}</span>
      </p>
      {wrong > 0 && <p className="gate-tip">再试一次</p>}
      <div className="numpad" key={wrong}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((k) => (
          <button type="button" key={k} className="num" onClick={() => press(k)}>
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ParentPage() {
  const nav = useNavigate();
  const { profileId, select } = useProfile();
  const [unlocked, setUnlocked] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const profiles = useLiveQuery(() => db.profiles.orderBy('createdAt').toArray(), []);
  const mastery = useLiveQuery(() => db.mastery.toArray(), []);
  const byKey = useMemo(() => {
    const m = new Map<string, MasteryRecord>();
    for (const r of mastery ?? []) m.set(`${r.profileId}|${r.skillId}`, r);
    return m;
  }, [mastery]);

  useEffect(() => {
    if (unlocked) void isStoragePersisted().then(setPersisted);
  }, [unlocked]);

  const doExport = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnival-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg('已导出进度文件');
  };

  const doImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      const r = await importBackup(data);
      setMsg(`导入成功：${r.profiles} 个孩子的进度`);
    } catch (err) {
      setMsg(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const doDelete = async (id: string, nickname: string) => {
    if (!window.confirm(`确定删除「${nickname}」的全部进度吗？此操作不能撤销。`)) return;
    await deleteProfile(id);
    if (id === profileId) select(null);
    setMsg(`已删除「${nickname}」`);
  };

  const askPersist = async () => {
    setPersisted(await requestPersistentStorage());
  };

  return (
    <div className="page parent selectable">
      <header className="parent-top">
        <button type="button" className="lock" onClick={() => nav('/')} aria-label="回首页">🏠</button>
        <h1>家长中心</h1>
        <span />
      </header>

      {!unlocked ? (
        <Gate onPass={() => setUnlocked(true)} />
      ) : (
        <div className="parent-body">
          {msg && <p className="parent-msg">{msg}</p>}

          {(profiles ?? []).length === 0 && <p>还没有孩子档案。</p>}
          {(profiles ?? []).map((p) => (
            <section key={p.id} className="kid">
              <h2>
                {p.avatar} {p.nickname}
                <button type="button" className="link-btn danger" onClick={() => void doDelete(p.id, p.nickname)}>
                  删除孩子
                </button>
              </h2>
              <table>
                <thead>
                  <tr>
                    <th>知识点</th>
                    <th>状态</th>
                    <th>关卡</th>
                    <th>正确率</th>
                    <th>中位用时</th>
                    <th>作答次数</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(SKILLS).map((s) => {
                    const r = byKey.get(`${p.id}|${s.id}`);
                    return (
                      <tr key={s.id}>
                        <td>{s.title}</td>
                        <td>{STATUS_LABEL[r?.status ?? 'new']}</td>
                        <td>{r ? `第 ${r.level} 关` : '—'}</td>
                        <td>{r && r.attempts > 0 ? `${Math.round(r.accuracy * 100)}%` : '—'}</td>
                        <td>{r?.medianMs != null ? `${(r.medianMs / 1000).toFixed(1)} 秒` : '—'}</td>
                        <td>{r?.attempts ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}

          <section className="tools">
            <h2>进度备份</h2>
            <p>进度只保存在这台设备的浏览器里。换设备或清除浏览器数据前，请先导出。</p>
            <div className="tool-row">
              <button type="button" className="pill-btn" onClick={() => void doExport()}>导出进度</button>
              <button type="button" className="pill-btn" onClick={() => fileRef.current?.click()}>导入进度</button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void doImport(e)} />
            </div>
            <p>
              数据持久化：
              {persisted === null ? '检测中…' : persisted ? '✅ 已开启' : '⚠️ 未开启'}
              {persisted === false && (
                <button type="button" className="link-btn" onClick={() => void askPersist()}>申请开启</button>
              )}
            </p>
            <p className="tip">iPad 请把本站“添加到主屏幕”，避免浏览器自动清除数据。</p>
          </section>

          <section className="credits">
            <h2>素材致谢</h2>
            <p>
              图标使用系统 emoji；形状由代码绘制；后续计划使用 Kenney.nl（CC0）与 OpenMoji（CC BY-SA 4.0）素材。
              英文发音使用设备自带语音合成。详见仓库中的 ASSETS.md。
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
