export type SoundEventName =
  | 'voice_join'
  | 'voice_leave'
  | 'mute'
  | 'unmute'
  | 'deafen'
  | 'undeafen'
  | 'stream_start'
  | 'stream_stop'
  | 'message'
  | 'mention';

export type SoundboardSynthPreset =
  | 'airhorn'
  | 'rimshot'
  | 'alert'
  | 'laser'
  | 'chime';

const STORAGE_CUSTOM_SOUNDS_KEY = 'alligator_custom_event_sounds_v1';

class AlligatorSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public volume = 0.45;
  private customEventSounds: Partial<Record<SoundEventName, string>> = {};

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(STORAGE_CUSTOM_SOUNDS_KEY);
        if (raw) {
          this.customEventSounds = JSON.parse(raw) as Partial<
            Record<SoundEventName, string>
          >;
        }
      } catch {
        // Ignore
      }
    }
  }

  public getCustomEventSounds(): Partial<Record<SoundEventName, string>> {
    return { ...this.customEventSounds };
  }

  public setCustomEventSound(event: SoundEventName, dataUrl: string | null) {
    if (!dataUrl) {
      delete this.customEventSounds[event];
    } else {
      this.customEventSounds[event] = dataUrl;
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          STORAGE_CUSTOM_SOUNDS_KEY,
          JSON.stringify(this.customEventSounds)
        );
      } catch {
        // Ignore quota errors
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    delaySec = 0,
    type: OscillatorType = 'sine',
    gainScale = 1,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + durationSec
      );
    }

    const peak = Math.max(0.001, this.volume * 0.25 * gainScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playAudioDataUrl(dataUrl: string): boolean {
    if (!this.enabled || typeof Audio === 'undefined' || !dataUrl) return false;
    try {
      const audio = new Audio(dataUrl);
      audio.volume = Math.min(1, Math.max(0, this.volume));
      audio.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  public playSoundboardClip(item: {
    kind: 'synth' | 'audio';
    synthPreset?: SoundboardSynthPreset;
    audioDataUrl?: string;
  }) {
    if (!this.enabled) return;
    if (item.kind === 'audio' && item.audioDataUrl) {
      this.playAudioDataUrl(item.audioDataUrl);
      return;
    }

    switch (item.synthPreset) {
      case 'airhorn':
        this.playTone(392, 0.14, 0, 'sawtooth', 0.9);
        this.playTone(392, 0.14, 0.16, 'sawtooth', 0.9);
        this.playTone(523.25, 0.35, 0.32, 'sawtooth', 1.0);
        break;
      case 'rimshot':
        this.playTone(180, 0.08, 0, 'triangle', 1.1, 90);
        this.playTone(180, 0.08, 0.11, 'triangle', 1.1, 90);
        this.playTone(520, 0.22, 0.23, 'sawtooth', 0.65, 220);
        break;
      case 'alert':
        this.playTone(880, 0.14, 0, 'square', 0.6);
        this.playTone(620, 0.14, 0.15, 'square', 0.6);
        this.playTone(880, 0.14, 0.3, 'square', 0.6);
        break;
      case 'laser':
        this.playTone(1300, 0.22, 0, 'sawtooth', 0.8, 140);
        break;
      case 'chime':
      default:
        this.playTone(523.25, 0.1, 0, 'triangle', 0.9);
        this.playTone(659.25, 0.1, 0.08, 'triangle', 0.95);
        this.playTone(783.99, 0.1, 0.16, 'triangle', 1);
        this.playTone(1046.5, 0.26, 0.24, 'triangle', 1.05);
        break;
    }
  }

  public play(event: SoundEventName) {
    if (!this.enabled) return;
    const customUrl = this.customEventSounds[event];
    if (customUrl && this.playAudioDataUrl(customUrl)) {
      return;
    }

    switch (event) {
      case 'voice_join':
        this.playTone(440, 0.11, 0, 'triangle', 1);
        this.playTone(587.33, 0.16, 0.08, 'triangle', 1.1);
        break;
      case 'voice_leave':
        this.playTone(523.25, 0.1, 0, 'triangle', 0.9);
        this.playTone(349.23, 0.16, 0.08, 'triangle', 0.9);
        break;
      case 'mute':
        this.playTone(330, 0.08, 0, 'sine', 0.8);
        this.playTone(247, 0.1, 0.055, 'sine', 0.7);
        break;
      case 'unmute':
        this.playTone(293.66, 0.08, 0, 'sine', 0.8);
        this.playTone(440, 0.11, 0.055, 'sine', 0.9);
        break;
      case 'deafen':
        this.playTone(392, 0.09, 0, 'sine', 0.8);
        this.playTone(261.63, 0.13, 0.06, 'sine', 0.85);
        break;
      case 'undeafen':
        this.playTone(261.63, 0.09, 0, 'sine', 0.8);
        this.playTone(392, 0.13, 0.06, 'sine', 0.9);
        break;
      case 'stream_start':
        this.playTone(523.25, 0.09, 0, 'triangle', 0.9);
        this.playTone(659.25, 0.09, 0.07, 'triangle', 0.95);
        this.playTone(783.99, 0.18, 0.14, 'triangle', 1);
        break;
      case 'stream_stop':
        this.playTone(659.25, 0.09, 0, 'triangle', 0.85);
        this.playTone(440, 0.16, 0.08, 'triangle', 0.85);
        break;
      case 'message':
        this.playTone(660, 0.07, 0, 'sine', 0.55);
        break;
      case 'mention':
        this.playTone(783.99, 0.09, 0, 'triangle', 0.9);
        this.playTone(1046.5, 0.15, 0.075, 'triangle', 0.95);
        break;
    }
  }
}

export const soundEngine = new AlligatorSoundEngine();
