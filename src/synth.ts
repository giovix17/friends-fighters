/** Music and effects generated in the browser: no files, no services. */
import { COMBAT_AUDIO_ENABLED } from './audioConfig';

export type Sfx = 'punch' | 'heavy' | 'block' | 'whiff' | 'jump' | 'break' | 'ko' | 'bell' | 'warn' | 'taunt' | 'ready' | 'select' | 'drill';

export interface Track { bpm: number; root: number; scale: readonly number[]; lead: readonly (number | null)[]; bass: readonly number[] }

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

export const TRACKS: Readonly<Record<string, Track>> = {
  menu: { bpm: 104, root: 45, scale: MINOR, bass: [0, 0, 5, 4], lead: [0, null, 2, null, 4, null, 2, null, 3, null, null, null, 1, null, null, null] },
  'la-cucina': { bpm: 128, root: 43, scale: MINOR, bass: [0, 0, 3, 4], lead: [4, null, 4, 3, null, 2, null, 0, 4, null, 6, null, 3, null, 2, null] },
  'piazza-delle-ancore': { bpm: 112, root: 48, scale: MAJOR, bass: [0, 5, 3, 4], lead: [2, null, 4, null, 7, null, 4, 2, null, 5, null, 4, 2, null, 1, null] },
  dop: { bpm: 122, root: 45, scale: MAJOR, bass: [0, 3, 4, 0], lead: [0, 2, 4, null, 2, null, 4, 7, null, 6, 4, null, 5, null, 4, null] },
  // A tarantella-like gallop for the street.
  prenditempo: { bpm: 138, root: 45, scale: MINOR, bass: [0, 0, 4, 4], lead: [4, 3, 4, null, 5, 4, 3, null, 2, 3, 2, null, 1, 0, null, null] },
};

export const noteToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export function degreeToMidi(track: Track, degree: number): number {
  const length = track.scale.length;
  return track.root + 12 * Math.floor(degree / length) + track.scale[((degree % length) + length) % length];
}

const MUSIC_KEY = 'friends-fighters:music';

export function createSynth(isMuted: () => boolean, combatAudio: boolean = COMBAT_AUDIO_ENABLED) {
  let context: AudioContext | null = null;
  let master: GainNode;
  let music: GainNode;
  let noise: AudioBuffer;
  let track: Track | null = null;
  let step = 0;
  let next = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let intense = false;
  let musicOn = (() => { try { return localStorage.getItem(MUSIC_KEY) !== 'off'; } catch { return true; } })();

  function ready(): AudioContext | null {
    if (context) return context;
    try {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.9;
      master.connect(context.destination);
      music = context.createGain();
      music.gain.value = 0.16;
      music.connect(master);
      noise = context.createBuffer(1, context.sampleRate * 0.6, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    } catch { context = null; }
    return context;
  }

  function tone(type: OscillatorType, from: number, to: number, at: number, length: number, volume: number, out: AudioNode = master) {
    const c = context!;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  function hiss(filter: BiquadFilterType, frequency: number, at: number, length: number, volume: number, out: AudioNode = master) {
    const c = context!;
    const source = c.createBufferSource();
    const shape = c.createBiquadFilter();
    const gain = c.createGain();
    source.buffer = noise;
    shape.type = filter;
    shape.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(shape).connect(gain).connect(out);
    source.start(at);
    source.stop(at + length + 0.02);
  }

  function schedule() {
    const c = context;
    if (!c || !track || c.state !== 'running') return;
    const sixteenth = 60 / track.bpm / 4;
    if (next < c.currentTime) next = c.currentTime + 0.05;
    while (next < c.currentTime + 0.25) {
      if (!isMuted() && musicOn) {
        const beat = step % 16;
        const bar = Math.floor(step / 16) % track.bass.length;
        if (beat % 4 === 0) tone('sine', 140, 45, next, 0.16, 0.9, music);                    // kick
        if (beat % 8 === 4) hiss('bandpass', 1800, next, 0.12, 0.55, music);                  // snare
        if (beat % 2 === 0 || intense) hiss('highpass', 7000, next, 0.03, 0.22, music);       // hat
        if (beat % 2 === 0) {
          const midi = degreeToMidi(track, track.bass[bar]) - 12 + (beat % 8 === 6 ? 12 : 0);
          tone('sawtooth', noteToHz(midi), noteToHz(midi), next, sixteenth * 1.7, 0.28, music);
        }
        const degree = track.lead[beat];
        if (degree !== null) {
          const midi = degreeToMidi(track, degree + track.bass[bar]) + 12;
          tone('square', noteToHz(midi), noteToHz(midi), next, sixteenth * 1.5, 0.16, music);
        }
      }
      next += intense ? sixteenth * 0.9 : sixteenth;
      step++;
    }
  }

  return {
    /** Browsers only allow sound after a gesture. */
    unlock() { const c = ready(); if (c && c.state === 'suspended') void c.resume(); },
    suspend() { void context?.suspend(); },
    music(id: string) {
      const wanted = TRACKS[id] ?? TRACKS.menu;
      if (wanted !== track) { track = wanted; step = 0; }
      timer ??= setInterval(schedule, 60);
    },
    setIntense(value: boolean) { intense = value; },
    isMusicOn: () => musicOn,
    setMusicOn(value: boolean) {
      musicOn = value;
      try { localStorage.setItem(MUSIC_KEY, value ? 'on' : 'off'); } catch { /* storage may be disabled */ }
    },
    sfx(name: Sfx) {
      const c = context;
      if (!c || c.state !== 'running' || isMuted()) return;
      if (!combatAudio && name !== 'select') return; // 'select' is the menu click
      const t = c.currentTime;
      if (name === 'punch') { hiss('lowpass', 1400, t, 0.09, 0.45); tone('triangle', 190, 60, t, 0.11, 0.35); }
      else if (name === 'heavy') { hiss('lowpass', 800, t, 0.22, 0.6); tone('sine', 130, 32, t, 0.3, 0.6); tone('sawtooth', 90, 40, t, 0.18, 0.2); }
      else if (name === 'drill') { tone('sawtooth', 210, 390, t, 0.3, 0.16); tone('square', 96, 150, t, 0.3, 0.1); hiss('bandpass', 2600, t, 0.28, 0.14); }
      else if (name === 'block') { hiss('bandpass', 3200, t, 0.05, 0.4); tone('square', 520, 430, t, 0.07, 0.12); }
      else if (name === 'whiff') hiss('bandpass', 900, t, 0.13, 0.16);
      else if (name === 'jump') tone('triangle', 220, 480, t, 0.14, 0.14);
      else if (name === 'break') { hiss('highpass', 2500, t, 0.35, 0.5); tone('sawtooth', 700, 90, t, 0.4, 0.22); }
      else if (name === 'ko') { hiss('lowpass', 500, t, 0.6, 0.6); tone('sine', 110, 26, t, 0.9, 0.7); }
      else if (name === 'bell') [0, 0.16].forEach((d) => { tone('sine', 1244, 1240, t + d, 0.5, 0.22); tone('sine', 1866, 1860, t + d, 0.3, 0.1); });
      else if (name === 'warn') [0, 0.18, 0.36].forEach((d) => tone('square', 880, 880, t + d, 0.09, 0.14));
      else if (name === 'taunt') [330, 392, 330, 494].forEach((f, i) => tone('square', f, f, t + i * 0.09, 0.08, 0.12));
      else if (name === 'ready') [523, 659, 784].forEach((f, i) => tone('triangle', f, f, t + i * 0.06, 0.12, 0.2));
      else tone('square', 660, 880, t, 0.05, 0.08);
    },
    dispose() {
      if (timer) clearInterval(timer);
      timer = null;
      void context?.close();
      context = null;
    },
  };
}
