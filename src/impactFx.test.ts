import { describe, expect, it } from 'vitest';
import { impactStyle, SIGNATURE_SECONDS } from './impactFx';

describe('impact effects stay readable', () => {
  it('is one short burst, bigger for heavy blows', () => {
    const light = impactStyle('punch'), heavy = impactStyle('special');
    expect(heavy.size).toBeGreaterThan(light.size);
    for (const style of [light, heavy]) {
      expect(style.streaks).toBeLessThanOrEqual(7);
      expect(style.life).toBeLessThanOrEqual(0.3);
      expect(style.size).toBeLessThanOrEqual(1.3);
    }
  });
  it('clears the signature flourishes before the next blow can hide behind them', () => {
    for (const seconds of Object.values(SIGNATURE_SECONDS)) expect(seconds).toBeLessThanOrEqual(0.45);
  });
});
