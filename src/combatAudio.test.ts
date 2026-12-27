import { afterEach, describe, expect, it, vi } from 'vitest';
import { AVAILABLE_VOICE_EVENTS, createGameAudio } from './audio';
import { COMBAT_AUDIO_ENABLED } from './audioConfig';
import { createSynth, type Sfx } from './synth';

const COMBAT: Sfx[] = ['punch', 'heavy', 'block', 'whiff', 'jump', 'break', 'ko', 'bell', 'warn', 'taunt', 'ready', 'drill'];
const started = { sources: 0, voices: 0 };

function fakeAudio() {
  const node = () => ({ connect: (next: unknown) => next, start: () => { started.sources++; }, stop() {}, type: '', buffer: null,
    frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} } });
  vi.stubGlobal('AudioContext', class {
    state = 'running'; currentTime = 0; sampleRate = 100; destination = {};
    createGain = node; createOscillator = node; createBiquadFilter = node; createBufferSource = node;
    createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
    resume = async () => {}; close = async () => {};
  });
  vi.stubGlobal('Audio', class { preload = ''; playbackRate = 1; addEventListener() {} async play() { started.voices++; } pause() {} });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ files: [] }) }));
  started.sources = 0; started.voices = 0;
}
afterEach(() => vi.unstubAllGlobals());

async function playEverything(enabled?: boolean) {
  fakeAudio();
  const synth = createSynth(() => false, enabled);
  synth.unlock();
  for (const name of COMBAT) synth.sfx(name);
  const voices = createGameAudio('/voices', enabled);
  await voices.unlock();
  await new Promise((done) => setTimeout(done, 0)); // the voice manifest loads first
  for (const fighter of ['giovanni', 'albi-sani', 'big-antonio', 'pasquale', 'christian', 'enzo']) {
    for (const event of AVAILABLE_VOICE_EVENTS) voices.play(event, fighter);
  }
  return synth;
}

describe('combat audio switch', () => {
  it('is off for now', () => expect(COMBAT_AUDIO_ENABLED).toBe(false));
  it('silences every fight effect and every voice', async () => {
    await playEverything();
    expect(started).toEqual({ sources: 0, voices: 0 });
  });
  it('keeps the menu click', async () => {
    const synth = await playEverything();
    synth.sfx('select');
    expect(started.sources).toBeGreaterThan(0);
  });
  it('brings everything back when turned on again', async () => {
    await playEverything(true);
    expect(started.sources).toBeGreaterThanOrEqual(COMBAT.length);
    expect(started.voices).toBe(6 * AVAILABLE_VOICE_EVENTS.length);
  });
});
