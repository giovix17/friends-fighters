import { COMBAT_AUDIO_ENABLED } from './audioConfig';

export type VoiceEvent = 'intro' | 'hit' | 'guard' | 'super' | 'ko';

const STORAGE_KEY = 'friends-fighters:muted';
/** Single source of truth for event → reviewed source clip → public runtime asset. */
export const VOICE_ASSET_MAP: Readonly<Record<VoiceEvent, { path: string; sourceClip: string }>> = {
  intro: { path: 'intro.mp3', sourceClip: 'p1_07_punchline_finale.mp3' },
  hit: { path: 'hit.mp3', sourceClip: 'p2_05_sbottata_1.mp3' },
  guard: { path: 'guard.mp3', sourceClip: 'p2_06_sbottata_2.mp3' },
  super: { path: 'super.mp3', sourceClip: 'p2_07_chiusura_netta.mp3' },
  ko: { path: 'ko.mp3', sourceClip: 'p1_06_chiusura_forte.mp3' }
};
export const AVAILABLE_VOICE_EVENTS: readonly VoiceEvent[] = Object.keys(VOICE_ASSET_MAP) as VoiceEvent[];

export interface GameAudio {
  isMuted(): boolean;
  setMuted(value: boolean): void;
  toggleMuted(): boolean;
  isNsfwAllowed(): boolean;
  setNsfwAllowed(value: boolean): void;
  unlock(): Promise<void>;
  play(event: VoiceEvent, fighterId: string): void;
  dispose(): void;
}

export function createGameAudio(basePath = '/assets/audio/giovanni', combatAudio: boolean = COMBAT_AUDIO_ENABLED): GameAudio {
  let muted = readMuted();
  let unlocked = false;
  let nsfwAllowed = false;
  let manifestReady = false;
  const nsfwEvents = new Set<VoiceEvent>();
  const manifestReadyPromise = fetch(`${basePath}/manifest.json`)
    .then(async (response) => {
      if (!response.ok) throw new Error(`Audio manifest HTTP ${response.status}`);
      const manifest = await response.json() as { files?: Array<{ id?: string; nsfw?: boolean }> };
      for (const file of manifest.files ?? []) {
        if (file.nsfw === true && file.id && AVAILABLE_VOICE_EVENTS.includes(file.id as VoiceEvent)) {
          nsfwEvents.add(file.id as VoiceEvent);
        }
      }
    })
    .catch(() => { nsfwEvents.add('intro'); })
    .finally(() => { manifestReady = true; });
  let context: AudioContext | null = null;
  const active = new Set<HTMLAudioElement>();

  function readMuted(): boolean {
    try { return localStorage.getItem(STORAGE_KEY) === 'true'; }
    catch { return false; }
  }

  function setMuted(value: boolean): void {
    muted = value;
    try { localStorage.setItem(STORAGE_KEY, String(value)); } catch { /* Storage may be disabled. */ }
    if (muted) {
      for (const audio of active) { audio.pause(); audio.currentTime = 0; }
      active.clear();
    }
  }

  async function unlock(): Promise<void> {
    unlocked = true;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') await context.resume();
    } catch { /* The HTMLAudio path can still work without Web Audio. */ }
  }

  function playFallback(event: VoiceEvent, fighterId: string): void {
    if (muted || !unlocked) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume();
      const now = context.currentTime;
      const base = event === 'hit' ? 150 : event === 'guard' ? 235 : event === 'super' ? 390 : event === 'ko' ? 105 : 310;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = event === 'super' ? 'sawtooth' : 'triangle';
      const pitch = fighterId === 'albi-sani' ? 1.045 : 1;
      oscillator.frequency.setValueAtTime(base * pitch, now);
      if (event === 'super') oscillator.frequency.exponentialRampToValueAtTime(760 * pitch, now + 0.22);
      if (event === 'ko') oscillator.frequency.exponentialRampToValueAtTime(58, now + 0.34);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (event === 'intro' || event === 'super' ? 0.42 : 0.16));
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + (event === 'intro' || event === 'super' ? 0.44 : 0.18));
    } catch { /* Audio is optional; missing assets must never break combat. */ }
  }

  function play(event: VoiceEvent, fighterId: string): void {
    if (!combatAudio) return; // every voice line belongs to a fight
    if (!manifestReady) { void manifestReadyPromise.then(() => play(event, fighterId)); return; }
    if (muted || !unlocked || (nsfwEvents.has(event) && !nsfwAllowed)) return;
    if (!AVAILABLE_VOICE_EVENTS.includes(event)) {
      playFallback(event, fighterId);
      return;
    }
    const audio = new Audio(`${basePath}/${VOICE_ASSET_MAP[event].path}`);
    audio.preload = 'none';
    // Albi-Sani shares Giovanni's recordings with a subtle playback-rate variation.
    audio.playbackRate = fighterId === 'albi-sani' ? 1.045 : 1;
    active.add(audio);
    let fallbackPlayed = false;
    const cleanup = () => active.delete(audio);
    const fallback = () => {
      cleanup();
      if (!fallbackPlayed) {
        fallbackPlayed = true;
        playFallback(event, fighterId);
      }
    };
    audio.addEventListener('ended', cleanup, { once: true });
    audio.addEventListener('error', fallback, { once: true });
    void audio.play().catch(fallback);
  }

  return {
    isMuted: () => muted,
    setMuted,
    toggleMuted: () => { setMuted(!muted); return muted; },
    isNsfwAllowed: () => nsfwAllowed,
    setNsfwAllowed: (value: boolean) => { nsfwAllowed = value; },
    unlock,
    play,
    dispose: () => {
      for (const audio of active) { audio.pause(); audio.src = ''; }
      active.clear();
      if (context && context.state !== 'closed') void context.close();
    }
  };
}
