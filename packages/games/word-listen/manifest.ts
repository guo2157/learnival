import type { GameManifest } from '@learnival/game-sdk';

const manifest: GameManifest = {
  id: 'word-listen',
  title: '听音选图',
  intro: '听英文单词，选出对的图片',
  icon: '🎧',
  color: '#7C6CF0',
  subject: 'english',
  grades: [1, 2],
  skillId: 'english.words',
  order: 3,
  load: () => import('./src/index'),
};

export default manifest;
