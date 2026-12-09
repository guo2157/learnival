import type { Lang } from '@learnival/content';
import type { SfxName } from './types';

// 所有音频调用都不能抛错：孩子的设备千奇百怪，没声音也要能玩。

let audioCtx: AudioContext | null = null;
let currentAudio: HTMLAudioElement | null = null;
let voices: SpeechSynthesisVoice[] = [];

const hasWindow = typeof window !== 'undefined';
const hasTTS = () => hasWindow && 'speechSynthesis' in window;

function loadVoices(): void {
  try {
    voices = window.speechSynthesis.getVoices();
  } catch {
    voices = [];
  }
}
if (hasTTS()) {
  loadVoices();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
  } catch {
    /* 老 Safari 不支持 addEventListener */
  }
}

function getCtx(): AudioContext | null {
  try {
    if (!hasWindow) return null;
    if (!audioCtx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => undefined);
    return audioCtx;
  } catch {
    return null;
  }
}

/** 必须在 click 事件处理函数里调用（iOS 中 pointerdown 不算用户激活） */
export function unlockAudio(): void {
  try {
    const c = getCtx();
    if (c) {
      const buf = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    }
  } catch {
    /* ignore */
  }
  try {
    if (hasTTS()) {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }
  } catch {
    /* ignore */
  }
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) loadVoices();
  const norm = (s: string) => s.replace('_', '-').toLowerCase();
  const target = lang.toLowerCase();
  return (
    voices.find((v) => norm(v.lang) === target) ??
    voices.find((v) => norm(v.lang).startsWith(target.split('-')[0]))
  );
}

function speakTTS(text: string, lang: Lang): Promise<void> {
  return new Promise((resolve) => {
    if (!hasTTS() || !text.trim()) {
      resolve();
      return;
    }
    let done = false;
    let timer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve();
    };
    // 部分浏览器不触发 onend，用超时兜底
    timer = window.setTimeout(finish, text.length * 400 + 3000);
    try {
      const s = window.speechSynthesis;
      s.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      u.rate = lang === 'en-US' ? 0.8 : 0.95;
      u.pitch = 1.1;
      u.onend = finish;
      u.onerror = finish;
      s.speak(u);
    } catch {
      finish();
    }
  });
}

function playFile(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const once = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    try {
      const a = new Audio(url);
      currentAudio = a;
      a.onended = () => once(true);
      a.onerror = () => once(false);
      timer = window.setTimeout(() => once(true), 8000);
      a.play().catch(() => once(false));
    } catch {
      once(false);
    }
  });
}

export function stopSpeech(): void {
  try {
    if (hasTTS()) window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
  try {
    currentAudio?.pause();
  } catch {
    /* ignore */
  }
  currentAudio = null;
}

/** 有录音先播录音，失败回退 TTS */
export async function speak(text: string, lang: Lang = 'zh-CN', audio?: string): Promise<void> {
  if (!hasWindow) return;
  stopSpeech();
  if (audio) {
    const ok = await playFile(audio);
    if (ok) return;
  }
  await speakTTS(text, lang);
}

function tone(c: AudioContext, freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.22): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.05);
}

const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5;

/** Web Audio 合成音效，不需要音频文件 */
export function sfx(name: SfxName): void {
  try {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime + 0.01;
    switch (name) {
      case 'right':
        [C5, E5, G5].forEach((f, i) => tone(c, f, t + i * 0.1, 0.2));
        break;
      case 'wrong': // 柔和低音，不能刺耳
        tone(c, 220, t, 0.18, 'triangle', 0.12);
        tone(c, 196, t + 0.16, 0.24, 'triangle', 0.12);
        break;
      case 'pop':
        tone(c, C6, t, 0.08, 'sine', 0.25);
        tone(c, 1568, t + 0.05, 0.07, 'sine', 0.18);
        break;
      case 'levelup':
        [C5, E5, G5, C6].forEach((f, i) => tone(c, f, t + i * 0.11, 0.22, 'triangle'));
        break;
      case 'win': // 《小星星》前 7 个音
        [C5, C5, G5, G5, A5, A5, G5].forEach((f, i) => tone(c, f, t + i * 0.24, i === 6 ? 0.5 : 0.22, 'triangle', 0.2));
        break;
    }
  } catch {
    /* ignore */
  }
}
