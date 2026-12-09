# AGENTS.md — Learnival（学趣嘉年华）

> 给编程 Agent（Claude Code / Codex / Cursor / Kiro 等）的工作守则。每次开始工作前先读本文件，再读 `PLAN.md`。
> `PLAN.md` 规定**做什么**，本文件规定**怎么做**。两者冲突时以 `PLAN.md` 第 4 节「接口契约」为准。

## 1. 项目一句话

面向 1–2 年级（6–8 岁）小学生的**网页学习小游戏合集**。平板横屏优先、纯前端、无账号、进度存本机 IndexedDB。
核心理念：**玩法与知识内容分离** —— 游戏只负责交互，题目由 `@learnival/content` 现场生成，对错/计时/难度/掌握度由 `@learnival/game-sdk` 统一处理。

## 2. 常用命令

```bash
pnpm install          # 安装（Node >= 20，pnpm 9）
pnpm dev              # 启动门户，局域网可访问（平板用 http://<电脑IP>:5173）
pnpm typecheck        # tsc 类型检查（覆盖 apps/web 与全部 packages）
pnpm test             # vitest：content 生成器、难度引擎、掌握判定
pnpm build            # 生产构建 + PWA
pnpm check            # typecheck + test + build，一次跑完 —— 提交前必须通过
```

## 3. 目录与依赖方向

```
packages/content     纯数据 + 题目生成器（不允许 DOM / React / Dexie）
packages/game-sdk    游戏契约、Dexie 存储、难度引擎、掌握判定、音频、React 辅助（/react 子路径）
packages/games/*     每个游戏一个包：manifest.ts + src/
apps/web             门户：启动页、选头像、首页、游戏页、家长页
```

依赖只能单向：`content ← game-sdk ← games/* ← apps/web`。
- `apps/web` **不得**在 package.json 中依赖具体游戏，游戏通过 `import.meta.glob` 自动发现。
- 游戏之间**不得**互相 import。
- `game-sdk/src/mastery.ts`、`difficulty.ts` 必须是纯逻辑：不能出现 `dexie`、`window`、`document`。

## 4. 代码规范

- TypeScript `strict`，禁止 `any`；外部数据用 `unknown` + 类型守卫收窄。
- 包的 `exports` 直接指向 `src/*.ts` 源码，不预编译。
- React 19 函数组件 + Hooks；不引入状态管理库、UI 组件库、动画库、拖拽库。
- 交互统一使用 **Pointer Events**（鼠标/手指同一套代码）；拖拽需 `setPointerCapture`，位移除以舞台缩放比例。
- 游戏舞台固定 **1024×768**，由门户 `transform: scale()` 缩放。游戏内部一律用绝对 px 布局，不要用 vw/vh。
- 样式：每个游戏一个 `style.css`，类名加游戏前缀（`ct-` / `mb-` / `ss-` / `wl-`），SDK 公共类前缀 `lv-`。
- 定时器统一收集到 `timers` ref，组件卸载时清理。
- 所有音频调用不能抛错（设备千差万别，没声音也必须能玩）。
- 用户可见文字一律简体中文；代码注释中英皆可，解释"为什么"而不是"做了什么"。

## 5. 儿童体验红线（Code Review 必查）

1. 可点击区域 ≥ 64px（以 1024×768 舞台计），主要按钮 ≥ 88px。
2. 每道题出现时自动朗读；提供 🔊 重听。
3. **只给正向反馈**：答错只抖动 + 柔和音效。禁止红叉、"错误"字样、扣分、失败音。
4. 同一题答错 2 次后，正确答案加 `.lv-hint` 发光提示。
5. 没有倒计时和时间压力。
6. 每局 10 题，结束给 1–3 星；星级只看"首次作答是否答对"。
7. 不接入任何广告、统计、第三方追踪 SDK；不收集任何个人信息（昵称只存在本机）。
8. 音频解锁必须在 `onClick` 中调用 `unlockAudio()`（iOS 中 pointerdown 不算用户激活）。

## 6. 如何新增一个游戏

1. 复制 `packages/games/math-balloon` 为 `packages/games/<new-id>`，修改 `package.json` 的 `name`。
2. 修改 `manifest.ts`：`id` 必须等于目录名；填写 `title / icon / color / order / skillId`。
3. 在 `packages/content` 中复用已有知识点，或新增 `generate(level)` 并在 `skills.ts` 注册（同时补测试）。
4. 在 `src/index.tsx` 实现 `GameModule.mount(el, ctx)`：
   - 循环：`ctx.nextQuestion()` → 渲染 → 用户作答时调用 `ctx.answer(q, choiceId)` → 答对后进入下一题；
   - `nextQuestion()` 返回 `null` 时调用 `ctx.finish()`；
   - **不要**自己判对错、计时或写数据库。
5. `pnpm install && pnpm dev`，首页应自动出现新卡片；再运行 `pnpm check`。

## 7. 测试要求

- `content` 的每个生成器：每个等级至少生成 300 题，断言范围、选项数量、去重、包含答案。
- `game-sdk` 的纯逻辑（难度、掌握）必须有单测；修改阈值时同步改 `PLAN.md` 第 4 节和测试。
- UI 暂不做自动化测试；改动 UI 后按 `PLAN.md` 第 6 节手动自测清单检查。

## 8. Git 约定

- 提交信息：`<type>(<scope>): <中文说明>`，type ∈ feat / fix / refactor / test / docs / chore / style，scope ∈ content / sdk / web / count-train / math-balloon / shape-sorter / word-listen / repo。
  例：`feat(word-listen): 答错后自动重读单词`
- 一个任务（PLAN.md 中的 Tn）至少一个提交；提交前 `pnpm check` 必须通过。
- 不要提交 `node_modules`、`dist`、`dev-dist`。
- 除非用户明确要求，不要 push 到远程，也不要创建 PR。

## 9. 禁止事项

- 不要新增后端、账号、登录、云同步（属于第二阶段，见 `PLAN.md` 第 7 节）。
- 不要更换技术栈或引入 `PLAN.md` 第 2 节以外的运行时依赖；确需引入时在 `PLAN.md`「变更记录」写明原因。
- 不要修改 Dexie 已发布的表结构；需要时新增 `db.version(n+1)` 并写迁移。
- 不要使用未登记来源或协议不明的素材；新增素材必须登记到 `ASSETS.md`。
- 不要在代码、日志、提交中写入任何密钥或个人信息。

## 10. 遇到不确定时

选择**最简单、对儿童最友好**的方案，继续执行，并在 `PLAN.md`「变更记录」中写一行：日期、任务、变更、原因，标注「Agent 自主决定，待复核」。
