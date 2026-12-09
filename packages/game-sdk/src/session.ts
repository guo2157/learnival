import { getSkill, type Level, type Question } from '@learnival/content';
import { sfx, speak } from './audio';
import { db, getMastery, newId, refreshMastery } from './db';
import { AdaptiveEngine } from './difficulty';
import { browserFrameHost, createTicker } from './scheduler';
import type { AnswerResult, Attempt, GameContext, GameManifest, MasteryStatus, RoundSummary } from './types';

export interface SessionOptions {
  profileId: string;
  manifest: GameManifest;
  questionsPerRound?: number;
  onFinish: (summary: RoundSummary) => void;
}

export async function createSession(opts: SessionOptions): Promise<GameContext> {
  const { profileId, manifest, onFinish } = opts;
  const total = opts.questionsPerRound ?? 10;
  const skill = getSkill(manifest.skillId);
  const prev = await getMastery(profileId, skill.id);
  const levelBefore: Level = prev?.level ?? 1;
  const engine = new AdaptiveEngine(skill.generate, levelBefore);

  let current: Question | null = null;
  let shownAt = 0;
  let attempted = false;
  let solved = false;
  let done = 0;
  let firstTryCorrect = 0;
  const pending: Promise<unknown>[] = [];
  let finishing: Promise<void> | null = null;
  // 实时帧钩子：所有游戏共用一个 rAF，没有订阅者时自动停掉，避免空转
  const frameHost = browserFrameHost();
  const ticker = frameHost ? createTicker(frameHost) : null;

  const ctx: GameContext = {
    get level() {
      return engine.level;
    },
    questionsPerRound: total,

    nextQuestion() {
      if (done >= total) return null;
      current = engine.next(total - done);
      shownAt = performance.now();
      attempted = false;
      solved = false;
      if (import.meta.env?.DEV) {
        console.debug('[learnival] question', current.id, `L${current.level}`, current.isRetry ? '(isRetry)' : '');
      }
      return current;
    },

    answer(q, choiceId): AnswerResult {
      const correct = choiceId === q.answer;
      if (q !== current || solved) return { correct, firstTry: false, levelChange: null };
      const firstTry = !attempted;
      let levelChange: AnswerResult['levelChange'] = null;
      if (firstTry) {
        attempted = true;
        const ms = Math.round(performance.now() - shownAt);
        levelChange = engine.record(q, correct);
        if (correct) firstTryCorrect++;
        const attempt: Attempt = {
          id: newId(),
          profileId,
          gameId: manifest.id,
          skillId: skill.id,
          questionId: q.id,
          level: q.level,
          correct,
          ms,
          isRetry: q.isRetry === true,
          at: Date.now(),
        };
        pending.push(db.attempts.add(attempt).catch((e: unknown) => console.warn('[learnival] 保存作答失败', e)));
      }
      if (correct) {
        solved = true;
        done++;
      }
      return { correct, firstTry, levelChange };
    },

    progress: () => ({ done, total }),

    finish() {
      if (!finishing) {
        finishing = (async () => {
          await Promise.all(pending);
          let status: MasteryStatus = prev?.status ?? 'learning';
          try {
            status = (await refreshMastery(profileId, skill, engine.level)).status;
          } catch (e) {
            console.warn('[learnival] 更新掌握度失败', e);
          }
          const ratio = total > 0 ? firstTryCorrect / total : 0;
          const stars: 1 | 2 | 3 = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
          onFinish({
            gameId: manifest.id,
            skillId: skill.id,
            skillTitle: skill.title,
            total,
            firstTryCorrect,
            stars,
            levelBefore,
            levelAfter: engine.level,
            status,
            becameMastered: prev?.status !== 'mastered' && status === 'mastered',
          });
        })();
      }
      return finishing;
    },

    speak: (text, lang = 'zh-CN', audio) => speak(text, lang, audio),
    speakQuestion: (q) => speak(q.speech.text, q.speech.lang, q.speech.audio),
    sfx,
    tick(cb) {
      // 没有 rAF 的环境（SSR / 单测）退化为空操作，游戏必须容忍拿不到帧
      if (!ticker) return () => {};
      return ticker.subscribe(cb);
    },
  };
  return ctx;
}
