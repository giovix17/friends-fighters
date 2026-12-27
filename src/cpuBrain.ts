/** CPU opponent: reads the fight and presses the same buttons a player would. */
import { DEFAULT_BODY, getAttackProfile } from './combat';
import { DASHES, idleInput, kindOf, type Action, type Fight, type FightInput } from './fight';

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
  dodged: boolean;
  guard: number;
  retreat: number;
  last: string | null;
  rng: () => number;
}

export const createBrain = (rng: () => number = Math.random): Brain =>
  ({ wait: 0.8, seen: 0, judged: false, dodged: false, guard: 0, retreat: 0, last: null, rng });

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
  const reach = (action: Action, down = false) => {
    const kind = kindOf(self.setup, action, down);
    if (!kind) return 99;
    const dash = DASHES[kind];
    const profile = getAttackProfile(kind, self.setup.attacks);
    return profile.range + (profile.contact ? (foe.state.body ?? DEFAULT_BODY) - 0.15 : 0.3) + (dash ? dash.speed * dash.time * 0.8 : 0);
  };
  // A move without an attack (eating) is decided on its own, not drawn among the blows.
  const usable = (action: Action, down: boolean) => kindOf(self.setup, action, down) !== null && (kindOf(self.setup, action, down) !== 'bald_ray' || self.rayWait <= 0);
  // Fighters with a second set draw from both.
  const choices = WEIGHTS.flatMap(([action, weight]) => (self.setup.down && action.startsWith('move') ? [[action, weight, false], [action, weight, true]] as const : [[action, weight, false]] as const));
  const incoming = fight.shots.find((shot) => shot.side !== me && (self.state.x - shot.x) * shot.dir > 0 && Math.abs(self.state.x - shot.x) < 2.6);
  if (incoming && !brain.dodged) {
    brain.dodged = true;
    const roll = brain.rng();
    if (roll < tune.guard) brain.guard = 0.45;
    else if (roll < tune.guard + 0.2) input.jump = true;
  } else if (!incoming) brain.dodged = false;

  brain.wait -= delta;
  brain.guard = Math.max(0, brain.guard - delta);
  brain.retreat = Math.max(0, brain.retreat - delta);

  // React to a windup only after having seen it for long enough: fast jabs get through.
  if (foe.pending) {
    brain.seen += delta;
    const incoming = getAttackProfile(foe.pending, foe.setup.attacks);
    const danger = distance <= incoming.range + (incoming.contact ? (self.state.body ?? DEFAULT_BODY) : 0.48) + 0.12;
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

  // Eating leaves the fighter open: only with room to spare, or while the rival cannot answer.
  if (self.setup.signature[2] === 'eat' && self.eatWait <= 0 && self.meter < 80 && (distance > 2.6 || foe.state.stun > 0.6) && brain.rng() < 0.4) {
    input.action = 'move3';
  } else if (self.meter >= 100 && (distance <= reach('super') || (self.setup.down && distance <= reach('super', true))) && brain.rng() < (difficulty === 'easy' ? 0.4 : 0.85)) {
    input.action = 'super';
    // Pick the super that reaches; with both in range, either.
    if (self.setup.down && (distance > reach('super') || brain.rng() < 0.5)) input.guard = true;
  } else {
    const options = choices.filter(([action, , down]) => distance <= reach(action, down) && `${action}${down}` !== brain.last && usable(action, down));
    if (!options.length) {
      if (distance > 3.5 && difficulty !== 'easy' && self.tauntWait <= 0 && brain.rng() < 0.25) input.action = 'taunt';
      else return input;
    } else {
      let pick = brain.rng() * options.reduce((sum, [, weight]) => sum + weight, 0);
      const [action, , down] = options.find(([, weight]) => (pick -= weight) <= 0) ?? options[0];
      input.action = action;
      if (down) input.guard = true;
    }
  }
  brain.last = `${input.action}${input.guard}`;
  brain.wait = tune.interval * (0.7 + brain.rng() * 0.6);
  if (brain.rng() < 0.3) brain.retreat = 0.25 + brain.rng() * 0.25;
  return input;
}
