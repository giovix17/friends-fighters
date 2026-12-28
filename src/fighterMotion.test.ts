import { describe, expect, it } from 'vitest';
import { attackWeight, cancelAttack, changePose, createMotion, reactHit, startAttack, stepMotion, type MotionContext, type Pose } from './fighterMotion';

const still: MotionContext = { speed: 0, airborne: false, guarding: false, defeated: false, victorious: false };
const timing = { startup: 0.2, active: 0.15, recovery: 0.4 };
const advance = (motion: ReturnType<typeof createMotion>, seconds: number, context = still): Pose => {
  let pose = stepMotion(motion, 0, context);
  for (let left = seconds; left > 1e-9; left -= 0.01) pose = stepMotion(motion, Math.min(0.01, left), context);
  return pose;
};

describe('fighter motion', () => {
  it('breathes while idle without leaving its spot', () => {
    const motion = createMotion();
    const a = advance(motion, 0.3);
    const b = advance(motion, 0.6);
    expect(a.scaleY).not.toBeCloseTo(b.scaleY, 4);
    expect(a.x).toBe(0);
    expect(Math.abs(a.scaleY - 1)).toBeLessThan(0.03);
  });

  it('winds up backwards during startup, lunges when the hit resolves, then returns', () => {
    const motion = createMotion();
    startAttack(motion, timing, 'medium');
    const windup = advance(motion, 0.18);
    expect(windup.x).toBeLessThan(-0.08);
    expect(windup.lean).toBeLessThan(0);
    const strike = advance(motion, 0.09);
    expect(strike.x).toBeGreaterThan(0.3);
    expect(strike.lean).toBeGreaterThan(0.08);
    expect(advance(motion, 0.6).x).toBeCloseTo(0, 2);
    expect(motion.attack).toBeNull();
  });

  it('scales the lunge with the weight of the attack', () => {
    const reach = (weight: 'light' | 'heavy') => {
      const motion = createMotion();
      startAttack(motion, timing, weight);
      return advance(motion, 0.27).x;
    };
    expect(reach('heavy')).toBeGreaterThan(reach('light'));
  });

  it('recoils, flashes and interrupts the attack when hit', () => {
    const motion = createMotion();
    startAttack(motion, timing, 'medium');
    reactHit(motion, 'heavy', false);
    const pose = advance(motion, 0.04);
    expect(motion.attack).toBeNull();
    expect(pose.x).toBeLessThan(-0.15);
    expect(pose.flash).toBeGreaterThan(0.5);
    expect(pose.blocked).toBe(false);
    expect(advance(motion, 0.5).flash).toBe(0);
  });

  it('recoils less on a block and reports it', () => {
    const hit = createMotion();
    const block = createMotion();
    reactHit(hit, 'medium', false);
    reactHit(block, 'medium', true);
    const a = advance(hit, 0.04);
    const b = advance(block, 0.04);
    expect(Math.abs(b.x)).toBeLessThan(Math.abs(a.x));
    expect(b.blocked).toBe(true);
  });

  it('bobs while walking and squashes on landing', () => {
    const walking = createMotion();
    expect(advance(walking, 0.14, { ...still, speed: 2 }).y).toBeGreaterThan(0.02);
    const jumper = createMotion();
    expect(advance(jumper, 0.2, { ...still, airborne: true }).scaleY).toBeGreaterThan(1);
    expect(advance(jumper, 0.02).scaleY).toBeLessThan(0.97);
  });

  it('is thrown back on KO and hops on victory', () => {
    const loser = createMotion();
    expect(advance(loser, 0.2, { ...still, defeated: true }).y).toBeGreaterThan(0.2);
    const settled = advance(loser, 1, { ...still, defeated: true });
    expect(settled.y).toBeCloseTo(0, 2);
    expect(settled.x).toBeLessThan(-0.4);
    const winner = createMotion();
    expect(advance(winner, 0.3, { ...still, victorious: true }).y).toBeGreaterThan(0.08);
  });

  it('ignores invalid time steps', () => {
    const motion = createMotion();
    startAttack(motion, timing, 'light');
    const pose = stepMotion(motion, Number.NaN, still);
    expect(Object.values(pose).every((v) => typeof v === 'boolean' || Number.isFinite(v))).toBe(true);
  });

  it('drops a cancelled windup but keeps a resolved attack', () => {
    const cancelled = createMotion();
    startAttack(cancelled, timing, 'medium');
    advance(cancelled, 0.05);
    cancelAttack(cancelled, 0.016);
    expect(cancelled.attack).toBeNull();
    const resolved = createMotion();
    startAttack(resolved, timing, 'medium');
    advance(resolved, 0.19);
    cancelAttack(resolved, 0.016);
    expect(resolved.attack).not.toBeNull();
  });

  it('does not count the start frame twice, even for a very short startup', () => {
    const motion = createMotion();
    startAttack(motion, { startup: 0.045, active: 0.1, recovery: 0.18 }, 'light', 0.04);
    expect(stepMotion(motion, 0.04, still).x).toBeLessThanOrEqual(0);
    expect(stepMotion(motion, 0.04, still).x).toBeLessThanOrEqual(0);
    expect(stepMotion(motion, 0.04, still).x).toBeGreaterThan(0.1);
  });

  it('holds the pose during hitstop', () => {
    const motion = createMotion();
    reactHit(motion, 'heavy', false);
    const a = stepMotion(motion, 0.02, still);
    expect(stepMotion(motion, 0, still)).toEqual(a);
  });

  it('finishes the winning blow before celebrating', () => {
    const motion = createMotion();
    startAttack(motion, timing, 'heavy');
    advance(motion, 0.19);
    expect(advance(motion, 0.08, { ...still, victorious: true }).x).toBeGreaterThan(0.3);
    expect(advance(motion, 1, { ...still, victorious: true }).x).toBe(0);
  });

  it('classifies weight from damage', () => {
    expect([attackWeight(7), attackWeight(14), attackWeight(25)]).toEqual(['light', 'medium', 'heavy']);
  });

  it('sways and settles while standing, without the two fighters moving in step', () => {
    const a = createMotion(), b = createMotion(1.7);
    const first = advance(a, 0.7), second = advance(b, 0.7);
    expect(Math.abs(first.lean)).toBeGreaterThan(0.003);
    expect(Math.abs(first.lean)).toBeLessThan(0.03);
    expect(first.lean).not.toBeCloseTo(second.lean, 3);
    expect(first.x).toBe(0);
    expect(first.y).toBe(0);
  });

  it('rocks and stretches with each step', () => {
    const motion = createMotion();
    const walking = { ...still, speed: 2 };
    const frames = Array.from({ length: 40 }, () => stepMotion(motion, 0.02, walking));
    const spread = (key: 'lean' | 'scaleY') => Math.max(...frames.map((f) => f[key])) - Math.min(...frames.map((f) => f[key]));
    expect(spread('lean')).toBeGreaterThan(0.03);
    expect(spread('scaleY')).toBeGreaterThan(0.035);
    for (const frame of frames) expect(frame.y).toBeGreaterThanOrEqual(0);
  });

  it('bounces back after landing', () => {
    const motion = createMotion();
    stepMotion(motion, 0.01, { ...still, airborne: true });
    const squash = stepMotion(motion, 0.01, still);
    expect(squash.scaleY).toBeLessThan(0.92);
    const frames = Array.from({ length: 25 }, () => stepMotion(motion, 0.01, still));
    expect(Math.max(...frames.map((f) => f.scaleY))).toBeGreaterThan(1.02);
  });

  it('pops briefly when the drawing changes, but never during an attack', () => {
    const settled = advance(createMotion(), 0.3);
    const motion = createMotion();
    advance(motion, 0.3);
    changePose(motion);
    expect(stepMotion(motion, 0, still).scaleY).toBeLessThan(settled.scaleY - 0.02);
    expect(advance(motion, 0.15).scaleY).toBeCloseTo(advance(createMotion(), 0.45).scaleY, 3);
    const attacking = createMotion(), plain = createMotion();
    startAttack(attacking, timing, 'medium'); startAttack(plain, timing, 'medium');
    changePose(attacking);
    expect(stepMotion(attacking, 0.05, still)).toEqual(stepMotion(plain, 0.05, still));
  });
});
