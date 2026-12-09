import { useEffect, useState } from 'react';

export const STAGE_W = 1024;
export const STAGE_H = 768;

function compute(): number {
  return Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
}

/** 1024×768 舞台按窗口等比缩放 */
export function useStageScale(): number {
  const [scale, setScale] = useState(compute);
  useEffect(() => {
    const onResize = () => setScale(compute());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  return scale;
}
