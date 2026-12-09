# 🎪 Learnival 学趣嘉年华

面向 **1–2 年级（6–8 岁）** 小学生的网页学习小游戏合集。平板横屏优先，支持离线（PWA），无需账号，进度保存在本机。

| 游戏 | 知识点 | 玩法 |
|---|---|---|
| 🚂 数数小火车 | 数数 1–20 | 数一数车上有几只小动物（点动物可以帮着数） |
| 🎈 数学气球 | 20 以内加减法 | 点中写着正确答案的气球 |
| 🔷 形状配对 | 认识平面图形 | 把形状拖回它的家 |
| 🎧 听音选图 | 英语单词听力（55 词） | 听英文单词，选出对的图片 |

## 快速开始

```bash
# Node >= 20，安装 pnpm：corepack enable
pnpm install
pnpm dev
```

- 电脑浏览器打开终端显示的地址（默认 http://localhost:5173）。
- **平板试玩**：平板和电脑连同一个 Wi‑Fi，打开 `http://<电脑局域网IP>:5173`。
  - 局域网 http 不是安全上下文，Service Worker（离线）不可用，但游戏可以正常玩。
- 先点 ▶（解锁声音）→ 新建孩子 → 选择游戏。

其他命令：

```bash
pnpm test        # 单元测试
pnpm typecheck   # 类型检查
pnpm build       # 生产构建，输出 apps/web/dist
pnpm preview     # 预览生产构建
pnpm check       # typecheck + test + build
```

## 目录结构

```
learnival/
├── apps/web/                 # 门户（Vite + React + PWA）
├── packages/
│   ├── content/              # 知识点 + 题目生成器（纯 TS）
│   ├── game-sdk/             # 游戏契约、存储、难度、掌握判定、音频
│   └── games/
│       ├── count-train/
│       ├── math-balloon/
│       ├── shape-sorter/
│       └── word-listen/
├── PLAN.md                   # Agent 执行计划与接口契约
├── AGENTS.md                 # Agent 工作守则
└── ASSETS.md                 # 素材来源与协议
```

## 如何新增一个游戏（5 步）

1. 复制 `packages/games/math-balloon` → `packages/games/<new-id>`，改 `package.json` 的 `name`。
2. 改 `manifest.ts`（`id` 与目录名一致，填写标题、图标、颜色、`skillId`）。
3. 在 `packages/content` 复用或新增知识点（写 `generate(level)` 并在 `skills.ts` 注册）。
4. 在 `src/index.tsx` 实现 `mount(el, ctx)`：`ctx.nextQuestion()` 取题，`ctx.answer()` 交卷，题目答完调用 `ctx.finish()`。
5. `pnpm install && pnpm dev`，首页会自动出现新游戏。

## 学习规则

- **难度自动调整**：每个知识点 3 关。连对 3 题升一关，连错 2 题降一关；下次进入从上次的关卡开始。
- **错题回流**：答错的题，隔 2 道题后会再出一次（选项重新打乱）。
- **掌握判定**：在第 3 关的最近 10 题中，正确率 ≥ 80%，并且答对题的中位用时 ≤ 阈值（数数 9 秒、加减法 6 秒、形状 7 秒、单词 6 秒）→ 🏅 学会啦。
- **只给正向反馈**：答错不扣分，答错 2 次会提示正确答案。

## 数据与隐私

- 不需要账号，不联网上传任何数据；进度保存在浏览器 IndexedDB。
- 家长中心（需要答一道乘法题才能进入）可以查看进度、**导出/导入**进度文件、删除孩子档案。
- iPad 建议「添加到主屏幕」，避免 Safari 长期不访问时自动清除数据。

## 部署

`pnpm build` 后，`apps/web/dist` 是纯静态文件（使用 HashRouter 和相对路径，可以放在任意子目录）。

- 海外 / 自用：Cloudflare Pages、Vercel、GitHub Pages。
- 国内：阿里云 OSS / 腾讯云 COS + CDN（绑定自己的域名需要 ICP 备案）。
- iOS 主屏幕图标需要 PNG：请放置 `apps/web/public/apple-touch-icon.png`（180×180）。

## 英语发音

默认使用设备自带的语音合成（`speechSynthesis`），不同设备音色不同。想统一发音：

1. 把录音放到 `apps/web/public/audio/en/<word>.mp3`（如 `apple.mp3`）。
2. 把 `packages/content/src/english.ts` 中的 `RECORDED_AUDIO` 改为 `true`。

缺少某个文件时会自动回退到语音合成。
