/**
 * Procedural animation layered on top of the single-frame sprite poses. Pure presentation:
 * it never changes combat state. Offsets are in world units, +x is towards the opponent.
 */
export type Weight = 'light' | 'medium' | 'heavy';
export interface AttackTiming { startup: number; active: number; recovery: number; }
export interface MotionContext { speed: number; airborne: boolean; guarding: boolean; defeated: boolean; victorious: boolean; }
export interface Pose { x: number; y: number; scaleX: number; scaleY: number; lean: number; flash: number; blocked: boolean; }
export interface Motion {
  clock: number;
  attack: (AttackTiming & { t: number; weight: Weight }) | null;
  hit: { t: number; weight: Weight; blocked: boolean } | null;
  airborne: boolean;
  landing: number;
  /** Time left of the settle that follows a change of drawing. */
  pop: number;
  defeatedFor: number;
}

const POWER: Record<Weight, number> = { light: 0.7, medium: 1, heavy: 1.4 };
const HIT_SECONDS: Record<Weight, number> = { light: 0.2, medium: 0.28, heavy: 0.4 };
const LANDING_SECONDS = 0.22;
const POP_SECONDS = 0.09;
const KO_SECONDS = 0.55;

/** `phase` offsets the idle cycle, so two fighters standing still do not move in step. */
export const createMotion = (phase = 0): Motion => ({ clock: phase, attack: null, hit: null, airborne: false, landing: 0, pop: 0, defeatedFor: 0 });
export const changePose = (motion: Motion): void => { motion.pop = POP_SECONDS; };

export const attackWeight = (damage: number): Weight => (damage >= 20 ? 'heavy' : damage >= 11 ? 'medium' : 'light');

/** `thisFrame` is the delta about to be passed to stepMotion, so the start frame is not counted twice. */
export function startAttack(motion: Motion, timing: AttackTiming, weight: Weight, thisFrame = 0): void {
  motion.attack = { startup: timing.startup, active: timing.active, recovery: timing.recovery, t: -thisFrame, weight };
}

/** Called when a queued attack disappears: drops the animation if its hit was never going to resolve. */
export function cancelAttack(motion: Motion, thisFrame: number): void {
  const attack = motion.attack;
  if (attack && attack.t + thisFrame < attack.startup - 1e-6) motion.attack = null;
}

export function reactHit(motion: Motion, weight: Weight, blocked: boolean): void {
  if (!blocked) motion.attack = null;
  motion.hit = { t: 0, weight, blocked };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - (1 - v) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function stepMotion(motion: Motion, delta: number, context: MotionContext): Pose {
  const dt = Number.isFinite(delta) ? Math.max(0, Math.min(0.1, delta)) : 0;
  motion.clock += dt;
  if (motion.airborne && !context.airborne) motion.landing = LANDING_SECONDS;
  else motion.landing = Math.max(0, motion.landing - dt);
  motion.airborne = context.airborne;
  const pose: Pose = { x: 0, y: 0, scaleX: 1, scaleY: 1, lean: 0, flash: 0, blocked: false };

  if (context.defeated) {
    motion.attack = null; motion.hit = null;
    motion.defeatedFor += dt;
    const p = clamp01(motion.defeatedFor / KO_SECONDS);
    pose.x = -0.55 * easeOut(p);
    pose.y = Math.sin(p * Math.PI) * 0.5;
    pose.lean = -0.22 * Math.sin(p * Math.PI);
    pose.flash = clamp01(1 - motion.defeatedFor / 0.18);
    return pose;
  }
  motion.defeatedFor = 0;

  // The winning blow finishes its animation before the celebration starts.
  if (context.victorious && !motion.attack && !motion.hit) {
    const hop = Math.abs(Math.sin(motion.clock * 5));
    pose.y = hop * 0.2;
    pose.scaleY = 0.97 + hop * 0.05;
    pose.scaleX = 2 - pose.scaleY;
    return pose;
  }

  // Locomotion and stance. Scaling and leaning turn around the feet, so these never slide them.
  const breath = Math.sin(motion.clock * 2.8) * 0.018;
  pose.scaleY = 1 + breath;
  pose.scaleX = 1 - breath * 0.6;
  pose.lean = Math.sin(motion.clock * 1.4) * 0.016;
  if (context.airborne) {
    pose.scaleY = 1.05; pose.scaleX = 0.96; pose.lean = 0.05;
  } else if (context.speed > 0.12) {
    const running = context.speed > 3.2;
    const phase = motion.clock * (running ? 14 : 10);
    const step = Math.abs(Math.sin(phase));
    pose.y = step * (running ? 0.11 : 0.06);
    pose.lean = (running ? 0.09 : 0.035) + Math.sin(phase) * 0.028;
    // Weight lands on each footfall and stretches at the top of the step.
    pose.scaleY = 1 + (step - 0.55) * 0.06;
    pose.scaleX = 1 - (step - 0.55) * 0.04;
  }
  if (motion.landing > 0) {
    const p = motion.landing / LANDING_SECONDS;
    const wobble = Math.cos((1 - p) * Math.PI * 1.5) * p; // squash, then a small rebound
    pose.scaleY = 1 - 0.12 * wobble; pose.scaleX = 1 + 0.09 * wobble;
  }
  motion.pop = Math.max(0, motion.pop - dt);
  if (motion.pop > 0 && !motion.attack && !motion.hit) {
    const p = motion.pop / POP_SECONDS;
    pose.scaleY *= 1 - 0.05 * p; pose.scaleX *= 1 + 0.04 * p;
  }
  if (context.guarding) { pose.scaleY *= 0.96; pose.lean = -0.06; pose.x = -0.05; }

  // Attack: anticipation, strike, follow-through.
  const attack = motion.attack;
  if (attack) {
    attack.t += dt;
    const k = POWER[attack.weight];
    const strikeAt = attack.t - attack.startup;
    const wind = attack.startup * 0.92;
    if (attack.t < wind) {
      const p = easeOut(clamp01(attack.t / wind));
      pose.x = -0.18 * k * p; pose.lean = -0.09 * k * p; pose.scaleY = 1 - 0.05 * p; pose.scaleX = 1 + 0.03 * p;
    } else if (strikeAt < attack.active) {
      // The limb snaps out at the very end of the windup, so it is fully out when the blow can land.
      const p = easeOut(clamp01((attack.t - wind) / (attack.startup - wind || 1)));
      pose.x = mix(-0.18 * k, 0.5 * k, p); pose.lean = mix(-0.09 * k, 0.13 * k, p);
      pose.scaleX = 1 + mix(0.03, 0.08 * k, p); pose.scaleY = 1 - mix(0.05, 0.04, p);
    } else {
      // The follow-through is shorter than the combat recovery, so long cooldowns do not look frozen.
      const p = clamp01((strikeAt - attack.active) / Math.min(0.3, attack.recovery));
      pose.x = 0.5 * k * (1 - p) ** 2; pose.lean = 0.13 * k * (1 - p); pose.scaleX = 1 + 0.08 * k * (1 - p);
      if (p >= 1) motion.attack = null;
    }
  }

  // Impact reaction overrides the stance.
  const hit = motion.hit;
  if (hit) {
    hit.t += dt;
    const p = clamp01(hit.t / HIT_SECONDS[hit.weight]);
    const k = POWER[hit.weight] * (hit.blocked ? 0.4 : 1);
    const rest = (1 - p) ** 2;
    pose.x += -0.34 * k * rest + Math.sin(p * 38) * 0.045 * k * (1 - p);
    pose.lean += -0.18 * k * rest;
    // The body crumples, then springs back past its height before settling.
    if (!hit.blocked) { pose.scaleX *= 1 - 0.07 * rest; pose.scaleY *= 1 + 0.03 * rest - 0.07 * Math.sin(p * Math.PI * 2) * (1 - p); }
    pose.flash = clamp01(1 - p * 2);
    pose.blocked = hit.blocked;
    if (p >= 1) motion.hit = null;
  }
  return pose;
}
