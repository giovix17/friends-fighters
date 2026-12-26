export type VoiceEvent = 'intro' | 'hit' | 'ko';

const STORAGE_KEY = 'friends-fighters:muted';

export interface GameAudio {
  isMuted(): boolean;
  setMuted(value: boolean): void;
  toggleMuted(): boolean;
  unlock(): Promise<void>;
  play(event: VoiceEvent, fighterId: string): void;
  dispose(): void;
}

export function createGameAudio(basePath = '/assets/audio/giovanni'): GameAudio {
  let muted = readMuted();
  let unlocked = false;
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
    } catch { /* HTMLAudio fallback remains available. */ }
  }

  function play(event: VoiceEvent, fighterId: string): void {
    if (muted || !unlocked) return;
    const audio = new Audio(`${basePath}/${event}.mp3`);
    audio.preload = 'none';
    // Albi-Sani shares Giovanni's recordings; a subtle playback-rate change gives
    // him a cooler, slightly brighter character without creating duplicate assets.
    audio.playbackRate = fighterId === 'albi-sani' ? 1.045 : 1;
    active.add(audio);
    const cleanup = () => active.delete(audio);
    audio.addEventListener('ended', cleanup, { once: true });
    audio.addEventListener('error', cleanup, { once: true });
    void audio.play().catch(cleanup);
  }

  return {
    isMuted: () => muted,
    setMuted,
    toggleMuted: () => { setMuted(!muted); return muted; },
    unlock,
    play,
    dispose: () => {
      for (const audio of active) { audio.pause(); audio.src = ''; }
      active.clear();
      if (context && context.state !== 'closed') void context.close();
    }
  };
}
