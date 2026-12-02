/**
 * Procedural Web Audio API Sound Synthesis & Dynamic Cross-Fading Engine
 * Features:
 * - Dynamic, click-free cross-fading between 6 custom zone soundscapes + open parkway
 * - Suburban breeze (Makaturing), Mall chatter (Megamall), Sizzling broth (Gongfu),
 *   Fairy light wind chimes (Tatalon), Modern ambient pad (World Vision),
 *   and Gentle acoustic guitar arpeggios (QC Residence).
 * - Full SFX suite: footsteps, dialogue blips, cat purrs/chirps, hotpot dips, fanfares.
 * - 100% procedural Web Audio synthesis — zero external MP3s, zero 404s.
 */

import { ZoneId, GAME_ZONES, calculateZoneWeights } from './zones.ts';
import { SurfaceType } from './surfaces.ts';

interface ZoneTrack {
  gainNode: GainNode;
  targetVolume: number;
  stopNodes?: () => void;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private masterGain: GainNode | null = null;
  private ambientMasterGain: GainNode | null = null;
  private sfxMasterGain: GainNode | null = null;
  private voiceMasterGain: GainNode | null = null;

  private voiceGeneration: number = 0;
  private activeVoiceSources: Set<AudioBufferSourceNode> = new Set();
  private activeVoiceStoppers: Set<() => void> = new Set();

  private currentZone: ZoneId = 'neighborhood';
  private zoneTracks: Map<ZoneId, ZoneTrack> = new Map();
  private isInitialized: boolean = false;
  private guitarInterval: number | null = null;

  public initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    if (this.ctx && !this.isInitialized) {
      this.isInitialized = true;
      this.setupMasterBus();
      this.setupAllZoneSoundscapes();
    }
  }

  /**
   * Synchronously initializes and resumes AudioContext inside a user gesture (click/keydown).
   */
  public unlockSync() {
    this.initCtx();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private setupMasterBus() {
    if (!this.ctx) return;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1.0, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    this.ambientMasterGain = this.ctx.createGain();
    this.ambientMasterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);
    this.ambientMasterGain.connect(this.masterGain);

    this.sfxMasterGain = this.ctx.createGain();
    this.sfxMasterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
    this.sfxMasterGain.connect(this.masterGain);

    this.voiceMasterGain = this.ctx.createGain();
    this.voiceMasterGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
    this.voiceMasterGain.connect(this.masterGain);
  }

  public setAmbientDucking(ducked: boolean) {
    if (!this.ambientMasterGain || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.ambientMasterGain.gain.cancelScheduledValues(t);
    this.ambientMasterGain.gain.setValueAtTime(this.ambientMasterGain.gain.value, t);
    this.ambientMasterGain.gain.linearRampToValueAtTime(ducked ? 0.22 : 0.75, t + 0.25);
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, t);
      this.masterGain.gain.linearRampToValueAtTime(muted ? 0 : 1.0, t + 0.15);
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public getCurrentZone(): ZoneId {
    return this.currentZone;
  }

  /**
   * Helper to generate a loopable noise buffer for wind/sizzle/chatter
   */
  private createNoiseBuffer(duration: number = 3.0): AudioBuffer | null {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Brown/Pink filtered noise
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5;
    }
    return buffer;
  }

  /**
   * Sets up individual soundscapes for all 7 zones with dedicated GainNodes for cross-fading
   */
  private setupAllZoneSoundscapes() {
    if (!this.ctx || !this.ambientMasterGain) return;

    const noiseBuffer = this.createNoiseBuffer(4.0);

    // 1. Makaturing: Suburban Breeze & Gentle Wind Chime
    this.setupMakaturingTrack(noiseBuffer);

    // 2. SM Megamall: Modern Mall Murmur & Chime
    this.setupMegamallTrack(noiseBuffer);

    // 3. Gongfu Hotpot: Sizzling Broth & Oriental Pentatonic Bed
    this.setupGongfuTrack(noiseBuffer);

    // 4. Tatalon: Fluttering Bunting & Warm Garden Chimes
    this.setupTatalonTrack(noiseBuffer);

    // 5. World Vision: Inspiring Modern Contemporary Synth Pad
    this.setupWorldVisionTrack();

    // 6. Gelo's QC House: Acoustic Guitar Arpeggios & Cozy Home Warmth
    this.setupQCHouseTrack();

    // 7. Connecting Parkway / Neighborhood: Soft Meadow Breeze
    this.setupNeighborhoodTrack(noiseBuffer);

    // Start with neighborhood active
    this.crossFadeToZone('neighborhood', 0.5);
  }

  // --- 1. Makaturing Soundscape ---
  private setupMakaturingTrack(noiseBuffer: AudioBuffer | null) {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    // Suburban breeze noise
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(380, t);
      filter.Q.setValueAtTime(1.4, t);

      // LFO for breeze swelling
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(0.18, t);
      lfoGain.gain.setValueAtTime(120, t);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.18, t);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(zoneGain);

      noise.start(t);
      lfo.start(t);
    }

    // Apartment morning warmth drone: G3 (196.0) and D4 (293.66)
    [196.0, 293.66, 392.0].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const oscGain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      oscGain.gain.setValueAtTime(0.035 / (idx + 1), t);

      osc.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    this.zoneTracks.set('makaturing', { gainNode: zoneGain, targetVolume: 0.22 });
  }

  // --- 2. SM Megamall Soundscape ---
  private setupMegamallTrack(noiseBuffer: AudioBuffer | null) {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    // Reverberant mall crowd murmur
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(450, t);

      const murmurGain = this.ctx.createGain();
      murmurGain.gain.setValueAtTime(0.25, t);

      noise.connect(filter);
      filter.connect(murmurGain);
      murmurGain.connect(zoneGain);
      noise.start(t);
    }

    // Modern glass atrium air & shimmer: F4 (349.23), C5 (523.25)
    [174.61, 261.63, 349.23].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const oscGain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      oscGain.gain.setValueAtTime(0.02, t);

      osc.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    this.zoneTracks.set('megamall', { gainNode: zoneGain, targetVolume: 0.24 });
  }

  // --- 3. Gongfu Hotpot Soundscape ---
  private setupGongfuTrack(noiseBuffer: AudioBuffer | null) {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    // Continuous simmering broth
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(2.5, t);

      // Rapid bubble modulation
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(8.5, t);
      lfoGain.gain.setValueAtTime(280, t);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const brothGain = this.ctx.createGain();
      brothGain.gain.setValueAtTime(0.16, t);

      noise.connect(filter);
      filter.connect(brothGain);
      brothGain.connect(zoneGain);

      noise.start(t);
      lfo.start(t);
    }

    // Traditional oriental fifths: D3 (146.83), A3 (220.0), D4 (293.66)
    [146.83, 220.0, 293.66].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const oscGain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      oscGain.gain.setValueAtTime(0.035, t);

      osc.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    this.zoneTracks.set('gongfu', { gainNode: zoneGain, targetVolume: 0.26 });
  }

  // --- 4. Tatalon Soundscape ---
  private setupTatalonTrack(noiseBuffer: AudioBuffer | null) {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    // Fairy light shimmer / warm amber drone
    [220.0, 277.18, 329.63, 440.0].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const oscGain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      oscGain.gain.setValueAtTime(0.02, t);

      osc.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    // Gentle arbor wind
    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      noise.connect(filter);
      filter.connect(g);
      g.connect(zoneGain);
      noise.start(t);
    }

    this.zoneTracks.set('tatalon', { gainNode: zoneGain, targetVolume: 0.22 });
  }

  // --- 5. World Vision Soundscape ---
  private setupWorldVisionTrack() {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    // Inspiring contemporary pad: F3 (174.61), C4 (261.63), E4 (329.63), G4 (392.0)
    [174.61, 261.63, 329.63, 392.0].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, t);

      const oscGain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      oscGain.gain.setValueAtTime(0.015, t);

      osc.connect(filter);
      filter.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    this.zoneTracks.set('worldvision', { gainNode: zoneGain, targetVolume: 0.24 });
  }

  // --- 6. QC Residence Soundscape (Gentle Acoustic Guitar) ---
  private setupQCHouseTrack() {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    // Warm room presence base drone
    [110.0, 220.0, 329.63].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const oscGain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      oscGain.gain.setValueAtTime(0.03, t);

      osc.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    this.zoneTracks.set('home_qc', { gainNode: zoneGain, targetVolume: 0.28 });
  }

  private guitarChords = [
    [220.0, 277.18, 329.63, 440.0], // A major (A3, C#4, E4, A4)
    [185.0, 220.0, 277.18, 369.99], // F# minor (F#3, A3, C#4, F#4)
    [146.83, 220.0, 293.66, 369.99], // D major (D3, A3, D4, F#4)
    [164.81, 246.94, 329.63, 392.0], // E major (E3, B3, E4, G#4)
  ];
  private guitarChordIdx = 0;
  private guitarNoteIdx = 0;

  private playGuitarPluck() {
    if (!this.ctx || this.isMuted) return;
    const currentTrack = this.zoneTracks.get('home_qc');
    if (!currentTrack || currentTrack.gainNode.gain.value < 0.01) return;

    const chord = this.guitarChords[this.guitarChordIdx];
    const freq = chord[this.guitarNoteIdx % chord.length];
    this.guitarNoteIdx++;
    if (this.guitarNoteIdx >= chord.length * 2) {
      this.guitarNoteIdx = 0;
      this.guitarChordIdx = (this.guitarChordIdx + 1) % this.guitarChords.length;
    }

    const now = this.ctx.currentTime;
    const pluckOsc = this.ctx.createOscillator();
    const pluckFilter = this.ctx.createBiquadFilter();
    const pluckGain = this.ctx.createGain();

    pluckOsc.type = 'triangle';
    pluckOsc.frequency.setValueAtTime(freq, now);

    pluckFilter.type = 'lowpass';
    pluckFilter.frequency.setValueAtTime(1800, now);
    pluckFilter.frequency.exponentialRampToValueAtTime(350, now + 0.6);

    pluckGain.gain.setValueAtTime(0.0001, now);
    pluckGain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    pluckGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    pluckOsc.connect(pluckFilter);
    pluckFilter.connect(pluckGain);
    pluckGain.connect(currentTrack.gainNode);

    pluckOsc.start(now);
    pluckOsc.stop(now + 0.75);
  }

  // --- 7. Connecting Parkway / Neighborhood Soundscape ---
  private setupNeighborhoodTrack(noiseBuffer: AudioBuffer | null) {
    if (!this.ctx || !this.ambientMasterGain) return;
    const t = this.ctx.currentTime;
    const zoneGain = this.ctx.createGain();
    zoneGain.gain.setValueAtTime(0.0001, t);
    zoneGain.connect(this.ambientMasterGain);

    if (noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(400, t);
      filter.Q.setValueAtTime(1.0, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);

      noise.connect(filter);
      filter.connect(g);
      g.connect(zoneGain);
      noise.start(t);
    }

    // Soft open landscape fifth
    [196.0, 293.66].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const oscGain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      oscGain.gain.setValueAtTime(0.02, t);

      osc.connect(oscGain);
      oscGain.connect(zoneGain);
      osc.start(t);
    });

    this.zoneTracks.set('neighborhood', { gainNode: zoneGain, targetVolume: 0.18 });
  }

  /**
   * Smoothly cross-fades between ambient soundscapes over duration seconds.
   * Eliminates sudden audio jumps and clicks with linearRampToValueAtTime.
   */
  public crossFadeToZone(newZone: ZoneId, duration: number = 2.0) {
    if (this.currentZone === newZone && this.isInitialized) return;
    this.currentZone = newZone;

    this.initCtx();
    if (!this.ctx) return;

    // Manage acoustic guitar fingerpicking loop for QC Residence
    if (newZone === 'home_qc') {
      if (this.guitarInterval === null && typeof window !== 'undefined') {
        this.guitarInterval = window.setInterval(() => this.playGuitarPluck(), 550);
      }
    } else {
      if (this.guitarInterval !== null) {
        clearInterval(this.guitarInterval);
        this.guitarInterval = null;
      }
    }

    const t = this.ctx.currentTime;

    this.zoneTracks.forEach((track, zoneId) => {
      const isTarget = zoneId === newZone;
      const targetVol = isTarget ? track.targetVolume : 0.0001;

      track.gainNode.gain.cancelScheduledValues(t);
      track.gainNode.gain.setValueAtTime(track.gainNode.gain.value, t);
      track.gainNode.gain.linearRampToValueAtTime(targetVol, t + duration);
    });
  }

  // --- SFX Section ---

  public playFootstep(surface: SurfaceType = 'grass', sprint: boolean = false) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.sfxMasterGain) return;

    const t = this.ctx.currentTime;
    const dur = sprint ? 0.075 : 0.095;

    if (surface === 'concrete') {
      // Crisp, hard contact with transient click and pavement slap
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      const baseFreq = sprint ? 360 : 310;
      osc.frequency.setValueAtTime(baseFreq + Math.random() * 30, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.Q.setValueAtTime(2.0, t);

      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxMasterGain);

      osc.start(t);
      osc.stop(t + dur);

      // Add snappy high sole contact click
      const clickOsc = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      clickOsc.type = 'sine';
      clickOsc.frequency.setValueAtTime(2400 + Math.random() * 400, t);
      clickGain.gain.setValueAtTime(0.06, t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      clickOsc.connect(clickGain);
      clickGain.connect(this.sfxMasterGain);
      clickOsc.start(t);
      clickOsc.stop(t + 0.025);
    } else if (surface === 'wood') {
      // Hollow, resonant wooden floorboard / deck clack
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      const baseFreq = sprint ? 210 : 180;
      osc.frequency.setValueAtTime(baseFreq + Math.random() * 20, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + dur * 1.1);

      // Resonant box body filter
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, t);
      filter.Q.setValueAtTime(3.5, t);

      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur * 1.1);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxMasterGain);

      osc.start(t);
      osc.stop(t + dur * 1.1);

      // Wooden overtone slap
      const overtoneOsc = this.ctx.createOscillator();
      const overtoneGain = this.ctx.createGain();
      overtoneOsc.type = 'sine';
      overtoneOsc.frequency.setValueAtTime(460 + Math.random() * 40, t);
      overtoneGain.gain.setValueAtTime(0.05, t);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      overtoneOsc.connect(overtoneGain);
      overtoneGain.connect(this.sfxMasterGain);
      overtoneOsc.start(t);
      overtoneOsc.stop(t + 0.04);
    } else {
      // Grass: soft organic muffled rustle and gentle earth impact
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sine';
      const baseFreq = sprint ? 82 : 68;
      osc.frequency.setValueAtTime(baseFreq + Math.random() * 12, t);
      osc.frequency.exponentialRampToValueAtTime(32, t + dur);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, t);

      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxMasterGain);

      osc.start(t);
      osc.stop(t + dur);

      // Soft grass blade brush noise
      const brushFilter = this.ctx.createBiquadFilter();
      brushFilter.type = 'bandpass';
      brushFilter.frequency.setValueAtTime(750, t);
      brushFilter.Q.setValueAtTime(1.2, t);

      const brushGain = this.ctx.createGain();
      brushGain.gain.setValueAtTime(0.04, t);
      brushGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      const noiseBuf = this.createNoiseBuffer(0.2);
      if (noiseBuf) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuf;
        noise.connect(brushFilter);
        brushFilter.connect(brushGain);
        brushGain.connect(this.sfxMasterGain);
        noise.start(t);
        noise.stop(t + 0.05);
      }
    }
  }

  public playDialogueBlip(char: string = 'a') {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.sfxMasterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const code = char.toLowerCase().charCodeAt(0);
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const freq = notes[code % notes.length];

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

    osc.connect(gain);
    gain.connect(this.sfxMasterGain);

    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playCatPurr() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.sfxMasterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const mainGain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(45, t);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, t);
    lfoGain.gain.setValueAtTime(0.06, t);

    lfo.connect(lfoGain);
    lfoGain.connect(mainGain.gain);

    mainGain.gain.setValueAtTime(0.06, t);
    mainGain.gain.linearRampToValueAtTime(0.1, t + 0.8);
    mainGain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, t);

    osc.connect(filter);
    filter.connect(mainGain);
    mainGain.connect(this.sfxMasterGain);

    lfo.start(t);
    osc.start(t);
    lfo.stop(t + 1.6);
    osc.stop(t + 1.6);
  }

  public playCatChirp() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.sfxMasterGain) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(650, t);
    osc.frequency.exponentialRampToValueAtTime(1200, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(950, t + 0.22);

    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(this.sfxMasterGain);

    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playHotpotDip() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.sfxMasterGain) return;

    const t = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(450, t + 0.35);
    filter.Q.setValueAtTime(3, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxMasterGain);

    noise.start(t);
    noise.stop(t + 0.45);

    this.playChimeNote(523.25, 0.35);
  }

  public playChimeNote(freq: number, duration: number = 0.5) {
    if (this.isMuted || !this.ctx || !this.sfxMasterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.sfxMasterGain);

    osc.start(t);
    osc.stop(t + duration);
  }

  public playBlessingChime() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playChimeNote(freq, 0.85);
      }, idx * 110);
    });
  }

  public playCelebrationFanfare() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      setTimeout(() => {
        this.playChimeNote(freq, 1.2);
      }, i * 90);
    });
  }

  public stopVoiceAudio() {
    this.voiceGeneration += 1;

    const stoppers = Array.from(this.activeVoiceStoppers);
    this.activeVoiceStoppers.clear();
    for (const stopFn of stoppers) {
      stopFn();
    }

    const sources = Array.from(this.activeVoiceSources);
    this.activeVoiceSources.clear();
    for (const src of sources) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        // already stopped
      }
      try {
        src.disconnect();
      } catch {
        // already disconnected
      }
    }

    this.setAmbientDucking(false);
  }

  /**
   * Decodes a base64 WAV string into a Web Audio AudioBuffer.
   */
  public async decodeVoiceWavBase64(base64Audio: string): Promise<AudioBuffer> {
    this.initCtx();

    if (!this.ctx) {
      throw new Error('AudioContext unavailable');
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const binary = atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return this.ctx.decodeAudioData(bytes.buffer.slice(0));
  }

  /**
   * Plays a decoded AudioBuffer through the voice bus starting at startOffsetSec,
   * reporting live RMS levels and elapsed playback time.
   * Resolves true if playback reached the natural end, false if stopped early.
   */
  public async playVoiceBuffer(
    audioBuffer: AudioBuffer,
    options?: {
      startOffsetSec?: number;
      onLevel?: (level: number) => void;
      onProgress?: (elapsedSec: number, durationSec: number) => void;
    }
  ): Promise<boolean> {
    this.stopVoiceAudio();
    const myGeneration = this.voiceGeneration;
    this.initCtx();

    if (!this.ctx || !this.voiceMasterGain) {
      throw new Error('AudioContext unavailable');
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    // If stopVoiceAudio() or another playVoiceBuffer() fired while resuming AudioContext, abort cleanly
    if (myGeneration !== this.voiceGeneration || !this.ctx || !this.voiceMasterGain) {
      return false;
    }

    const duration = audioBuffer.duration;
    const offset = Math.max(0, Math.min(duration - 0.05, options?.startOffsetSec ?? 0));

    return new Promise<boolean>((resolve) => {
      if (myGeneration !== this.voiceGeneration || !this.ctx || !this.voiceMasterGain) {
        resolve(false);
        return;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = audioBuffer;

      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 256;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      source.connect(analyser);
      analyser.connect(this.voiceMasterGain);

      this.activeVoiceSources.add(source);
      this.setAmbientDucking(true);

      const startedCtxTime = this.ctx.currentTime;
      let settled = false;
      let pollTimer = 0;

      const finish = (completedNaturally: boolean) => {
        if (settled) return;
        settled = true;
        if (pollTimer) window.clearInterval(pollTimer);
        this.activeVoiceSources.delete(source);
        this.activeVoiceStoppers.delete(manualStop);
        try {
          source.onended = null;
          if (!completedNaturally) {
            source.stop();
          }
        } catch {
          // already stopped
        }
        try {
          source.disconnect();
          analyser.disconnect();
        } catch {
          // already disconnected
        }
        if (this.activeVoiceSources.size === 0) {
          this.setAmbientDucking(false);
        }
        options?.onLevel?.(0);
        resolve(completedNaturally);
      };

      const manualStop = () => {
        finish(false);
      };

      this.activeVoiceStoppers.add(manualStop);

      if (options?.onLevel || options?.onProgress) {
        pollTimer = window.setInterval(() => {
          if (settled || !this.ctx || myGeneration !== this.voiceGeneration) return;

          if (options.onLevel) {
            analyser.getByteTimeDomainData(dataArray);
            let sumSq = 0;
            for (let i = 0; i < dataArray.length; i++) {
              const norm = (dataArray[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / dataArray.length);
            options.onLevel(Math.min(1, rms * 3.8));
          }

          if (options.onProgress) {
            const elapsed = Math.min(
              duration,
              offset + Math.max(0, this.ctx.currentTime - startedCtxTime)
            );
            options.onProgress(elapsed, duration);
          }
        }, 50);
      }

      source.onended = () => {
        finish(myGeneration === this.voiceGeneration);
      };

      source.start(0, offset);
    });
  }

  /**
   * Decodes and plays a base64 WAV clip through Web Audio API with real-time RMS level callbacks.
   * Resolves when playback completes naturally or is stopped.
   */
  public async playVoiceWavBase64(
    base64Audio: string,
    onLevel?: (level: number) => void
  ): Promise<void> {
    const audioBuffer = await this.decodeVoiceWavBase64(base64Audio);
    await this.playVoiceBuffer(audioBuffer, { onLevel });
  }

  public playCameraShutter() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;
    const t = this.ctx.currentTime;

    //Crisp two-click mechanical shutter sound
    [0, 0.055].forEach((offset, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1400 : 1050, t + offset);
      osc.frequency.exponentialRampToValueAtTime(180, t + offset + 0.035);

      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.linearRampToValueAtTime(0.18, t + offset + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.04);

      osc.connect(gain);
      gain.connect(this.sfxMasterGain ?? this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.045);
    });
  }

  public playRiddleSuccess() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      setTimeout(() => {
        this.playChimeNote(freq, 0.45);
      }, idx * 80);
    });
  }

  public playRiddleWrong() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx || !this.sfxMasterGain) return;

    const t = this.ctx.currentTime;
    [260, 210].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxMasterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.11);
      gain.gain.setValueAtTime(0.08, t + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.11 + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxMasterGain);
      osc.start(t + idx * 0.11);
      osc.stop(t + idx * 0.11 + 0.18);
    });
  }

  public destroy() {
    this.stopVoiceAudio();
    if (this.guitarInterval !== null) {
      clearInterval(this.guitarInterval);
      this.guitarInterval = null;
    }
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioManager = new SoundEngine();
