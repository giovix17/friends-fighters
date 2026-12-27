/**
 * One simulation for both fighters: keyboards, touch buttons and the CPU all produce a FightInput,
 * and the renderer only reacts to the events. Rules stay in combat.ts; no DOM or Three.js here.
 */
import {
  applyAttack, canHit, chargeSuperMeter, createComboState, getAttackProfile, getWhiffRecovery,
  jumpFighter, MAX_HEALTH, moveFighter, registerComboInput, resolveFighterOverlap, spendSuperMeter, tickFighter,
  type AttackKind, type AttackProfile, type ComboState, type FighterState,
} from './combat';

export type Action = 'punch' | 'kick' | 'super' | 'move1' | 'move2' | 'move3' | 'taunt';
export interface FightInput { move: number; guard: boolean; jump: boolean; action: Action | null }
export const idleInput = (): FightInput => ({ move: 0, guard: false, jump: false, action: null });

export interface SideSetup {
  attacks: Readonly<Partial<Record<AttackKind, AttackProfile>>>;
  /** The fighter's three signature moves, in button order. 'eat' charges the meter instead of attacking. */
  signature: readonly [AttackKind, AttackKind, AttackKind | 'eat'];
  walk?: number;
  damage?: number;
  body?: number;
  /** A second set of moves, used while down is held. */
  down?: { signature: readonly [AttackKind, AttackKind, AttackKind]; super: AttackKind };
}

export interface Side {
  state: FighterState;
  setup: SideSetup;
  /** A blow that can land right now, and for how much longer. */
  active: { kind: AttackKind; left: number } | null;
  meter: number;
  combo: ComboState;
  pending: AttackKind | null;
  pendingSuper: boolean;
  windup: number;
  /** A press that arrived while busy, replayed as soon as the fighter is free. */
  buffered: { action: Action; ttl: number; down: boolean } | null;
  /** Strikes still to come in a sequence. */
  strikes: number;
  /** A rolling charge in progress. */
  dash: { kind: AttackKind; left: number; dir: 1 | -1 } | null;
  rayWait: number;
  tauntWait: number;
  eatWait: number;
}

export interface Fight {
  sides: [Side, Side];
  time: number;
  remaining: number;
  over: { winner: 0 | 1 | null; reason: 'ko' | 'time' } | null;
  /** Who goes first when two blows land on the same frame. */
  first: 0 | 1;
  /** Things thrown across the arena. */
  shots: Shot[];
}

export interface Shot { side: 0 | 1; kind: AttackKind; x: number; dir: 1 | -1; left: number }

/** Moves that leave the hand: their profile range is how far they travel. */
/** Moves that strike several times in a row. */
export const SEQUENCES: Partial<Record<AttackKind, { hits: number; gap: number }>> = { jackhammer: { hits: 3, gap: 0.3 } };
/** Moves that carry the fighter forward and hit whatever is in the way. */
export const DASHES: Partial<Record<AttackKind, { speed: number; time: number }>> = { bowling: { speed: 5.6, time: 0.45 } };
/** A dazzle cannot be chained. */
export const RAY_WAIT = 5;

/** Time limit of a round: typical fights end well before it. */
export const ROUND_SECONDS = 60;

export const PROJECTILE_SPEED: Partial<Record<AttackKind, number>> = { pizza_bomb: 7.5 };

export type FightEvent =
  | { type: 'windup'; side: 0 | 1; kind: AttackKind }
  | { type: 'hit' | 'block'; side: 0 | 1; kind: AttackKind; damage: number; combo: number; counter: boolean }
  | { type: 'whiff' | 'shot' | 'roll'; side: 0 | 1; kind: AttackKind }
  | { type: 'guardBreak' | 'guardUp' | 'jump' | 'taunt' | 'eat' | 'noMeter'; side: 0 | 1 }
  | { type: 'over'; winner: 0 | 1 | null; reason: 'ko' | 'time' };

export const BUFFER_SECONDS = 0.28;
export const GUARD_BREAK_STUN = 1.1;
export const COUNTER_BONUS = 1.3;
export const TAUNT_METER = 14;
export const METER_WHEN_HIT = 6;
// Eating is a bigger, slower taunt: more meter, longer open to punishment, rarer.
export const EAT_METER = 22;
export const EAT_SECONDS = 1.3;
export const EAT_WAIT = 8;

const side = (state: FighterState, setup: SideSetup): Side => ({
  state, setup, meter: 0, combo: createComboState(), pending: null, pendingSuper: false, windup: 0, buffered: null, active: null, tauntWait: 0, eatWait: 0, strikes: 0, dash: null, rayWait: 0,
});

export function createFight(a: FighterState, b: FighterState, setups: readonly [SideSetup, SideSetup], seconds = ROUND_SECONDS): Fight {
  a.body = setups[0].body;
  b.body = setups[1].body;
  return { sides: [side(a, setups[0]), side(b, setups[1])], time: 0, remaining: seconds, over: null, first: 0, shots: [] };
}

export function kindOf(setup: SideSetup, action: Action, down = false): AttackKind | null {
  if (action === 'punch' || action === 'kick') return action;
  if (down && setup.down && action !== 'taunt') return action === 'super' ? setup.down.super : setup.down.signature[Number(action.slice(-1)) - 1];
  if (action === 'super') return 'special';
  if (action === 'taunt') return null;
  const move = setup.signature[Number(action.slice(-1)) - 1];
  return move === 'eat' ? null : move;
}

const busy = (s: Side): boolean => s.pending !== null || s.active !== null || s.state.cooldown > 0 || s.state.stun > 0;

function perform(s: Side, index: 0 | 1, action: Action, events: FightEvent[], down = false): void {
  if (action === 'taunt') {
    if (!s.state.grounded || s.tauntWait > 0) return;
    s.tauntWait = 5;
    s.state.cooldown = 0.9;
    s.meter = Math.min(100, s.meter + TAUNT_METER);
    events.push({ type: 'taunt', side: index });
    return;
  }
  const kind = kindOf(s.setup, action, down);
  if (kind === 'bald_ray') {
    if (s.rayWait > 0) return;
    s.rayWait = RAY_WAIT;
  }
  if (!kind) {
    if (!s.state.grounded || s.eatWait > 0) return;
    s.eatWait = EAT_WAIT;
    s.state.cooldown = EAT_SECONDS;
    s.meter = Math.min(100, s.meter + EAT_METER);
    events.push({ type: 'eat', side: index });
    return;
  }
  if (action === 'super') {
    const rest = spendSuperMeter(s.meter);
    if (rest === null) { events.push({ type: 'noMeter', side: index }); return; }
    s.meter = rest;
    s.pendingSuper = true;
  }
  s.pending = kind;
  s.strikes = SEQUENCES[kind]?.hits ?? 1;
  s.windup = getAttackProfile(kind, s.setup.attacks).startup;
  events.push({ type: 'windup', side: index, kind });
}

function cancelPending(s: Side): void {
  if (s.pendingSuper) s.meter = 100; // an interrupted super is not lost
  s.pending = null;
  s.pendingSuper = false;
  s.windup = 0;
  s.strikes = 0;
  s.dash = null;
  s.active = null;
}

/** Applies a blow from `attacker` (the fighter, or whatever was thrown) and everything that follows. */
function land(fight: Fight, index: 0 | 1, attacker: FighterState, kind: AttackKind, combo: number, events: FightEvent[]): boolean {
  const s = fight.sides[index];
  const other = fight.sides[index ? 0 : 1];
  const counter = other.pending !== null && other.windup > 0;
  const health = other.state.health;
  const guard = other.state.guardMeter;
  const multiplier = combo * (counter ? COUNTER_BONUS : 1) * (s.setup.damage ?? 1);
  if (!applyAttack(attacker, other.state, kind, multiplier, s.setup.attacks)) return false;
  const blocked = other.state.guardMeter < guard;
  s.meter = chargeSuperMeter(s.meter, kind);
  if (!blocked) {
    other.meter = Math.min(100, other.meter + METER_WHEN_HIT);
    cancelPending(other);
  }
  events.push({ type: blocked ? 'block' : 'hit', side: index, kind, damage: health - other.state.health, combo, counter: counter && !blocked });
  if (blocked && other.state.guardMeter <= 0) {
    other.state.guarding = false;
    other.state.stun = GUARD_BREAK_STUN;
    other.state.invulnerable = 0;
    cancelPending(other);
    events.push({ type: 'guardBreak', side: index ? 0 : 1 });
  }
  return true;
}

function resolve(fight: Fight, index: 0 | 1, events: FightEvent[]): void {
  const s = fight.sides[index];
  const kind = s.pending!;
  s.pending = null;
  s.pendingSuper = false;
  s.windup = 0;
  const { attacks } = s.setup;
  const profile = getAttackProfile(kind, attacks);
  if (PROJECTILE_SPEED[kind]) {
    s.state.cooldown = profile.active + profile.recovery;
    fight.shots.push({ side: index, kind, x: s.state.x + s.state.facing * 0.7, dir: s.state.facing, left: profile.range });
    events.push({ type: 'shot', side: index, kind });
    return;
  }
  if (DASHES[kind]) {
    s.state.cooldown = profile.active + profile.recovery;
    s.dash = { kind, left: DASHES[kind]!.time, dir: s.state.facing };
    events.push({ type: 'roll', side: index, kind });
    return;
  }
  // The blow is out: it can land at any instant of its active time.
  s.active = { kind, left: profile.active };
  s.state.cooldown = profile.active + profile.recovery;
  if (kind === 'drill_bore') s.state.knockback = -s.state.facing * 1.6; // the drill kicks back
  strike(fight, index, 0, events);
}

/** An open blow: it lands once, on whoever comes within reach, or misses when its time is up. */
function strike(fight: Fight, index: 0 | 1, delta: number, events: FightEvent[]): void {
  const s = fight.sides[index];
  const other = fight.sides[index ? 0 : 1];
  if (!s.active) return;
  if (s.state.stun > 0 || s.state.health <= 0) { cancelPending(s); return; }
  if (other.state.health <= 0) { s.active = null; s.strikes = 0; return; }
  const { kind } = s.active;
  const { attacks } = s.setup;
  const profile = getAttackProfile(kind, attacks);
  s.active.left -= delta;
  const blow = { ...s.state, cooldown: 0, stun: 0 };
  if (canHit(blow, other.state, kind, attacks)) {
    land(fight, index, blow, kind, registerComboInput(s.combo, kind, fight.time), events);
    s.state.cooldown = Math.max(0, s.active.left) + profile.recovery;
  } else if (s.active.left <= 0) {
    s.state.cooldown = Math.max(0, getWhiffRecovery(kind, attacks) - profile.startup - profile.active);
    events.push({ type: 'whiff', side: index, kind });
  } else return;
  s.active = null;
  if (--s.strikes > 0) {
    s.pending = kind;
    s.windup = SEQUENCES[kind]!.gap;
    s.state.cooldown = 0;
  }
}

function roll(fight: Fight, delta: number, events: FightEvent[]): void {
  for (const i of [0, 1] as const) {
    const s = fight.sides[i];
    const dash = s.dash;
    if (!dash) continue;
    if (s.state.stun > 0 || s.state.health <= 0) { s.dash = null; continue; }
    const { speed } = DASHES[dash.kind]!;
    s.state.x = Math.max(-5.4, Math.min(5.4, s.state.x + dash.dir * speed * delta));
    dash.left -= delta;
    const ball = { ...s.state, facing: dash.dir, cooldown: 0, stun: 0 };
    if (land(fight, i, ball, dash.kind, 1, events)) s.dash = null;
    else if (dash.left <= 0) { s.dash = null; events.push({ type: 'whiff', side: i, kind: dash.kind }); }
  }
}

function flyShots(fight: Fight, delta: number, events: FightEvent[]): void {
  fight.shots = fight.shots.filter((shot) => {
    const step = PROJECTILE_SPEED[shot.kind]! * delta;
    const target = fight.sides[shot.side ? 0 : 1].state;
    const reached = (target.x - shot.x) * shot.dir <= step + 0.35 && (target.x - shot.x) * shot.dir > -0.35;
    if (reached) {
      // The usual rules decide jump, guard and damage, as if the blow came from just behind the pizza.
      const thrown = { ...fight.sides[shot.side].state, x: target.x - shot.dir * 0.2, z: 0, facing: shot.dir, cooldown: 0, stun: 0, health: MAX_HEALTH };
      if (land(fight, shot.side, thrown, shot.kind, 1, events)) return false;
    }
    shot.x += shot.dir * step;
    shot.left -= step;
    if (shot.left > 0 && Math.abs(shot.x) < 7) return true;
    events.push({ type: 'whiff', side: shot.side, kind: shot.kind });
    return false;
  });
}

export function stepFight(fight: Fight, inputs: readonly [FightInput, FightInput], delta: number): FightEvent[] {
  const events: FightEvent[] = [];
  if (fight.over || delta <= 0) return events;
  fight.time += delta;
  fight.remaining = Math.max(0, fight.remaining - delta);
  const indices = [0, 1] as const;

  for (const i of indices) {
    const s = fight.sides[i];
    const input = inputs[i];
    // A rolling fighter is committed: no steering, guarding or jumping until it ends.
    const guarding = input.guard && s.state.guardMeter > 0 && s.state.stun <= 0 && s.pending === null && !s.dash;
    // Down plus a button is a move choice, not a guard.
    if (guarding && !s.state.guarding && !input.action) events.push({ type: 'guardUp', side: i });
    s.state.guarding = guarding;
    if (!s.dash) moveFighter(s.state, input.move, delta * (s.setup.walk ?? 1) * (guarding ? 0.35 : 1));
    if (input.jump && !s.dash && s.state.grounded && s.state.stun <= 0 && s.state.health > 0) {
      jumpFighter(s.state);
      events.push({ type: 'jump', side: i });
    }
  }
  for (const i of indices) {
    const s = fight.sides[i];
    tickFighter(s.state, delta);
    s.tauntWait = Math.max(0, s.tauntWait - delta);
    s.eatWait = Math.max(0, s.eatWait - delta);
    s.rayWait = Math.max(0, s.rayWait - delta);
  }
  const [a, b] = fight.sides;
  resolveFighterOverlap(a.state, b.state);
  a.state.facing = b.state.x >= a.state.x ? 1 : -1;
  b.state.facing = a.state.x >= b.state.x ? 1 : -1;

  for (const i of indices) {
    const s = fight.sides[i];
    const input = inputs[i];
    if (input.action) s.buffered = { action: input.action, ttl: BUFFER_SECONDS, down: input.guard };
    else if (s.buffered && (s.buffered.ttl -= delta) <= 0) s.buffered = null;
    if (s.pending && (s.state.stun > 0 || s.state.health <= 0)) cancelPending(s);
    if (s.buffered && !busy(s) && s.state.health > 0) {
      const { action, down } = s.buffered;
      s.buffered = null;
      perform(s, i, action, events, down);
    }
  }
  // A fresh windup starts counting on the next frame.
  const started = new Set(events.filter((e) => e.type === 'windup').map((e) => (e as { side: number }).side));
  for (const i of indices) if (fight.sides[i].pending && !started.has(i)) fight.sides[i].windup -= delta;
  const due = (i: 0 | 1) => fight.sides[i].pending !== null && !started.has(i) && fight.sides[i].windup <= 0;
  const order: readonly (0 | 1)[] = fight.first ? [1, 0] : [0, 1];
  if (due(0) && due(1)) fight.first = fight.first ? 0 : 1;
  // Blows already out are checked first; the ones opening now get their first instant in resolve().
  const open = indices.filter((i) => fight.sides[i].active !== null);
  for (const i of fight.first ? [...open].reverse() : open) strike(fight, i, delta, events);
  for (const i of order) if (due(i) && fight.sides[i ? 0 : 1].state.health > 0) resolve(fight, i, events);
  flyShots(fight, delta, events);
  roll(fight, delta, events);

  const koed = a.state.health <= 0 || b.state.health <= 0;
  if (koed || fight.remaining <= 0) {
    const winner = a.state.health === b.state.health ? null : a.state.health > b.state.health ? 0 : 1;
    fight.over = { winner, reason: koed ? 'ko' : 'time' };
    cancelPending(a);
    cancelPending(b);
    events.push({ type: 'over', ...fight.over });
  }
  return events;
}
