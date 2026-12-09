/**
 * 帧调度：把 requestAnimationFrame 的调度与 dt 计算抽成纯逻辑。
 * 环境通过 FrameHost 注入，测试里可以用假时钟推进，不需要真实浏览器。
 */

/** 单帧增量的下界：低于此值说明有重复回调，按 1ms 处理 */
export const MIN_DT = 1;
/** 单帧增量的上界：切到后台再回来时 now 会跳跃，钳制到 50ms 避免物理瞬移 */
export const MAX_DT = 50;

export interface FrameHost {
  request(cb: (now: number) => void): number;
  cancel(id: number): void;
  now(): number;
}

export interface Ticker {
  /** 订阅逐帧回调，返回取消订阅函数（幂等） */
  subscribe(cb: (dtMs: number) => void): () => void;
  /** 当前订阅数 */
  readonly size: number;
  /** 是否有 rAF 正在排队 */
  readonly running: boolean;
}

export function createTicker(host: FrameHost): Ticker {
  const subs = new Set<(dtMs: number) => void>();
  let frameId: number | null = null;
  let last = 0;

  const pump = (now: number): void => {
    if (subs.size === 0) {
      frameId = null;
      return;
    }
    const dt = Math.min(MAX_DT, Math.max(MIN_DT, now - last));
    last = now;
    // 复制一份再遍历：回调里可能取消订阅
    for (const cb of [...subs]) {
      try {
        cb(dt);
      } catch (e: unknown) {
        console.warn('[learnival] tick 回调异常', e);
      }
    }
    if (subs.size === 0) {
      frameId = null;
      return;
    }
    frameId = host.request(pump);
  };

  return {
    subscribe(cb) {
      subs.add(cb);
      if (frameId === null) {
        last = host.now();
        frameId = host.request(pump);
      }
      return () => {
        subs.delete(cb);
        if (subs.size === 0 && frameId !== null) {
          host.cancel(frameId);
          frameId = null;
        }
      };
    },
    get size() {
      return subs.size;
    },
    get running() {
      return frameId !== null;
    },
  };
}

/** 浏览器环境；没有 rAF（SSR / node）时返回 null，调用方退化为空操作 */
export function browserFrameHost(): FrameHost | null {
  if (typeof requestAnimationFrame !== 'function') return null;
  return {
    request: (cb) => requestAnimationFrame(cb),
    cancel: (id) => cancelAnimationFrame(id),
    now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  };
}
