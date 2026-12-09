import type { GameManifest } from '@learnival/game-sdk';

const manifest: GameManifest = {
  id: 'math-balloon',
  title: '数学气球',
  intro: '点中写着正确答案的气球',
  icon: '🎈',
  color: '#FF8A65',
  subject: 'math',
  grades: [1],
  skillId: 'math.addsub20',
  order: 1,
  load: () => import('./src/index'),
};

export default manifest;
