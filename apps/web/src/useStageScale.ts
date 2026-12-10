import { useEffect, useState } from 'react';

export const STAGE_W = 1024;
export const STAGE_H = 768;

/** 缩放下限：软键盘弹出等极端情况下也不至于缩成看不见 */
const MIN_SCALE = 0.15;

/**
 * 取可视区尺寸。
 * 手机上 window.innerHeight 包含被浏览器地址栏遮住的部分，
 * visualViewport 才是真正能画的区域，所以优先用它。
 */
function viewportSize(): { w: number; h: number } {
  const vv = window.visualViewport;
  if (vv && vv.width > 0 && vv.height > 0) {
    return { w: vv.width, h: vv.height };
  }
  return { w: window.innerWidth, h: window.innerHeight };
}

function compute(): number {
  const { w, h } = viewportSize();
  if (w <= 0 || h <= 0) return 1;
  return Math.max(MIN_SCALE, Math.min(w / STAGE_W, h / STAGE_H));
}

/**
 * 1024×768 舞台按可视区等比缩放，横向与纵向都完整显示、不裁切。
 * 手机竖屏时舞台水平居中、上下留白；横屏与电脑则尽量铺满。
 */
export function useStageScale(): number {
  const [scale, setScale] = useState(compute);

  useEffect(() => {
    let raf = 0;
    // 用 rAF 合并连续事件，避免地址栏伸缩时反复重排
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setScale(compute()));
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    // 地址栏收起/展开、软键盘弹出只触发 visualViewport 的 resize
    window.visualViewport?.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('scroll', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('scroll', onResize);
    };
  }, []);

  return scale;
}
