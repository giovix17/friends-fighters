import { readFileSync } from 'node:fs';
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

describe('voice manifest and runtime asset map contract', () => {
  it('keeps every manifest event, path and source clip aligned with VOICE_ASSET_MAP', () => {
    const manifest = JSON.parse(readFileSync(new URL('../public/assets/audio/giovanni/manifest.json', import.meta.url), 'utf8')) as {
      files: Array<{ id: string; path: string; sourceClip: string }>;
    };
    expect(manifest.files).toHaveLength(AVAILABLE_VOICE_EVENTS.length);
    expect(manifest.files.map(file => file.id).sort()).toEqual([...AVAILABLE_VOICE_EVENTS].sort());
    for (const event of AVAILABLE_VOICE_EVENTS) {
      const file = manifest.files.find(candidate => candidate.id === event);
      expect(file, `manifest entry for ${event}`).toBeDefined();
      expect(file).toMatchObject(VOICE_ASSET_MAP[event]);
    }
  });
});
