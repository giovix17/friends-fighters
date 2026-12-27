import { describe, expect, it } from 'vitest';
import { pauseHint, roundHint, superReady } from './deviceText';

describe('device wording', () => {
  it('never mentions keys to someone who is touching the screen', () => {
    for (const text of [roundHint(true, false), pauseHint(true), superReady(true, 'L')]) expect(text).not.toMatch(/Invio|Esc|· L|Premi/);
  });
  it('keeps the keyboard hints on a computer', () => {
    expect(roundHint(false, false)).toContain('Invio');
    expect(pauseHint(false)).toContain('Esc');
    expect(superReady(false, 'L')).toBe('SUPER PRONTA · L');
    expect(superReady(false, '')).toBe('SUPER PRONTA');
  });
});
