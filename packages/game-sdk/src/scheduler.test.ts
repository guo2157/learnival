import { describe, expect, it, vi } from 'vitest';
import { MAX_DT, MIN_DT, browserFrameHost, createTicker } from './scheduler';
import type { FrameHost } from './scheduler';

/** 用 Map 充当 rAF 队列，时钟由测试手动推进，不依赖浏览器 */
function fakeHost() {
  let nextId = 1;
  let clock = 0;
  const queue = new Map<number, (now: number) => void>();
  const host: FrameHost = {
    request(cb) {
      const id = nextId++;
      queue.set(id, cb);
      return id;
    },
    cancel(id) {
      queue.delete(id);
    },
    now: () => clock,
  };
  const advance = (ms: number) => {
    clock += ms;
    const pending = [...queue.values()];
    queue.clear();
    pending.forEach((cb) => cb(clock));
  };
  return {
    host,
    advance,
    queued: () => queue.size,
  };
}

describe('createTicker', () => {
  it('没有订阅者时不排队，也不会回调', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    expect(ticker.size).toBe(0);
    expect(ticker.running).toBe(false);
    f.advance(16);
    expect(ticker.running).toBe(false);
  });

  it('订阅后逐帧回调，dt 为真实间隔', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    const seen: number[] = [];
    ticker.subscribe((dt) => seen.push(dt));
    f.advance(16);
    f.advance(20);
    expect(seen).toEqual([16, 20]);
  });

  it('切后台导致的巨大间隔被钳制到 MAX_DT，重复回调被抬到 MIN_DT', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    const seen: number[] = [];
    ticker.subscribe((dt) => seen.push(dt));
    f.advance(5000);
    expect(seen[0]).toBe(MAX_DT);
    f.advance(0);
    expect(seen[1]).toBe(MIN_DT);
  });

  it('多个订阅者共用同一个 rAF，只排一帧', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    const a: number[] = [];
    const b: number[] = [];
    ticker.subscribe((dt) => a.push(dt));
    ticker.subscribe((dt) => b.push(dt));
    expect(f.queued()).toBe(1);
    f.advance(16);
    expect(a).toEqual([16]);
    expect(b).toEqual([16]);
    expect(f.queued()).toBe(1);
  });

  it('取消订阅是幂等的，全部取消后停掉循环', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    const seen: number[] = [];
    const off = ticker.subscribe((dt) => seen.push(dt));
    off();
    off();
    expect(ticker.size).toBe(0);
    expect(ticker.running).toBe(false);
    f.advance(16);
    expect(seen).toEqual([]);
  });

  it('回调内部取消订阅不会漏掉其他订阅者', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    const seen: number[] = [];
    const offA = ticker.subscribe(() => offA());
    ticker.subscribe((dt) => seen.push(dt));
    f.advance(16);
    expect(seen).toEqual([16]);
    expect(ticker.size).toBe(1);
  });

  it('单个回调抛错不影响其他回调与后续帧', () => {
    const f = fakeHost();
    const ticker = createTicker(f.host);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const seen: number[] = [];
    ticker.subscribe(() => {
      throw new Error('boom');
    });
    ticker.subscribe((dt) => seen.push(dt));
    f.advance(16);
    f.advance(16);
    expect(seen).toEqual([16, 16]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('browserFrameHost', () => {
  it('node 环境没有 requestAnimationFrame 时返回 null', () => {
    expect(typeof requestAnimationFrame).toBe('undefined');
    expect(browserFrameHost()).toBeNull();
  });
});
