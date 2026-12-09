import type { GameManifest } from '@learnival/game-sdk';

const manifest: GameManifest = {
  id: 'count-train',
  title: '数数小火车',
  intro: '数一数车上有几只小动物',
  icon: '🚂',
  color: '#45AAF2',
  subject: 'math',
  grades: [1],
  skillId: 'math.count20',
  // 最基础的内容，排在首页第一个
  order: 0,
  load: () => import('./src/index'),
};

export default manifest;
