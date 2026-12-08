/**
 * Early Years Audio-First Service
 * Uses browser Web Speech API + Web Audio API (100% free, offline-capable).
 * Always stops previous audio before starting a new instruction to prevent overlapping.
 */
import { SpeechService } from './speechService';

class EarlyYearsAudioManager {
  public audioEnabled = true;
  public musicEnabled = false;
  public volume = 0.85;
  private ctx: AudioContext | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private noteIdx = 0;

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: { audioEnabled?: boolean; musicEnabled?: boolean; volume?: number }) {
    if (opts.audioEnabled !== undefined) this.audioEnabled = opts.audioEnabled;
    if (opts.volume !== undefined) this.volume = Math.max(0, Math.min(1, opts.volume));
    if (opts.musicEnabled !== undefined) {
      this.musicEnabled = opts.musicEnabled;
      if (this.musicEnabled && this.audioEnabled) {
        this.startSoftMusic();
      } else {
        this.stopSoftMusic();
      }
    }
    if (!this.audioEnabled) {
      this.stopAll();
    }
  }

  public speak(text: string, langCode = 'en-US') {
    if (!this.audioEnabled || !text) return;
    try {
      SpeechService.stopSpeaking();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = langCode;
        u.rate = 0.86; // Warm, clear preschool pacing
        u.pitch = 1.1;
        u.volume = this.volume;
        window.speechSynthesis.speak(u);
      }
    } catch {
      // Visual text fallback is always rendered on screen
    }
  }

  public playGentleSuccess() {
    if (!this.audioEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 cheerful triad
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.09;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.12 * this.volume + 0.001, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {}
  }

  public playGentleTap() {
    if (!this.audioEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.06 * this.volume + 0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    } catch {}
  }

  public playGentleHint() {
    if (!this.audioEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(392, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(440, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06 * this.volume + 0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {}
  }

  public startSoftMusic() {
    if (this.musicTimer || !this.audioEnabled) return;
    const melody = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 392.0, 261.63];
    this.musicTimer = setInterval(() => {
      if (!this.audioEnabled || !this.musicEnabled) return;
      const ctx = this.getCtx();
      if (!ctx) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = melody[this.noteIdx % melody.length];
        this.noteIdx++;
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.025 * this.volume + 0.001, ctx.currentTime + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.85);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.9);
      } catch {}
    }, 1000);
  }

  public stopSoftMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public stopAll() {
    SpeechService.stopSpeaking();
    this.stopSoftMusic();
  }
}

export const earlyYearsAudio = new EarlyYearsAudioManager();
