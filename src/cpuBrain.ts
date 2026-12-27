/** CPU opponent: reads the fight and presses the same buttons a player would. */
import { getAttackProfile } from './combat';
import { idleInput, kindOf, type Action, type Fight, type FightInput } from './fight';

export type Difficulty = 'easy' | 'normal' | 'hard';

export const CPU_TUNING = {
  easy: { interval: 1.4, reaction: 0.34, guard: 0.18, punish: 0.15, walk: 0.55, damage: 0.75 },
  normal: { interval: 0.95, reaction: 0.2, guard: 0.45, punish: 0.45, walk: 0.7, damage: 1 },
  hard: { interval: 0.6, reaction: 0.1, guard: 0.68, punish: 0.8, walk: 0.85, damage: 1.1 },
} as const;

export interface Brain {
  wait: number;
  seen: number;
  judged: boolean;
  guard: number;
  retreat: number;
  last: Action | null;
  rng: () => number;
}

export const createBrain = (rng: () => number = Math.random): Brain =>
  ({ wait: 0.8, seen: 0, judged: false, guard: 0, retreat: 0, last: null, rng });

const WEIGHTS: ReadonlyArray<readonly [Action, number]> = [
  ['punch', 3], ['kick', 3], ['move1', 1.2], ['move2', 1.2], ['move3', 1],
];

export function think(brain: Brain, fight: Fight, me: 0 | 1, difficulty: Difficulty, delta: number): FightInput {
  const input = idleInput();
  const self = fight.sides[me];
  const foe = fight.sides[me ? 0 : 1];
  const tune = CPU_TUNING[difficulty];
  if (fight.over || self.state.health <= 0) return input;
  const distance = Math.abs(foe.state.x - self.state.x);
  const toward = foe.state.x >= self.state.x ? 1 : -1;
  const reach = (action: Action) => getAttackProfile(kindOf(self.setup, action)!, self.setup.attacks).range + 0.3;

  brain.wait -= delta;
  brain.guard = Math.max(0, brain.guard - delta);
  brain.retreat = Math.max(0, brain.retreat - delta);

  // React to a windup only after having seen it for long enough: fast jabs get through.
  if (foe.pending) {
    brain.seen += delta;
    const danger = distance <= getAttackProfile(foe.pending, foe.setup.attacks).range + 0.6;
    if (!brain.judged && danger && brain.seen >= tune.reaction) {
      brain.judged = true;
      const roll = brain.rng();
      if (roll < tune.guard) brain.guard = 0.45;
      else if (roll < tune.guard + 0.12) input.jump = true;
    }
  } else {
    brain.seen = 0;
    brain.judged = false;
  }
  if (brain.guard > 0) { input.guard = true; return input; }

  const preferred = 1.45;
  if (brain.retreat > 0) input.move = -toward;
  else if (distance > preferred) input.move = toward;

  if (self.pending || self.state.cooldown > 0 || self.state.stun > 0) return input;
  const punish = foe.state.cooldown > 0.35 && !foe.pending && brain.wait > 0.15 && brain.rng() < tune.punish * delta * 6;
  if (brain.wait > 0 && !punish) return input;

  if (self.meter >= 100 && distance <= reach('super') && brain.rng() < (difficulty === 'easy' ? 0.4 : 0.85)) {
    input.action = 'super';
  } else {
    const options = WEIGHTS.filter(([action]) => distance <= reach(action) && action !== brain.last);
    if (!options.length) {
      if (distance > 3.5 && difficulty !== 'easy' && self.tauntWait <= 0 && brain.rng() < 0.25) input.action = 'taunt';
      else return input;
    } else {
      let pick = brain.rng() * options.reduce((sum, [, weight]) => sum + weight, 0);
      input.action = (options.find(([, weight]) => (pick -= weight) <= 0) ?? options[0])[0];
    }
  }
  brain.last = input.action;
  brain.wait = tune.interval * (0.7 + brain.rng() * 0.6);
  if (brain.rng() < 0.3) brain.retreat = 0.25 + brain.rng() * 0.25;
  return input;
}
