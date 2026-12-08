/**
 * Early Years Audio-First Service
 * Uses browser Web Speech API + Web Audio API (100% free, offline-capable).
 * Includes 5 selectable preschool-friendly voice presets and real-time speaking state events.
 */
import { SpeechService } from './speechService';

export type EarlyYearsVoicePresetId =
  | 'warm_storyteller'
  | 'cheerful_buddy'
  | 'gentle_teacher'
  | 'playful_owl'
  | 'calm_lullaby';

export interface EarlyYearsVoicePreset {
  id: EarlyYearsVoicePresetId;
  label: string;
  emoji: string;
  description: string;
  rate: number;
  pitch: number;
  preferredVoiceHints: string[];
}

export const EARLY_YEARS_VOICE_PRESETS: EarlyYearsVoicePreset[] = [
  {
    id: 'warm_storyteller',
    label: 'Warm Storyteller',
    emoji: '📖',
    description: 'Gentle, natural storytelling voice',
    rate: 0.88,
    pitch: 1.05,
    preferredVoiceHints: ['samantha', 'victoria', 'karen', 'natural', 'google us english', 'aria', 'jenny']
  },
  {
    id: 'cheerful_buddy',
    label: 'Cheerful Buddy',
    emoji: '🌟',
    description: 'Bright and upbeat playful friend',
    rate: 0.94,
    pitch: 1.22,
    preferredVoiceHints: ['google uk english female', 'samantha', 'tessa', 'ava', 'sonia']
  },
  {
    id: 'gentle_teacher',
    label: 'Gentle Teacher',
    emoji: '🍎',
    description: 'Clear, steady, easy-to-follow pace',
    rate: 0.84,
    pitch: 1.0,
    preferredVoiceHints: ['daniel', 'alex', 'google uk english male', 'moira', 'oliver']
  },
  {
    id: 'playful_owl',
    label: 'Playful Owl',
    emoji: '🦉',
    description: 'Light, musical Bridgie the Owl tone',
    rate: 0.9,
    pitch: 1.32,
    preferredVoiceHints: ['samantha', 'karen', 'fiona', 'google us english']
  },
  {
    id: 'calm_lullaby',
    label: 'Calm Lullaby',
    emoji: '🌙',
    description: 'Extra soft and soothing slow pace',
    rate: 0.78,
    pitch: 0.96,
    preferredVoiceHints: ['moira', 'serena', 'daniel', 'samantha']
  }
];

const VOICE_STORAGE_KEY = 'edubridge_ey_voice_v1';

class EarlyYearsAudioManager {
  public audioEnabled = true;
  public musicEnabled = false;
  public volume = 0.85;
  public voicePresetId: EarlyYearsVoicePresetId = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(VOICE_STORAGE_KEY) : null;
      if (saved && EARLY_YEARS_VOICE_PRESETS.some((p) => p.id === saved)) {
        return saved as EarlyYearsVoicePresetId;
      }
    } catch {}
    return 'warm_storyteller';
  })();

  private ctx: AudioContext | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private noteIdx = 0;
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private speakingFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private isSpeakingNow = false;

  private setSpeaking(val: boolean) {
    this.isSpeakingNow = val;
    this.speakingListeners.forEach((cb) => {
      try {
        cb(val);
      } catch {}
    });
  }

  public subscribeSpeaking(cb: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(cb);
    cb(this.isSpeakingNow);
    return () => {
      this.speakingListeners.delete(cb);
    };
  }

  public getVoicePreset(): EarlyYearsVoicePreset {
    return EARLY_YEARS_VOICE_PRESETS.find((p) => p.id === this.voicePresetId) || EARLY_YEARS_VOICE_PRESETS[0];
  }

  public setVoicePreset(id: EarlyYearsVoicePresetId) {
    if (!EARLY_YEARS_VOICE_PRESETS.some((p) => p.id === id)) return;
    this.voicePresetId = id;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(VOICE_STORAGE_KEY, id);
      }
    } catch {}
  }

  private pickBestBrowserVoice(preset: EarlyYearsVoicePreset, langCode: string): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return null;
    const langPrefix = langCode.split('-')[0].toLowerCase();
    const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
    const pool = langVoices.length > 0 ? langVoices : voices;

    for (const hint of preset.preferredVoiceHints) {
      const match = pool.find((v) => v.name.toLowerCase().includes(hint));
      if (match) return match;
    }
    return pool[0] || null;
  }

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
    if (this.speakingFallbackTimer) {
      clearTimeout(this.speakingFallbackTimer);
      this.speakingFallbackTimer = null;
    }
    if (!this.audioEnabled || !text) {
      SpeechService.stopSpeaking();
      this.setSpeaking(false);
      return;
    }
    try {
      SpeechService.stopSpeaking();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const preset = this.getVoicePreset();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = langCode;
        u.rate = preset.rate;
        u.pitch = preset.pitch;
        u.volume = this.volume;
        const chosen = this.pickBestBrowserVoice(preset, langCode);
        if (chosen) u.voice = chosen;

        u.onstart = () => this.setSpeaking(true);
        u.onend = () => {
          if (this.speakingFallbackTimer) clearTimeout(this.speakingFallbackTimer);
          this.setSpeaking(false);
        };
        u.onerror = () => {
          if (this.speakingFallbackTimer) clearTimeout(this.speakingFallbackTimer);
          this.setSpeaking(false);
        };

        this.setSpeaking(true);
        window.speechSynthesis.speak(u);
        // Safety fallback in case a headless/mobile browser omits onend
        const estMs = Math.max(1800, Math.min(9000, text.length * 75));
        this.speakingFallbackTimer = setTimeout(() => this.setSpeaking(false), estMs);
      }
    } catch {
      this.setSpeaking(false);
    }
  }

  public playWingFlutter() {
    if (!this.audioEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      [440, 554.37, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.06);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.15, ctx.currentTime + i * 0.06 + 0.08);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.07 * this.volume + 0.001, ctx.currentTime + i * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.06 + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.06);
        osc.stop(ctx.currentTime + i * 0.06 + 0.13);
      });
    } catch {}
  }

  public playGentleSuccess() {
    if (!this.audioEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99];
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
    this.setSpeaking(false);
    this.stopSoftMusic();
  }
}

export const earlyYearsAudio = new EarlyYearsAudioManager();
