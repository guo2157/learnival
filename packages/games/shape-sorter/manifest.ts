import type { GameManifest } from '@learnival/game-sdk';

const manifest: GameManifest = {
  id: 'shape-sorter',
  title: '形状配对',
  intro: '把形状拖回它的家',
  icon: '🔷',
  color: '#4ECDC4',
  subject: 'shape',
  grades: [1],
  skillId: 'shape.plane',
  order: 2,
  load: () => import('./src/index'),
};

export default manifest;
