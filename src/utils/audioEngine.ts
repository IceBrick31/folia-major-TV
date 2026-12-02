import type { AudioOutputConfig, Track } from '../shared/types';

interface NativeHiResAudioPlugin {
  play(options: {
    url: string;
    codec: string;
    sampleRate: number;
    bitDepth: number;
    passthrough: boolean;
  }): Promise<{ passthrough: boolean }>;
  pause(): Promise<void>;
  seek(options: { seconds: number }): Promise<void>;
  setVolume(options: { volume: number }): Promise<void>;
}

declare global {
  interface Window {
    Capacitor?: {
      Plugins?: {
        HiResAudioPlugin?: NativeHiResAudioPlugin;
      };
    };
  }
}

/**
 * Unified Hi-Res Audio Engine:
 * - On Android TV APK (Capacitor + Media3 ExoPlayer), delegates to HiResAudioPlugin for bit-perfect HDMI eARC passthrough.
 * - Supports real user-dropped local audio files (.flac/.mp3/.wav/.m4a) via HTMLAudioElement.
 * - In Desktop/Web preview without local file, synthesizes lush vocal-ballad piano arpeggios + warm string pads + lyrical melody.
 */
class HiResAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private localAudioEl: HTMLAudioElement | null = null;
  private localObjectUrl: string | null = null;
  private localTrackId: string | null = null;
  private activeTrack: Track | null = null;
  private isPlaying = false;
  private currentTime = 0;
  private lastTickPerf = 0;
  private lastChordStep = -1;
  private lastMelodyStep = -1;
  private volume = 0.78;
  private rafId: number | null = null;
  private onTimeCallback: ((time: number) => void) | null = null;
  private onEndedCallback: (() => void) | null = null;

  public isNativeBridgeAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.Capacitor?.Plugins?.HiResAudioPlugin);
  }

  public attachLocalAudioFile(trackId: string, file: File): Promise<number> {
    return new Promise((resolve) => {
      if (this.localObjectUrl) {
        URL.revokeObjectURL(this.localObjectUrl);
      }
      const objectUrl = URL.createObjectURL(file);
      this.localObjectUrl = objectUrl;
      this.localTrackId = trackId;

      if (!this.localAudioEl) {
        this.localAudioEl = new Audio();
        this.localAudioEl.preload = 'auto';
        this.localAudioEl.addEventListener('ended', () => {
          this.onEndedCallback?.();
        });
      }
      this.localAudioEl.src = objectUrl;
      this.localAudioEl.volume = this.volume;
      this.localAudioEl.onloadedmetadata = () => {
        const dur = Number.isFinite(this.localAudioEl?.duration)
          ? Math.round(this.localAudioEl!.duration)
          : 182;
        resolve(dur);
      };
      this.localAudioEl.onerror = () => resolve(182);
    });
  }

  private isUsingLocalAudio(): boolean {
    return Boolean(
      this.localAudioEl &&
        this.localTrackId &&
        this.activeTrack &&
        this.localTrackId === this.activeTrack.id
    );
  }

  private ensureWebAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.24;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private triggerWarmChord(frequencies: number[]) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const chordDuration = 3.4;

    frequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1250, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + chordDuration);

      const peak = idx === 0 ? 0.2 : 0.12;
      const delay = idx * 0.08; // Gentle grand piano arpeggio roll
      env.gain.setValueAtTime(0.0001, now + delay);
      env.gain.linearRampToValueAtTime(peak, now + delay + 0.14);
      env.gain.exponentialRampToValueAtTime(0.0001, now + chordDuration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(master);

      osc.start(now + delay);
      osc.stop(now + chordDuration + 0.08);
    });
  }

  private triggerMelodyNote(freq: number) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const noteDur = 1.15;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.08;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + noteDur);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + noteDur);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(master);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + noteDur + 0.05);
    overtone.stop(now + noteDur + 0.05);
  }

  public setCallbacks(onTime: (time: number) => void, onEnded: () => void) {
    this.onTimeCallback = onTime;
    this.onEndedCallback = onEnded;
  }

  public loadTrack(track: Track, initialTime = 0) {
    if (this.localAudioEl && this.localTrackId !== track.id) {
      this.localAudioEl.pause();
    }
    this.activeTrack = track;
    this.currentTime = initialTime;
    this.lastChordStep = -1;
    this.lastMelodyStep = -1;
  }

  public async play(track: Track, audioConfig: AudioOutputConfig, startAt?: number) {
    this.activeTrack = track;
    if (typeof startAt === 'number') {
      this.currentTime = startAt;
    }
    this.isPlaying = true;
    this.lastTickPerf = performance.now();

    if (this.isUsingLocalAudio() && this.localAudioEl) {
      if (Math.abs(this.localAudioEl.currentTime - this.currentTime) > 0.6) {
        this.localAudioEl.currentTime = this.currentTime;
      }
      this.localAudioEl.volume = this.volume;
      this.localAudioEl.play().catch(() => {});
      this.startLoop();
      return;
    }

    const native = window.Capacitor?.Plugins?.HiResAudioPlugin;
    if (native && track.streamUrl) {
      try {
        await native.play({
          url: track.streamUrl,
          codec: track.codec,
          sampleRate: track.sampleRate,
          bitDepth: track.bitDepth,
          passthrough: audioConfig.hdmiPassthrough,
        });
      } catch {
        // Fallback to Web Audio preview if native bridge rejects
      }
    } else {
      this.ensureWebAudioContext();
    }

    this.startLoop();
  }

  public pause() {
    this.isPlaying = false;
    this.localAudioEl?.pause();
    window.Capacitor?.Plugins?.HiResAudioPlugin?.pause().catch(() => {});
    this.stopLoop();
  }

  public seek(seconds: number) {
    const duration = this.activeTrack?.duration ?? 240;
    this.currentTime = Math.max(0, Math.min(duration, seconds));
    this.lastChordStep = -1;
    this.lastMelodyStep = -1;
    if (this.isUsingLocalAudio() && this.localAudioEl) {
      this.localAudioEl.currentTime = this.currentTime;
    }
    window.Capacitor?.Plugins?.HiResAudioPlugin?.seek({ seconds: this.currentTime }).catch(() => {});
    this.onTimeCallback?.(this.currentTime);
  }

  public setVolume(percent: number) {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.localAudioEl) {
      this.localAudioEl.volume = this.volume;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.24, this.ctx.currentTime, 0.04);
    }
    window.Capacitor?.Plugins?.HiResAudioPlugin?.setVolume({ volume: this.volume }).catch(() => {});
  }

  public getCurrentTime(): number {
    return this.currentTime;
  }

  private startLoop() {
    if (this.rafId !== null) return;
    this.lastTickPerf = performance.now();

    const tick = (now: number) => {
      if (!this.isPlaying || !this.activeTrack) {
        this.rafId = null;
        return;
      }

      if (this.isUsingLocalAudio() && this.localAudioEl) {
        this.currentTime = this.localAudioEl.currentTime;
        this.onTimeCallback?.(this.currentTime);
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const deltaSec = Math.min(0.25, Math.max(0, (now - this.lastTickPerf) / 1000));
      this.lastTickPerf = now;
      this.currentTime += deltaSec;

      const beatSec = 60 / Math.max(50, this.activeTrack.bpm);
      const barDuration = beatSec * 4;
      const chordStep = Math.floor(this.currentTime / barDuration);
      if (chordStep !== this.lastChordStep && this.activeTrack.chordProgression.length > 0) {
        this.lastChordStep = chordStep;
        const chord =
          this.activeTrack.chordProgression[chordStep % this.activeTrack.chordProgression.length];
        this.triggerWarmChord(chord);
      }

      if (this.activeTrack.melodyNotes && this.activeTrack.melodyNotes.length > 0) {
        const melodyStep = Math.floor(this.currentTime / beatSec);
        if (melodyStep !== this.lastMelodyStep) {
          this.lastMelodyStep = melodyStep;
          const note =
            this.activeTrack.melodyNotes[melodyStep % this.activeTrack.melodyNotes.length];
          if (note > 0) {
            this.triggerMelodyNote(note);
          }
        }
      }

      if (this.currentTime >= this.activeTrack.duration) {
        this.currentTime = 0;
        this.lastChordStep = -1;
        this.lastMelodyStep = -1;
        this.onEndedCallback?.();
      } else {
        this.onTimeCallback?.(this.currentTime);
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

export const audioEngine = new HiResAudioEngine();
