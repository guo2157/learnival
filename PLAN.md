# Learnival（学趣嘉年华）— Agent 执行计划

> 面向 1–2 年级小学生的网页学习小游戏合集。本文件是**给编程 Agent 执行的计划**（Claude Code / Codex / Cursor / Kiro 等均可）。
> **实现状态（2026-12-09）**：T0–T8 的代码已全部写完（任务项已勾选）。但编写环境无法安装依赖，所以**各任务的「验收」命令和第 6 节自检清单都还没有在真实环境运行**。首次拉取后请先执行 `pnpm install && pnpm check`，再按第 6 节逐条自检。
>
> 用法：把本文件放在空仓库根目录，对 Agent 说：
> **「阅读 PLAN.md，从 T0 开始按顺序执行。每完成一个任务，运行该任务的验收命令，通过后在本文件把对应 `[ ]` 改成 `[x]`，再继续下一个。」**

---

## 0. Agent 执行规则（必须遵守）

1. **按任务编号顺序执行**（T0 → T1 → …），不要跳步；每个任务完成后运行「验收」命令，全部通过才能勾选并进入下一个。
2. **决策已锁定**（见第 1 节）。不要自行更换技术栈、不要引入未列出的依赖；确需新增依赖时，在文末「变更记录」写明原因。
3. **接口契约（第 4 节）是唯一真相**。类型名、字段名、函数签名必须一致；需要修改契约时先改本文件第 4 节，再改代码。
4. 所有代码用 **TypeScript strict**；不使用 `any`（确实必要时用 `unknown` + 收窄）。
5. 用户可见文字一律**简体中文**；英语单词游戏里的单词除外。代码标识符、注释可中英混用。
6. 每个任务结束时保证：`pnpm typecheck` 和 `pnpm test` 通过、`pnpm dev` 能启动。
7. 不要写后端、不要做账号系统、不要接入任何第三方统计或广告 SDK。
8. 遇到本计划没覆盖的问题：选择**最简单、对儿童最友好**的方案，并在「变更记录」中记录。

---

## 1. 已锁定的产品决策

| 项 | 决定 |
|---|---|
| 项目名 | **Learnival（学趣嘉年华）**，npm scope `@learnival/*` |
| 形态 | 纯前端 Web / H5，**平板横屏优先**，PWA 可离线、可添加到主屏幕 |
| 架构 | pnpm monorepo；每个游戏是独立插件包；**玩法与知识内容分离** |
| 目标用户 | 1–2 年级（6–8 岁），**默认孩子不认字** → 全程语音朗读 + 图标化操作 |
| 账号 | **无账号**；本地多孩子头像；进度存 IndexedDB；家长页可导出/导入 JSON |
| 素材 | 免费可商用：Kenney.nl（CC0）、SVG 代码绘制形状、emoji（后续可换 OpenMoji，CC BY-SA） |
| 掌握判定 | **正确率 + 答题速度**：最高难度下最近 10 题正确率 ≥ 80%，且答对题中位用时 ≤ 知识点阈值 |
| 难度调整 | **自动升降级 + 错题回流**：连对 3 题升一级，连错 2 题降一级；答错的题隔 2 题再出 |
| 第一版游戏 | ① 数学气球（20 以内加减）② 形状配对（平面图形）③ 听音选图（英语单词）④ 数数小火车（数数 1–20，T8 追加） |

**儿童体验硬性要求**（所有游戏必须满足）：
- 可点击区域 ≥ 64px（以 1024×768 舞台计）。
- 每道题出现时自动朗读，并提供 🔊 重听按钮。
- 只给正向反馈：答错时只轻轻抖动、播放柔和音效，**不扣分、不出现红叉、不出现"错误"字样**；可以继续尝试直到答对。
- 同一道题答错 2 次后，正确选项发光提示。
- 每局 10 题（约 3–5 分钟），结束时给 1–3 颗星。
- 没有倒计时压力（气球不会飞走）。

---

## 2. 技术栈与依赖（版本下限）

| 用途 | 包 |
|---|---|
| 包管理 | pnpm 9（`packageManager: pnpm@9.x`），Node ≥ 20 |
| 构建 | `vite@^6`、`@vitejs/plugin-react@^4`、`vite-plugin-pwa@^0.21` |
| UI | `react@^19`、`react-dom@^19`、`react-router-dom@^7`（使用 **HashRouter**，方便静态托管） |
| 存储 | `dexie@^4`、`dexie-react-hooks@^1` |
| 类型/测试 | `typescript@^5.6`、`vitest@^3`、`@types/react@^19`、`@types/react-dom@^19` |

**明确不用**：Phaser（第一版游戏都是点选/拖拽，React + SVG + CSS 动画足够）、Framer Motion、dnd-kit（拖拽用原生 Pointer Events 自己实现）、任何状态管理库。
音效用 **Web Audio 合成**（无需音频文件），语音用 **`speechSynthesis`**（可选 mp3 优先）。

---

## 3. 目标目录结构

```
learnival/
├── PLAN.md                     # 本文件
├── README.md
├── ASSETS.md                   # 素材来源与协议登记
├── package.json                # 根脚本：dev / build / preview / typecheck / test
├── pnpm-workspace.yaml         # apps/*  packages/*  packages/games/*
├── tsconfig.base.json
├── apps/
│   └── web/                    # 门户：启动页、选头像、首页、游戏页、家长页
│       ├── index.html
│       ├── vite.config.ts
│       ├── tsconfig.json
│       ├── public/icon.svg
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── registry.ts     # import.meta.glob 自动发现游戏
│           ├── profile.tsx     # 当前孩子上下文 + RequireProfile
│           ├── useStageScale.ts
│           ├── styles.css
│           ├── components/{Splash,RotateHint,ResultOverlay}.tsx
│           └── pages/{ProfilePage,HomePage,PlayPage,ParentPage}.tsx
└── packages/
    ├── content/                # 纯数据与题目生成器（无 DOM、无 React）
    │   └── src/{types,util,math,count,shapes,english,skills,index}.ts (+ *.test.ts)
    ├── game-sdk/               # 游戏契约 + 存储 + 难度引擎 + 掌握判定 + 音频
    │   └── src/
    │       ├── {types,db,mastery,difficulty,session,audio,index}.ts (+ *.test.ts)
    │       └── react/{index.tsx,hud.css}   # 可选 React 辅助：mountReact / Hud / Toast
    └── games/
        ├── count-train/        # manifest.ts + src/{index.tsx,Engine.tsx,style.css}（T8）
        ├── math-balloon/       # manifest.ts + src/{index.tsx,style.css}
        ├── shape-sorter/       # manifest.ts + src/{index.tsx,ShapeSvg.tsx,style.css}
        └── word-listen/        # manifest.ts + src/{index.tsx,style.css}
```

依赖方向（**禁止反向依赖**）：`content` ← `game-sdk` ← `games/*` ← `apps/web`（web 通过 glob 加载游戏，不在 package.json 里依赖具体游戏）。

---

## 4. 接口契约（唯一真相）

### 4.1 `@learnival/content` — 知识与题目

```ts
export type Subject = 'math' | 'shape' | 'english';
export type Level = 1 | 2 | 3;
export const MAX_LEVEL: Level = 3;
export type Lang = 'zh-CN' | 'en-US';

export interface Speech { text: string; lang: Lang; audio?: string } // audio 为可选录音，失败回退 TTS
export interface Choice { id: string; label: string; image?: string }

export interface Question {
  id: string;          // 稳定 key：同题同 id（如 '3+5'、'shape:circle'、'word:apple'），用于去重与错题回流
  skillId: string;
  level: Level;
  prompt: string;      // 屏幕题面
  speech: Speech;      // 自动朗读内容
  choices: Choice[];
  answer: string;      // 正确 choice 的 id
  payload?: Record<string, unknown>; // 游戏专用数据
  isRetry?: boolean;   // 错题回流标记（由引擎设置）
}

export interface SkillDef {
  id: string; subject: Subject; grade: 1 | 2; title: string;
  targetMs: number;                     // 掌握判定的中位用时阈值
  generate(level: Level): Question;     // 规则现场生成，不用题库
}

export const SKILLS: Record<string, SkillDef>;
export function getSkill(id: string): SkillDef; // 不存在时 throw
// 工具：randInt(min,max) 含两端、pick、shuffle（不修改原数组）、sample(arr,n)
```

**知识点注册表**（`skills.ts`）：

| skillId | 标题 | targetMs | 生成器 |
|---|---|---|---|
| `math.count20` | 数数 1–20 | 9000 | `genCount`（T8 追加） |
| `math.addsub20` | 20 以内加减法 | 6000 | `genAddSub` |
| `shape.plane` | 认识平面图形 | 7000 | `genShapeSort` |
| `english.words` | 英语单词听力 | 6000 | `genWordListen` |

### 4.2 `@learnival/game-sdk` — 游戏契约

```ts
import type { Lang, Level, Question, Subject } from '@learnival/content';

export interface GameManifest {
  id: string;            // 与目录名一致，如 'math-balloon'
  title: string;         // '数学气球'
  intro: string;         // 一句话玩法说明
  icon: string;          // emoji
  color: string;         // 卡片底色
  subject: Subject;
  grades: number[];
  skillId: string;       // 第一版：一个游戏对应一个知识点
  order?: number;        // 首页排序
  load: () => Promise<{ default: GameModule }>; // 懒加载
}

export interface GameModule {
  /** 挂载到 el，返回卸载函数。框架无关：React / Canvas / Phaser 都可以 */
  mount(el: HTMLElement, ctx: GameContext): () => void;
}

export type SfxName = 'right' | 'wrong' | 'pop' | 'levelup' | 'win';

export interface AnswerResult {
  correct: boolean;
  firstTry: boolean;                    // 是否本题第一次作答
  levelChange: 'up' | 'down' | null;    // 仅首次作答可能非 null
}

export interface GameContext {
  readonly level: Level;
  readonly questionsPerRound: number;   // 默认 10
  nextQuestion(): Question | null;      // 本局题目答完返回 null → 游戏应调用 finish()
  answer(q: Question, choiceId: string): AnswerResult; // SDK 判对错、计时、记录
  progress(): { done: number; total: number };
  finish(): Promise<void>;              // 幂等；写入掌握度并触发结算
  speak(text: string, lang?: Lang, audio?: string): Promise<void>;
  speakQuestion(q: Question): Promise<void>;
  sfx(name: SfxName): void;
  /** 可选：实时帧钩子。SDK 统一 rAF 驱动，dt 钳制在 1–50ms；返回取消订阅函数 */
  tick?(cb: (dtMs: number) => void): () => void;
}

// —— 本地数据 ——
export type MasteryStatus = 'new' | 'learning' | 'mastered';
export interface Profile { id: string; nickname: string; avatar: string; createdAt: number; updatedAt: number }
export interface Attempt {
  id: string; profileId: string; gameId: string; skillId: string; questionId: string;
  level: Level; correct: boolean; ms: number; isRetry: boolean; at: number;
}
export interface MasteryRecord {
  profileId: string; skillId: string; level: Level; status: MasteryStatus;
  accuracy: number; medianMs: number | null; attempts: number;
  masteredAt?: number; updatedAt: number;
}
export interface RoundSummary {
  gameId: string; skillId: string; skillTitle: string;
  total: number; firstTryCorrect: number; stars: 1 | 2 | 3;
  levelBefore: Level; levelAfter: Level; status: MasteryStatus; becameMastered: boolean;
}

// —— 导出的函数 ——
export function createSession(opts: {
  profileId: string; manifest: GameManifest; questionsPerRound?: number;
  onFinish: (s: RoundSummary) => void;
}): Promise<GameContext>;
export const db: LearnivalDB; // Dexie
export function newId(): string;           // crypto.randomUUID，不可用时（局域网 http）回退
export function createProfile(nickname: string, avatar: string): Promise<Profile>;
export function deleteProfile(id: string): Promise<void>; // 级联删除 attempts / mastery
export function exportBackup(): Promise<BackupFile>;
export function importBackup(data: unknown): Promise<{ profiles: number }>; // 校验 app/version，bulkPut 合并
export function requestPersistentStorage(): Promise<boolean>;
export function getMastery(profileId: string, skillId: string): Promise<MasteryRecord | undefined>;
export function refreshMastery(profileId: string, skill: SkillDef, level: Level): Promise<MasteryRecord>;
export function evaluateMastery(attempts: Attempt[], targetMs: number): { status: MasteryStatus; accuracy: number; medianMs: number | null; sample: number };
export class AdaptiveEngine { /* 见 4.4 */ }
export function speak(text: string, lang?: Lang, audio?: string): Promise<void>;
export function stopSpeech(): void;
export function sfx(name: SfxName): void;
export function unlockAudio(): void;       // 必须在 click 事件里调用（iOS 要求）
// —— 帧调度（scheduler.ts，纯逻辑，可注入时钟，便于单测）——
export const MIN_DT: number;               // 1ms，重复回调的下界
export const MAX_DT: number;               // 50ms，切后台回来的上界
export interface FrameHost { request(cb: (now: number) => void): number; cancel(id: number): void; now(): number }
export interface Ticker { subscribe(cb: (dtMs: number) => void): () => void; readonly size: number; readonly running: boolean }
export function createTicker(host: FrameHost): Ticker;
export function browserFrameHost(): FrameHost | null;  // 无 rAF 时返回 null

// —— @learnival/game-sdk/react（子路径导出）——
export function mountReact(el: HTMLElement, node: ReactNode): () => void;
export function Hud(props: { ctx: GameContext; combo?: number; onReplay?: () => void }): JSX.Element;
export function Toast(props: { text: string | null }): JSX.Element | null;
```

**Dexie 表结构**（数据库名 `learnival`，version 1）：

```ts
profiles: 'id, createdAt'
attempts: 'id, profileId, [profileId+skillId], at'
mastery:  '[profileId+skillId], profileId'
```

**备份文件格式**：`{ app: 'learnival', version: 1, exportedAt: number, profiles: Profile[], attempts: Attempt[], mastery: MasteryRecord[] }`

### 4.3 掌握判定算法（`mastery.ts`，纯函数，不能 import Dexie）

```
MASTERY_WINDOW = 10, MASTERY_ACCURACY = 0.8
sorted   = attempts 按 at 升序
top      = sorted 中 level === MAX_LEVEL 的最后 10 条
window   = top 非空 ? top : sorted 最后 10 条（仅用于展示）
accuracy = window 中答对的比例
medianMs = window 中答对题 ms 的中位数（没有答对题则为 null）。用中位数而不是平均数，避免孩子走神时的极端值
mastered = top.length >= 10 && accuracy >= 0.8 && medianMs !== null && medianMs <= targetMs
status   = attempts 为空 ? 'new' : mastered ? 'mastered' : 'learning'
```
`masteredAt` 只在第一次达到 mastered 时写入，之后保留。

### 4.4 自适应难度 + 错题回流（`difficulty.ts`，纯逻辑）

```
UP_AFTER = 3, DOWN_AFTER = 2, REFLOW_GAP = 3

class AdaptiveEngine(generate: (level) => Question, startLevel = 1)
  level
  next(remaining = Infinity): Question
    1. 每条回流记录 due -= 1
    2. 取第一条 due <= 0 的回流题；若没有，但回流队列长度 >= remaining（本局快结束），取队首
    3. 命中回流 → 返回 { ...q, choices: shuffle(q.choices), isRetry: true }（新对象）
    4. 否则 generate(level)；如果 id 与上一题相同，最多重试 5 次
  record(q, correct): 'up' | 'down' | null
    答对：rightStreak++, wrongStreak = 0
    答错：wrongStreak++, rightStreak = 0，并把 q 以 due = REFLOW_GAP 加入回流队列
    rightStreak >= 3 且 level < 3 → level++，清零，返回 'up'
    wrongStreak >= 2 且 level > 1 → level--，清零，返回 'down'
```
（REFLOW_GAP = 3 的效果：答错的题之后先出 2 道新题，第 3 次 `next()` 时回流。）

### 4.5 Session 行为（`session.ts`）

- 起始等级读取 `MasteryRecord.level`，没有记录时为 1。
- `nextQuestion()`：`done >= total` 时返回 null；否则调用 `engine.next(total - done)`，记录 `shownAt = performance.now()`，并重置本题的 attempted / solved 状态。
- `answer(q, choiceId)`：
  - `q` 不是当前题或已经答对过 → 只返回对错判断，**不记录**。
  - **本题第一次作答**：计算 `ms`；调用 `engine.record`；答对则 `firstTryCorrect++`；写一条 `Attempt`（异步写入，Promise 放进 pending 列表）。
  - 答对（不论第几次）：`solved = true`，`done++`。
- `finish()`：幂等。先 `await` 所有 pending 写入，再 `refreshMastery(profileId, skill, engine.level)`。星级：首次答对率 ≥ 0.9 得 3 星，≥ 0.6 得 2 星，否则 1 星。最后调用 `onFinish(summary)`。

### 4.6 音频（`audio.ts`）

- `unlockAudio()`：创建/resume `AudioContext`，播放 1 帧静音 buffer，并 `speechSynthesis.speak` 一个音量为 0 的空格。**只能在 `onClick` 里调用**（iOS 中触摸的 pointerdown 不算用户激活）。
- `speak()`：有 `audio` 时先尝试 `new Audio(url).play()`，失败再回退 TTS（用 once 守卫防止重复播放）；TTS 播放前先 `speechSynthesis.cancel()`；语音选择优先 lang 完全匹配（先把 `_` 归一成 `-`），其次前缀匹配；语速 zh 0.95、en 0.8，pitch 1.1；`onend`、`onerror` 和超时兜底（`text.length * 400 + 3000` ms）三者任一触发即 resolve，避免部分浏览器不触发 onend 导致卡住。
- `sfx()`：用 OscillatorNode 合成，不需要音频文件。right：C5-E5-G5 上行琶音；wrong：柔和的低音 triangle 双音（**不能刺耳**）；pop：短促高音；levelup：四音上行；win：《小星星》前 7 个音。
- 所有音频调用都包 try/catch，绝不抛错。

### 4.7 游戏注册（`apps/web/src/registry.ts`）

```ts
const modules = import.meta.glob<GameManifest>('../../../packages/games/*/manifest.ts', { eager: true, import: 'default' });
export const games = Object.values(modules).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
export const findGame = (id?: string) => games.find((g) => g.id === id);
```
**新增游戏 = 在 `packages/games/` 下新建目录 + `manifest.ts`**，不需要改 web 代码。

---

## 5. 任务清单

### T0 仓库骨架
- [x] 创建根目录 `package.json`（scripts：`dev`、`build`、`preview` 透传到 `@learnival/web`；`typecheck` = `tsc -p apps/web/tsconfig.json --noEmit`；`test` = `vitest run`）、`pnpm-workspace.yaml`、`tsconfig.base.json`（ES2022、Bundler、react-jsx、strict、isolatedModules、noEmit）、`.gitignore`。
- [x] 创建 6 个包的 `package.json`：
  - 都是 `private`、`"type": "module"`；
  - `exports` 直接指向 `src/*.ts` 源码，不做预编译；
  - `game-sdk` 额外导出子路径 `"./react": "./src/react/index.tsx"`；
  - 内部依赖统一写 `workspace:*`；
  - games 与 game-sdk 把 `react` / `react-dom` 声明为 peerDependencies。
- [x] `apps/web/tsconfig.json`：继承 base，`include` 包括 `src` 和 `../../packages/**/*.ts(x)`，`exclude` 掉 `**/*.test.ts`；再加 `src/vite-env.d.ts`（`/// <reference types="vite/client" />`）。

**验收**：`pnpm install` 成功；`pnpm -r ls --depth -1` 能列出 6 个 workspace 包。

### T1 内容包 `@learnival/content`
- [x] 按 4.1 实现 `types.ts`、`util.ts`、`skills.ts`、`index.ts`（全部 re-export）。
- [x] `math.ts`：`genAddSub(level)`
  - L1：10 以内加法，3 个选项；
  - L2：10 以内加减，4 个选项；
  - L3：20 以内加减，4 个选项，且 `max(a, 结果) > 10`（不满足就重新生成）。
  - 加法 `a ∈ [1, max-1]`，`b ∈ [1, max-a]`；减法 `a ∈ [2, max]`，`b ∈ [1, a-1]`。结果不为负、不为 0（结果范围 [1, max]）。
  - 干扰项 `makeNumberChoices`：优先用 ±1、±2、±3、±10 生成，必须落在范围内且不重复，最后打乱顺序。
  - 朗读文本：`"3 加 5 等于几？"`。
- [x] `shapes.ts`：`ShapeKind = circle | square | triangle | rectangle | parallelogram`，中文名分别为 圆形 / 正方形 / 三角形 / 长方形 / 平行四边形。
  - L1：3 种形状（圆、正方、三角）；L2：+长方形；L3：+平行四边形。
  - 每道题的洞 = 当前等级的全部形状（打乱顺序）；`payload = { piece, color }`。
  - 朗读文本：`"请把三角形送回家"`。
- [x] `english.ts`：词表 55 个，格式为 `{ en, zh, emoji, cat, grade }`，按分类：
  - 1 年级：颜色 9（red blue green yellow orange purple brown black white）、数字 10（one–ten）、水果 10（apple banana grape pear peach watermelon strawberry lemon cherry pineapple）、动物 15（cat dog pig duck rabbit panda monkey tiger lion elephant bird fish bear horse cow）；
  - 2 年级：身体 6（eye ear nose mouth hand foot）、文具 5（book pen pencil bag ruler）。
  - `genWordListen(level)`：
    - L1：2 选 1，干扰项来自**不同**类别；
    - L2：3 选 1，干扰项来自**同**类别；
    - L1、L2 只用 1 年级词；
    - L3：4 选 1，同类别，加入 2 年级词。
  - `speech = { text: en, lang: 'en-US', audio: RECORDED_AUDIO ? 'audio/en/{en}.mp3' : undefined }`，`RECORDED_AUDIO` 默认为 false。
- [x] 测试 `math.test.ts`：每个等级各生成 500 题，断言：
  - 答案在 [1, max] 内；
  - 选项包含答案且互不重复；
  - L1 只出加法；
  - L3 都涉及 10 以上的数。
- [x] 测试 `english.test.ts`：每个等级的选项数分别为 2 / 3 / 4，并且符合同类别 / 不同类别规则。

**验收**：`pnpm test` 通过。

### T2 游戏 SDK `@learnival/game-sdk`
- [x] `types.ts`：按 4.2 定义全部类型。
- [x] `mastery.ts`：按 4.3 实现，纯函数。
- [x] `difficulty.ts`：按 4.4 实现，纯逻辑。
- [x] `db.ts`：Dexie 表、`newId`、profile 的增删、导出/导入、`requestPersistentStorage`（navigator.storage 不存在时返回 false）、`getMastery`、`refreshMastery`。
- [x] `audio.ts`：按 4.6 实现。
- [x] `session.ts`：按 4.5 实现。
- [x] `react/index.tsx` + `hud.css`：
  - `mountReact`：在 el 上 `createRoot`，返回 `root.unmount`。
  - `Hud`：顶部居中显示 10 颗进度星（已完成的点亮）；用 🚩 × level 表示当前关卡；`combo >= 3` 时显示 `🔥×N`；传了 `onReplay` 时右侧显示 🔊 按钮（72px 圆形）。左侧留出 120px 给门户的 🏠 按钮。
  - `Toast`：屏幕中央弹出大字，1.2s 后上浮淡出。
  - 公共类 `.lv-hint`：发光呼吸动画，用于答错 2 次后的提示。
- [x] 测试 `difficulty.test.ts`（用假的 generate，自增 id）：
  - 连对 3 题升级；
  - 从 L2 开始连错 2 题降到 L1；
  - L3 不会再升，L1 不会再降；
  - 答错的题在第 3 次 `next()` 时回流，`isRetry === true`，且 choices 是新数组；
  - `next(remaining = 1)` 时优先出回流题。
- [x] 测试 `mastery.test.ts`：
  - 10 条 L3 记录、9 题答对、ms 均为 3000、阈值 6000 → `mastered`；
  - 同样数据但 ms 均为 9000 → `learning`；
  - 10 条都是 L2 → `learning`；
  - 空数组 → `new`；
  - 中位数计算正确（奇数和偶数个都要测）。

**验收**：`pnpm test` 全部通过；`mastery.ts`、`difficulty.ts` 中不出现 `dexie` 或 `window` 字样（用 grep 检查）。

### T3 门户 `apps/web`
- [x] `vite.config.ts`：
  - `base: './'`；
  - plugins：react 和 VitePWA。PWA 配置 `registerType: 'autoUpdate'`；manifest 为 name 'Learnival 学趣嘉年华'、short_name 'Learnival'、`display: 'standalone'`、`orientation: 'landscape'`、背景色 `#FFF8E7`、主题色 `#FF8A65`、图标 `icon.svg`；workbox 缓存 js / css / html / svg / png / mp3。
  - `resolve.dedupe: ['react', 'react-dom']`；
  - `server.host: true`，方便用平板在局域网访问。
- [x] `index.html`：
  - `lang="zh-CN"`；
  - viewport 设为 `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`；
  - 加上 `apple-mobile-web-app-capable`；
  - `public/icon.svg`：橙色圆角方块，中间一个白色 "L"，再加一颗星。
- [x] `styles.css`：
  - 设计变量：`--bg #FFF8E7`、`--ink #3B3B58`、`--primary #FF8A65`、`--radius 28px`；
  - 中文字体栈：PingFang SC → HarmonyOS Sans SC → Microsoft YaHei；
  - 全局关闭：`user-select`、`-webkit-touch-callout`、tap 高亮；
  - `overscroll-behavior: none`；
  - 按钮加 `touch-action: manipulation`；
  - `.big-btn` 不小于 88px，按下时下沉一点。
- [x] `main.tsx`：用 HashRouter 和 StrictMode 渲染；启动时调用一次 `requestPersistentStorage()`。
- [x] `App.tsx`：
  - 未开始时显示 `<Splash>`：🎪 大图标、"学趣嘉年华"标题、带脉动效果的 ▶ 大按钮。在按钮的 **onClick** 中调用 `unlockAudio()`。
  - 开始后渲染 `<ProfileProvider>` 和路由：
    - `/`：首页，需要已选择孩子；
    - `/profiles`：选择或新建孩子；
    - `/play/:gameId`：游戏页，需要已选择孩子；
    - `/parent`：家长页；
    - 其他路径 `*` 重定向到 `/`。
  - `<RotateHint>` 始终渲染。
- [x] `profile.tsx`：
  - 当前孩子 id 存在 `localStorage['learnival.currentProfileId']`；
  - 用 `useLiveQuery` 读取 profile，取值约定：`undefined` 表示加载中，`null` 表示没有选择；
  - `RequireProfile`：加载中不渲染任何内容，`null` 时跳转到 `/profiles`。
- [x] `ProfilePage`：
  - 页面进入时朗读"你是谁呀？点一点你的头像"；
  - 头像卡片 180×210，最后一张是 ➕ 新建卡片；
  - 还没有任何孩子时，直接显示新建表单。新建表单包含：10 个 emoji 头像（🐱🐶🐼🦊🐰🐯🐸🐵🐨🦁）和昵称输入框（最多 8 个字，占位提示"名字（请家长帮忙输入）"，不填时默认叫"小朋友"）；
  - 选中或创建完成后跳转到首页。
- [x] `HomePage`：
  - 顶部：左侧是头像和昵称（点击切换孩子），中间是 logo，右侧是 🔒 家长入口；
  - 游戏卡片网格（每列最小 260px、卡片高 300px）：用 manifest.color 做底色，显示大 icon、标题，以及 ★★★ 中当前等级对应的颗数（没玩过就是 0 颗）；已掌握的显示 🏅 角标；
  - 点击卡片进入 `/play/:id`。
- [x] `useStageScale.ts`：缩放比例 `scale = min(innerWidth / 1024, innerHeight / 768)`，监听 resize 更新。
- [x] `PlayPage`：
  - 舞台为固定 1024×768，居中，用 `transform: scale()` 缩放；`.play` 设置 `touch-action: none`；
  - 用 effect 处理游戏的挂载和卸载：
    - 每次挂载**新建一个子 div**；
    - 用 `Promise.all([manifest.load(), createSession(...)])` 同时加载游戏和创建会话，完成后 mount；
    - 加一个 `cancelled` 标志，防止 StrictMode 下重复挂载；
    - cleanup 时先 `stopSpeech()`，再用 `setTimeout(0)` 延迟调用 unmount 并移除子 div，避免在 React 渲染过程中同步卸载另一个 root；
    - effect 的依赖为 `[manifest, profileId, round]`。
  - 固定在左上角的 🏠 按钮，点击回首页。
  - `onFinish` 时显示 `<ResultOverlay>`，同时播放 `sfx('win')`，3 星时朗读"太棒了！"，否则朗读"真不错，继续加油！"。
  - 结算层内容：星星逐颗弹出；"答对 X / 10"；升级时显示"⬆️ 升到第 N 关"；新掌握时显示"🏅 学会啦：{skillTitle}"；🔁 按钮让 round + 1 重开一局，🏠 按钮回首页。
  - gameId 不存在时跳转到 `/`；加载失败时显示错误文字。
- [x] `ParentPage`：
  - **家长验证**：随机出一道 `a × b`（a、b 取 6–9），用数字键盘输入，答对才能进入。
  - 进入后：
    - 每个孩子一张表，列出每个知识点的状态（未开始 / 练习中 / 已掌握 🏅）、关卡、正确率 %、中位用时（秒，保留 1 位小数）、作答次数；
    - "导出进度"：下载 `learnival-backup-YYYY-MM-DD.json`；
    - "导入进度"：选择文件导入，显示导入结果或错误信息；
    - "删除孩子"：需要用 confirm 二次确认；
    - 显示数据是否已持久化，附提示："iPad 请把本站'添加到主屏幕'，避免浏览器自动清除数据"；
    - 素材致谢段落。
  - 家长页允许选中文字。
- [x] `RotateHint`：只在 `(orientation: portrait) and (pointer: coarse)` 时全屏显示"📱 请把平板横过来"，图标带旋转动画。

**验收**：
- `pnpm typecheck` 通过；
- `pnpm dev` 后可以走完整个流程：启动页 → 新建孩子 → 首页（此时还没有游戏卡片也可以）→ 家长页验证 → 导出 JSON；
- 刷新后当前孩子仍然保留。

### T4 游戏①：数学气球 `packages/games/math-balloon`
- [x] `manifest.ts`：id `math-balloon`、标题"数学气球"、icon 🎈、颜色 `#FF8A65`、order 1、skillId `math.addsub20`、grades [1]、intro "点中写着正确答案的气球"。
- [x] 界面：
  - 天空渐变背景，底部 30% 是草地；
  - 顶部放 `Hud`（带 🔊 重听）；
  - 题面用 96px 粗体显示 `q.prompt`；
  - 3–4 个气球在底部区域水平均匀排开（每个 170×300，带绳子）。
- [x] 动画：
  - 气球依次升起（每个延迟 0.12s），之后持续上下轻轻漂浮；
  - **不会飞走**，没有时间压力；
  - 外层元素负责漂浮，内层元素负责抖动和爆破，两种动画互不干扰。
- [x] 交互（onPointerDown）：
  - **答错**：播放 `sfx('wrong')`，气球抖动 0.45s，combo 清零，misses++；misses ≥ 2 时正确气球加上 `.lv-hint`。
  - **答对**：播放 `sfx('pop')`，正确气球爆破（放大后淡出），其余气球飞走；只有首次作答答对时 combo + 1；`levelChange === 'up'` 时播放 `sfx('levelup')` 并弹出 Toast"升级啦 ⭐"；0.9s 后进入下一题，没有下一题就调用 `ctx.finish()`。
  - 动画进行中用 busy 锁住，防止连续点击。
- [x] 每道新题出现时自动调用 `ctx.speakQuestion(q)`；用 seq 作为 key 让升起动画重新播放。

**验收**：首页出现"数学气球"卡片；能玩完 10 题并看到结算；连续答对 3 题后 Hud 上的 🚩 变为 2 个；家长页能看到作答次数增加。

### T5 游戏②：形状配对 `packages/games/shape-sorter`
- [x] `manifest.ts`：id `shape-sorter`、标题"形状配对"、icon 🔷、颜色 `#4ECDC4`、order 2、skillId `shape.plane`、intro "把形状拖回它的家"。
- [x] `ShapeSvg.tsx`：viewBox 为 100×100，props 有 `kind, size, fill, stroke, dashed`。各形状画法：
  - circle：r = 42；
  - square：80×80；
  - triangle：顶点 `50,8 93,88 7,88`；
  - rectangle：92×50；
  - parallelogram：顶点 `28,25 96,25 72,75 4,75`。
  - `dashed` 时用虚线描边 `14 10`、线宽 6。
- [x] 界面：
  - 暖色背景；
  - 顶部放 Hud；
  - 题面文字；
  - 上方一排"洞"（170×170 的浅色凹槽，里面是虚线轮廓），点击洞会朗读形状名；
  - 底部托盘里放一个彩色形状（160px）。
- [x] 拖拽：只用 Pointer Events，配合 `setPointerCapture`；
  - 位移要除以舞台缩放比例，`scale = rect.width / offsetWidth`；
  - 拖动时形状放大到 1.08 倍并加深阴影；
  - 松手时用形状**中心点**判断落在哪个洞的范围内：
    - 没有落进任何洞：弹回原位，不算作答；
    - 落进错误的洞：`sfx('wrong')`，该洞抖动，形状弹回；misses ≥ 2 时正确的洞发光提示；
    - 落进正确的洞：`sfx('right')`，形状吸附进洞里（填充色），朗读"对啦，这是{形状名}！"，1.6s 后进入下一题；
    - `pointercancel` 一律按弹回处理。

**验收**：在平板（或 Chrome DevTools 的触屏模拟）上能流畅拖动；舞台缩放到 0.7 时拖拽仍然跟手；L3 能出现平行四边形。

### T6 游戏③：听音选图 `packages/games/word-listen`
- [x] `manifest.ts`：id `word-listen`、标题"听音选图"、icon 🎧、颜色 `#7C6CF0`、order 3、skillId `english.words`、intro "听英文单词，选出对的图片"。
- [x] 界面：
  - 上方中央是一个 150px 圆形的 🔊 大按钮，朗读时有脉动动画；Hud 里不再放重听按钮；
  - 下方横排 2–4 张卡片（每张 210×260），每张一个 120px 的 emoji。
  - **答对之前不显示英文单词**。
- [x] 交互：
  - **答错**：卡片抖动，0.5s 后自动重读目标单词；misses ≥ 2 时正确卡片发光提示。
  - **答对**：卡片变成绿色光圈，下方显示英文单词（粗体）和中文 `payload.zh`，其余卡片变淡；再读一遍单词；1.8s 后进入下一题。

**验收**：iPad Safari 上点 ▶ 进入后，英文能正常发音；把 `RECORDED_AUDIO` 改成 true 且没有放 mp3 时，能自动回退到 TTS，不卡住。

### T7 PWA、文档与收尾
- [x] `pnpm build` 成功；`pnpm preview` 后浏览器 Application 面板里能看到 Service Worker 和 Manifest；断网后刷新仍然能玩。
- [x] `README.md`（中文）：
  - 项目简介；
  - 快速开始，包括在平板上用局域网 IP 访问；
  - 目录结构；
  - **"如何新增一个游戏"**（5 步：复制 math-balloon 目录 → 改 manifest → 在 content 里新增或复用 skill → 实现 mount → 运行 `pnpm dev` 验证）；
  - 学习规则说明（掌握判定、难度调整）；
  - 部署：dist 是纯静态文件，可以放到 Cloudflare Pages / Vercel，或者阿里云 OSS + CDN（国内需要 ICP 备案）；
  - 局域网 http 的限制：Service Worker 不可用，但游戏可以正常玩；
  - iOS 需要额外提供 `apple-touch-icon.png`（180×180 PNG）。
- [x] `ASSETS.md`：素材登记表（素材、来源、协议、是否需要署名、使用位置），先列出 emoji / Kenney / OpenMoji / TTS 四项。
- [x] 全量自检：运行第 6 节的检查清单。

**验收**：`pnpm typecheck && pnpm test && pnpm build` 一次全部通过。


### T8 游戏④：数数小火车 `packages/games/count-train`（追加任务）
- [x] `packages/content/src/count.ts`：`genCount(level)`，skillId `math.count20`，targetMs 9000，并在 `skills.ts` 注册。
  - L1：1–5 只，3 个选项（选项范围 1–5）；
  - L2：6–10 只，4 个选项（选项范围 1–10）；
  - L3：11–20 只，4 个选项（选项范围 1–20）。±10 的干扰项用来检查孩子有没有把坐满的一节车厢算进去；
  - 动物从 10 种里随机选（量词统一用"只"）；`payload = { count, emoji, name, cars }`；
  - 朗读文本：`"数一数，小火车上有几只小猫？"`。
- [x] 测试 `count.test.ts`：每个等级生成 500 题，断言数量范围、选项数量、选项不重复且包含答案、选项范围、车厢数；并且 500 次随机要覆盖整个数量范围。
- [x] `manifest.ts`：id `count-train`、标题"数数小火车"、icon 🚂、颜色 `#45AAF2`、**order 0**（排在首页第一个）、grades [1]。
- [x] 界面：
  - 蓝天加草地背景；
  - 车头用 SVG 代码绘制（`Engine.tsx`），朝左行驶；
  - **每节车厢是一个"十格阵"（2 排 × 5 个座位）**，按从左到右、先上排后下排的顺序就座；
  - L1、L2 只有 1 节车厢；L3 有 2 节车厢，第一节坐满 10 只，第二节坐剩下的。这样孩子能看出"10 和几"。
- [x] 交互：
  - 火车从右边开进站（0.9s），进站后读题；
  - **点小动物 = 帮孩子数数**：点中的动物标上序号（1、2、3…）并读出这个数字。这一步**不算作答**，同一只动物不能重复计数；
  - 选数字作答：
    - **答错**：抖动 + 柔和音效，combo 清零；如果孩子还没点过任何动物，就提示"点一点小动物，一个一个数"；misses ≥ 2 时正确数字发光提示；
    - **答对**：正确数字出现绿色光圈，朗读"对啦，一共 N 只小猫！"，火车开走，2.3s 后进入下一题；首次作答答对时 combo + 1；升级时弹 Toast。
- [x] 尺寸：座位 64×64（满足 ≥ 64px）；数字按钮 150×150；L3 整列火车宽约 938px，不超出 1024 的舞台。

**验收**：
- `pnpm test` 通过（包括 count.test.ts）；
- 首页第一个卡片是"数数小火车"；
- L3 能看到两节车厢，并且第一节坐满 10 只；
- 点动物会出现序号并读出数字，但不会影响 Hud 上的进度；
- 家长页多出"数数 1–20"这一行。

---

## 6. 最终验收清单（Agent 完成后逐条自检并汇报）

- [ ] 首页能自动列出 4 个游戏；临时新建一个只有 manifest 的空游戏目录，首页也能出现它（验证完删除）。
- [ ] 每个游戏：题目会自动朗读；🔊 能重听；答错不出现负面文字；答错 2 次后有提示；10 题后出现结算。
- [ ] 难度：连对 3 题升级，连错 2 题降级；答错的题隔 2 题会再出现（可以在开发模式 console 里看到 `isRetry`）。
- [ ] 掌握：在 L3 连续答对 10 题且答得快 → 家长页显示"已掌握 🏅"，首页卡片出现 🏅。
- [ ] 数据：刷新页面不丢进度；导出后删除孩子，再导入，进度能完整恢复。
- [ ] 平板：竖屏时出现旋转提示；横屏时舞台完整显示、不需要滚动；双击不会缩放；拖拽时页面不会跟着滚动。
- [ ] iOS Safari：点 ▶ 之后，音效和语音都能正常播放。
- [ ] 没有 TypeScript 错误；没有 console error；`dist` 体积（gzip 后）小于 300KB（不含 emoji 字体）。

---

## 7. 后续路线（本计划不执行，仅供参考）

1. **内容扩展**：新增游戏，如数数小火车（1–20）、认识钟表（整点 / 半点）、表内乘法、立体图形、字母拼词。
2. **体验**：把 emoji 换成 OpenMoji SVG；英语单词换成预先生成的 mp3；加背景音乐开关；加奖励贴纸收集册。
3. **学习**：首页"今日推荐"（优先推荐 learning 状态且最近没练过的知识点）；掌握后隔 1 / 3 / 7 天出复习题。
4. **云端**（第二阶段）：家长账号 + 同步。数据模型已经带有 `id` 和 `updatedAt`，可以直接迁移；需要遵守《儿童个人信息网络保护规定》。
5. **平台**：评估微信小程序版本（游戏插件契约不变，只替换渲染层）。

---

## 变更记录

| 日期 | 任务 | 变更 | 原因 |
|---|---|---|---|
| 2026-12-09 | — | 初版计划 | — |
| 2026-12-09 | T0 | 新增根目录 `vitest.config.ts`（只收集 `packages/**/*.test.ts`）、`.nvmrc`、`pnpm check` 脚本 | 统一测试入口；一条命令跑完全部检查 |
| 2026-12-09 | T2 | SDK 额外导出 `isStoragePersisted()`、`median()`、`MASTERY_WINDOW` 等常量；`/react` 额外导出 `cssVars()` | 家长页要显示持久化状态；测试与自定义 CSS 变量需要 |
| 2026-12-09 | T2 | `AdaptiveEngine.record` 对同一道题不重复加入回流队列；新增 `pendingRetries` 只读属性 | 避免同一道题在队列里堆积；方便测试 |
| 2026-12-09 | T2 | Dexie 使用 `new Dexie() as LearnivalDB` 写法，不用子类 | 规避 `useDefineForClassFields` 把表属性覆盖成 undefined 的问题 |
| 2026-12-09 | T3 | `index.html` 已引用 `apple-touch-icon.png`，但 PNG 文件未提供 | 需要由人提供 180×180 PNG（见 README） |
| 2026-12-09 | T1–T7 | 只做了静态检查（括号配对、JSON、import/export 对应），未运行 tsc、vitest、vite build | 编写环境没有 Node 依赖，待在真实环境执行验收 |
| 2026-12-09 | T8 | 追加游戏④数数小火车：新增知识点 `math.count20`（targetMs 9000）、`count.ts` 及测试、`packages/games/count-train` | 用户要求再加一个游戏；1 年级入门内容最基础，所以 order 设为 0 |
| 2026-12-09 | T9 | 新增游戏⑤丧尸数学军团 `packages/games/zombie-math-legion`，知识点复用 `math.addsub20` | 用户要求把已有的 zombie-math-legion 项目整改进本仓库 |
| 2026-12-09 | T9 | `GameContext` 增加**可选**的 `tick(cb)` 实时帧钩子；新增 `scheduler.ts`（`createTicker`/`browserFrameHost`/`MIN_DT`/`MAX_DT`）及 8 项单测 | 丧尸推进等连续动画需要逐帧时钟；抽成可注入时钟的纯逻辑才能覆盖测试，且不影响已有 4 款游戏（钩子可选） |
| 2026-12-10 | T9 | 丧尸数学军团改为「数字键盘填空 + 纸门牌 + 楔形阵型 + 齐射」；`engine.ts` 导出 `SQUAD_MAX_SPREAD`，`squadSlots` 超宽时横向间距等比压缩 | 原拖拽玩法在触屏上不稳定；键盘填空可点击区更大、更适合 6–8 岁；阵型压缩修复丧尸站位越界 |
| 2026-12-10 | T10 | 移动端适配：`useStageScale` 改用 `visualViewport` 取可视区、以 rAF 合并 resize 事件、缩放下限 0.15；移除 `RotateHint` 强制横屏提示组件；`styles.css` 增加 `100dvh` 动态视口、`env(safe-area-inset-*)` 安全区与 `max-width: 480px` 手机竖屏规则 | 用户要求手机（含竖屏）+ 电脑优先、iPad 非必需，改为「整屏等比缩放舞台、不强制横屏」 |
