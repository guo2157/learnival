import type { CSSProperties, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameContext } from '../types';
import './hud.css';

/** 用 React 实现游戏时的挂载辅助：返回卸载函数 */
export function mountReact(el: HTMLElement, node: ReactNode): () => void {
  const root = createRoot(el);
  root.render(node);
  return () => root.unmount();
}

export interface HudProps {
  ctx: GameContext;
  combo?: number;
  onReplay?: () => void;
}

/** 顶部：进度星 + 关卡旗 + 连击 + 重听按钮（左侧 120px 留给门户的 🏠 按钮） */
export function Hud({ ctx, combo = 0, onReplay }: HudProps) {
  const { done, total } = ctx.progress();
  return (
    <div className="lv-hud">
      <div className="lv-hud-left" />
      <div className="lv-hud-center">
        <div className="lv-stars" aria-label={`第 ${Math.min(done + 1, total)} 题，共 ${total} 题`}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i < done ? 'lv-star on' : 'lv-star'}>★</span>
          ))}
        </div>
        <div className="lv-meta">
          <span className="lv-level" aria-label={`第 ${ctx.level} 关`}>{'🚩'.repeat(ctx.level)}</span>
          {combo >= 3 && <span className="lv-combo" key={combo}>🔥×{combo}</span>}
        </div>
      </div>
      <div className="lv-hud-right">
        {onReplay && (
          <button type="button" className="lv-replay" onClick={onReplay} aria-label="再听一遍">🔊</button>
        )}
      </div>
    </div>
  );
}

/** 屏幕中央大字提示，1.2s 后上浮淡出。游戏负责在约 1.3s 后把 text 置回 null */
export function Toast({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div className="lv-toast" key={text} role="status">
      {text}
    </div>
  );
}

/** 给自定义 CSS 变量用的小工具 */
export function cssVars(vars: Record<string, string | number>): CSSProperties {
  return vars as CSSProperties;
}
