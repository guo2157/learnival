import type { GameManifest } from '@learnival/game-sdk';

const manifest: GameManifest = {
  id: 'zombie-math-legion',
  title: '丧尸数学军团',
  intro: '答对加减门壮大队伍，开火打退围上来的小丧尸',
  icon: '🧟',
  color: '#6B7F4B',
  subject: 'math',
  grades: [1, 2],
  skillId: 'math.addsub20',
  // 排在已有四个游戏之后，难度更高一些
  order: 4,
  load: () => import('./src/index'),
};

export default manifest;
