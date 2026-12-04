/**
 * Web Audio API procedural sound synthesizer for EduBridge
 * Fully offline-capable without relying on external MP3 assets
 */
export type BeepToneId =
  | 'silk_tap'
  | 'raindrop'
  | 'cloud_whisper'
  | 'dew_chime'
  | 'velvet_pulse'
  | 'bamboo_drop'
  | 'feather_touch'
  | 'pebble_ripple'
  | 'moonlight_hum'
  | 'crystal_breath';

export interface BeepToneOption {
  id: BeepToneId;
  label: string;
  feel: 'Subtle' | 'Soft' | 'Gentle';
  description: string;
  freqStart: number;
  freqEnd?: number;
  durationSec: number;
  gainLevel: number;
  wave: OscillatorType;
}

export const GENTLE_BEEP_PRESETS: BeepToneOption[] = [
  { id: 'silk_tap', label: 'Silk Tap', feel: 'Subtle', description: 'Crisp, barely-there micro tap', freqStart: 720, durationSec: 0.035, gainLevel: 0.03, wave: 'sine' },
  { id: 'raindrop', label: 'Warm Raindrop', feel: 'Soft', description: 'Smooth upward water-drop glide', freqStart: 540, freqEnd: 680, durationSec: 0.06, gainLevel: 0.04, wave: 'sine' },
  { id: 'cloud_whisper', label: 'Cloud Whisper', feel: 'Gentle', description: 'Ultra-quiet 440 Hz airy tone', freqStart: 440, durationSec: 0.05, gainLevel: 0.025, wave: 'sine' },
  { id: 'dew_chime', label: 'Morning Dew Chime', feel: 'Soft', description: 'Warm triangle bell touch', freqStart: 660, freqEnd: 700, durationSec: 0.07, gainLevel: 0.035, wave: 'triangle' },
  { id: 'velvet_pulse', label: 'Velvet Pulse', feel: 'Subtle', description: 'Low-pitched mellow G4 pulse', freqStart: 392, durationSec: 0.045, gainLevel: 0.04, wave: 'sine' },
  { id: 'bamboo_drop', label: 'Bamboo Drop', feel: 'Gentle', description: 'Calm downward wooden chime', freqStart: 587, freqEnd: 493, durationSec: 0.055, gainLevel: 0.04, wave: 'sine' },
  { id: 'feather_touch', label: 'Feather Touch', feel: 'Subtle', description: 'Light, brief high-register tick', freqStart: 880, durationSec: 0.03, gainLevel: 0.025, wave: 'sine' },
  { id: 'pebble_ripple', label: 'Pebble Ripple', feel: 'Soft', description: 'Gentle two-tone harmonic lift', freqStart: 523, freqEnd: 659, durationSec: 0.07, gainLevel: 0.04, wave: 'sine' },
  { id: 'moonlight_hum', label: 'Moonlight Hum', feel: 'Gentle', description: 'Soothing deep E4 warmth', freqStart: 330, durationSec: 0.065, gainLevel: 0.045, wave: 'sine' },
  { id: 'crystal_breath', label: 'Crystal Breath', feel: 'Subtle', description: 'Delicate glass-like shimmer', freqStart: 784, freqEnd: 830, durationSec: 0.04, gainLevel: 0.03, wave: 'triangle' }
];

const BEEP_STORAGE_KEY = 'edubridge_beep_tone_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;
  public beepTone: BeepToneId = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(BEEP_STORAGE_KEY) : null;
      if (saved && GENTLE_BEEP_PRESETS.some((p) => p.id === saved)) return saved as BeepToneId;
    } catch {}
    return 'silk_tap';
  })();

  setBeepTone(toneId: BeepToneId) {
    if (GENTLE_BEEP_PRESETS.some((p) => p.id === toneId)) {
      this.beepTone = toneId;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(BEEP_STORAGE_KEY, toneId);
        }
      } catch {}
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  playSuccess() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';

      // Joyful two-tone arpeggio (C5 -> G5)
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.12); // G5

      osc2.frequency.setValueAtTime(659.25, now); // E5
      osc2.frequency.exponentialRampToValueAtTime(1046.50, now + 0.15); // C6

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.35);
      osc2.stop(now + 0.35);
    } catch {
      // Audio context restricted or unavailable
    }
  }

  playError() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.2);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch {
      // Audio context restricted or unavailable
    }
  }

  playLevelUp() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const notes = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.08;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      // Audio context restricted or unavailable
    }
  }

  playClick(overrideTone?: BeepToneId) {
    if (!this.enabled && !overrideTone) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const preset =
        GENTLE_BEEP_PRESETS.find((p) => p.id === (overrideTone || this.beepTone)) ||
        GENTLE_BEEP_PRESETS[0];

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = preset.wave;
      osc.frequency.setValueAtTime(preset.freqStart, now);
      if (preset.freqEnd && preset.freqEnd !== preset.freqStart) {
        osc.frequency.exponentialRampToValueAtTime(preset.freqEnd, now + preset.durationSec);
      }

      // Soft attack + gentle fade-out envelope so every beep feels subtle and calm
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(preset.gainLevel, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + preset.durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + preset.durationSec + 0.01);
    } catch {
      // Audio context restricted or unavailable
    }
  }
}

export const sound = new SoundEngine();
