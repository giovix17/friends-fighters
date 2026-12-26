import { describe, expect, it } from 'vitest';
import { AVAILABLE_VOICE_EVENTS, VOICE_ASSET_MAP } from './audio';

describe('Giovanni core voice pack', () => {
  it('exposes exactly the five mapped events', () => {
    expect([...AVAILABLE_VOICE_EVENTS]).toEqual(['intro', 'hit', 'guard', 'super', 'ko']);
  });

  it.each([
    ['intro', 'p1_07_punchline_finale.mp3'],
    ['hit', 'p2_05_sbottata_1.mp3'],
    ['guard', 'p2_06_sbottata_2.mp3'],
    ['super', 'p2_07_chiusura_netta.mp3'],
    ['ko', 'p1_06_chiusura_forte.mp3']
  ] as const)('%s uses the selected source clip', (event, sourceClip) => {
    expect(VOICE_ASSET_MAP[event]).toEqual({ path: `${event}.mp3`, sourceClip });
  });
});
