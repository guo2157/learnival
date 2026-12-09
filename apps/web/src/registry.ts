import type { GameManifest } from '@learnival/game-sdk';

/** 自动发现 packages/games/<id>/manifest.ts。新增游戏不需要改这里 */
const modules = import.meta.glob<GameManifest>('../../../packages/games/*/manifest.ts', {
  eager: true,
  import: 'default',
});

export const games: GameManifest[] = Object.values(modules).sort(
  (a, b) => (a.order ?? 99) - (b.order ?? 99),
);

export const findGame = (id?: string): GameManifest | undefined => games.find((g) => g.id === id);
