import type * as Tone from 'tone';
import type { GiftArchetype } from '../types/solsticio';

type AudioSessionNavigator = Navigator & {
  audioSession?: { type: string };
};

/** iOS silences Web Audio while the ring switch is on silent, unless the session is playback. */
const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQEAAIA=';

let silentUnlock: HTMLAudioElement | null = null;

function prepareMobilePlayback() {
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (session) {
    try {
      session.type = 'playback';
    } catch {
      // Safari can reject an unsupported session type; the silent element still helps.
    }
    return;
  }

  if (typeof Audio === 'undefined') return;
  if (!silentUnlock) {
    silentUnlock = new Audio(SILENT_WAV);
    silentUnlock.loop = true;
    silentUnlock.preload = 'auto';
    silentUnlock.setAttribute('playsinline', 'true');
    silentUnlock.volume = 0.01;
  }
  void silentUnlock.play().catch(() => undefined);
}

class StudioSoundEngine {
  private initialized = false;
  private initializing: Promise<void> | null = null;
  private isMuted = false;
  private ambientActive = false;
  // Tone.js is imported dynamically on first use (first gesture / sound):
  // it stays out of the initial bundle that mobile parses before first paint.
  private toneLib: typeof Tone | null = null;

  private masterGain: Tone.Gain | null = null;
  private reverb: Tone.Reverb | null = null;
  private pingPong: Tone.PingPongDelay | null = null;

  private celestaSynth: Tone.PolySynth<Tone.FMSynth> | null = null;
  private boxThudSynth: Tone.MembraneSynth | null = null;
  private glassClinkSynth: Tone.PolySynth<Tone.FMSynth> | null = null;

  private padFilter: Tone.Filter | null = null;
  private padSynth: Tone.PolySynth<Tone.Synth> | null = null;
  private ambientTimer: number | null = null;
  private sparkleTimer: number | null = null;
  private chordIndex = 0;

  private lastCollisionAt = new Map<string, number>();
  private globalCollisionLastAt = 0;

  private readonly winterChords: string[][] = [
    ['D3', 'A3', 'E4', 'F#4'],
    ['B2', 'F#3', 'D4', 'A4'],
    ['G2', 'D3', 'A3', 'B3'],
    ['A2', 'E3', 'C#4', 'E4'],
  ];

  private readonly sparkleNotes = ['A5', 'B5', 'D6', 'E6', 'F#6', 'A6'];

  public async ensureReady(): Promise<boolean> {
    prepareMobilePlayback();
    if (this.initialized) {
      if (!this.toneLib) return false;
      const context = this.toneLib.getContext();
      if (context.state !== 'running') {
        try {
          await context.resume();
        } catch {
          return false;
        }
      }
      return true;
    }
    if (this.initializing) {
      await this.initializing;
      return this.initialized;
    }

    this.initializing = (async () => {
      try {
        prepareMobilePlayback();
        const Tone = await import('tone');
        this.toneLib = Tone;
        await Tone.start();

        this.masterGain = new Tone.Gain(this.isMuted ? 0 : 0.82).toDestination();

        this.reverb = new Tone.Reverb({
          decay: 4.2,
          preDelay: 0.03,
          wet: 0.46,
        });
        try {
          await this.reverb.generate();
          this.reverb.connect(this.masterGain);
        } catch {
          // iOS can fail the offline reverb render; keep the dry path so taps still sound.
          this.reverb.dispose();
          this.reverb = null;
        }

        this.pingPong = new Tone.PingPongDelay({
          delayTime: '8n.',
          feedback: 0.24,
          wet: 0.2,
        });

        if (this.reverb) this.pingPong.connect(this.reverb);
        else this.pingPong.connect(this.masterGain);

        // 1. Warm Celesta / Vibraphone FM PolySynth for openings, edition shifts & shakes
        this.celestaSynth = new Tone.PolySynth(Tone.FMSynth, {
          harmonicity: 3.01,
          modulationIndex: 4.5,
          oscillator: { type: 'sine' },
          envelope: {
            attack: 0.008,
            decay: 1.35,
            sustain: 0.08,
            release: 2.1,
          },
          modulation: { type: 'triangle' },
          modulationEnvelope: {
            attack: 0.004,
            decay: 0.45,
            sustain: 0.0,
            release: 0.6,
          },
          volume: -10,
        });
        this.celestaSynth.connect(this.pingPong);

        // 2. Organic MembraneSynth for tactile cotton-box collisions on terrazzo
        this.boxThudSynth = new Tone.MembraneSynth({
          pitchDecay: 0.032,
          octaves: 2.6,
          oscillator: { type: 'sine' },
          envelope: {
            attack: 0.002,
            decay: 0.16,
            sustain: 0,
            release: 0.12,
          },
          volume: -13,
        });
        this.boxThudSynth.connect(this.reverb ?? this.masterGain);

        // 3. Crystalline high-harmonic glass clink for Refractive Orbs
        this.glassClinkSynth = new Tone.PolySynth(Tone.FMSynth, {
          harmonicity: 5.4,
          modulationIndex: 9,
          oscillator: { type: 'sine' },
          envelope: {
            attack: 0.001,
            decay: 0.65,
            sustain: 0.0,
            release: 1.1,
          },
          modulation: { type: 'sine' },
          modulationEnvelope: {
            attack: 0.001,
            decay: 0.18,
            sustain: 0,
            release: 0.2,
          },
          volume: -14,
        });
        this.glassClinkSynth.connect(this.pingPong);

        // 4. Generative Winter Pad Soundscape
        this.padFilter = new Tone.Filter({
          type: 'lowpass',
          frequency: 620,
          rolloff: -24,
          Q: 1.1,
        });
        this.padFilter.connect(this.reverb ?? this.masterGain);

        this.padSynth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'fatsawtooth', count: 3, spread: 18 },
          envelope: {
            attack: 2.6,
            decay: 2.2,
            sustain: 0.72,
            release: 4.2,
          },
          volume: -23,
        });
        this.padSynth.connect(this.padFilter);

        this.initialized = true;
      } catch {
        // Browser may block if no user gesture yet
      } finally {
        this.initializing = null;
      }
    })();

    await this.initializing;
    return this.initialized;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain) {
      this.masterGain.gain.rampTo(muted ? 0 : 0.82, 0.25);
    }
  }

  public async setAmbientMusic(enabled: boolean) {
    this.ambientActive = enabled;
    if (enabled) {
      const ok = await this.ensureReady();
      if (!ok || !this.ambientActive) return;
      this.startAmbientLoop();
    } else {
      this.stopAmbientLoop();
    }
  }

  private startAmbientLoop() {
    this.stopAmbientLoop();
    const playNextChord = () => {
      if (!this.ambientActive || !this.padSynth || this.isMuted) return;
      const chord = this.winterChords[this.chordIndex % this.winterChords.length];
      this.chordIndex++;
      const now = (this.toneLib?.now() ?? 0);
      this.padSynth.triggerAttackRelease(chord, 6.2, now, 0.42);
    };

    playNextChord();
    this.ambientTimer = window.setInterval(playNextChord, 6600);

    this.sparkleTimer = window.setInterval(() => {
      if (!this.ambientActive || !this.celestaSynth || this.isMuted) return;
      if (Math.random() > 0.35) {
        const note = this.sparkleNotes[Math.floor(Math.random() * this.sparkleNotes.length)];
        this.celestaSynth.triggerAttackRelease(note, '8n', (this.toneLib?.now() ?? 0), 0.22);
      }
    }, 2800);
  }

  private stopAmbientLoop() {
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.sparkleTimer !== null) {
      clearInterval(this.sparkleTimer);
      this.sparkleTimer = null;
    }
    if (this.padSynth) {
      this.padSynth.releaseAll();
    }
  }

  /**
   * Velocity-sensitive impact sound with 160ms per-body throttle & global anti-saturation guard
   */
  public playGiftImpact(giftId: string, archetype: GiftArchetype, impactSpeed: number) {
    if (!this.initialized || this.isMuted) return;
    if (impactSpeed < 0.65) return;

    const nowMs = performance.now();
    const prevBodyMs = this.lastCollisionAt.get(giftId) ?? 0;
    if (nowMs - prevBodyMs < 160) return;
    if (nowMs - this.globalCollisionLastAt < 48) return;

    this.lastCollisionAt.set(giftId, nowMs);
    this.globalCollisionLastAt = nowMs;

    const normVel = Math.min(1, Math.max(0.12, (impactSpeed - 0.5) / 7.5));
    const t = (this.toneLib?.now() ?? 0);

    if (archetype === 'orb') {
      const glassNotes = ['D6', 'F#6', 'A6', 'B6', 'E6'];
      const pick = glassNotes[Math.floor(Math.random() * glassNotes.length)];
      this.glassClinkSynth?.triggerAttackRelease(pick, '16n', t, normVel * 0.68);
    } else {
      const baseNote = archetype === 'hatbox' ? 'G2' : 'F2';
      this.boxThudSynth?.triggerAttackRelease(baseNote, '32n', t, normVel * 0.78);
    }
  }

  public async playGiftOpen(archetype: GiftArchetype) {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    const notes =
      archetype === 'orb'
        ? ['A4', 'E5', 'A5', 'C#6']
        : ['D4', 'A4', 'E5', 'F#5'];

    notes.forEach((n, idx) => {
      this.celestaSynth?.triggerAttackRelease(n, '4n', now + idx * 0.065, 0.42 - idx * 0.04);
    });
  }

  public async playGiftDropRelease() {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    this.celestaSynth.triggerAttackRelease(['F#5', 'A5'], '8n', now, 0.34);
  }

  public async playTreeShakeCascade() {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    const cascade = ['D5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6', 'A6'];
    cascade.forEach((note, idx) => {
      this.celestaSynth?.triggerAttackRelease(
        note,
        '8n',
        now + idx * 0.055,
        0.38 - idx * 0.025
      );
    });
  }

  public async playEditionPulse() {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    this.celestaSynth.triggerAttackRelease(['A4', 'E5', 'B5'], '4n', now, 0.28);
  }

  public async playAtmosphereShift() {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    this.celestaSynth.triggerAttackRelease(['D4', 'A4'], '4n', now, 0.22);
  }

  public async playGiftFlip(archetype: GiftArchetype) {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    const arpeggio =
      archetype === 'orb'
        ? ['E5', 'A5', 'C#6', 'E6']
        : ['D5', 'F#5', 'A5', 'D6'];
    arpeggio.forEach((note, idx) => {
      this.celestaSynth?.triggerAttackRelease(note, '16n', now + idx * 0.042, 0.34 - idx * 0.03);
    });
  }

  public playCursorBrush(archetype: GiftArchetype) {
    if (!this.initialized || this.isMuted) return;
    this.playGiftImpact(`brush-${Math.random()}`, archetype, 2.4);
  }

  /**
   * Playable 8-Note D-Lydian Celestial Harp when brushing the cursor across the 8 fluted sculptural tiers
   */
  private lastTierPluckAt = 0;
  private readonly tierLydianScale = ['D4', 'E4', 'F#4', 'G#4', 'A4', 'B4', 'C#5', 'D5'];

  public playTierHarmonic(tierIndex: number) {
    if (!this.initialized || this.isMuted || !this.celestaSynth) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTierPluckAt < 75) return;
    this.lastTierPluckAt = nowMs;

    const note = this.tierLydianScale[Math.max(0, Math.min(7, tierIndex))];
    this.celestaSynth.triggerAttackRelease(note, '8n', (this.toneLib?.now() ?? 0), 0.24);
  }

  public async playGiftShowerCascade() {
    const ok = await this.ensureReady();
    if (!ok || this.isMuted || !this.celestaSynth) return;

    const now = (this.toneLib?.now() ?? 0);
    const notes = ['A4', 'D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'F#6'];
    notes.forEach((note, idx) => {
      this.celestaSynth?.triggerAttackRelease(
        note,
        '8n',
        now + idx * 0.075,
        0.34 - idx * 0.02
      );
    });
  }
}

export const soundEngine = new StudioSoundEngine();
