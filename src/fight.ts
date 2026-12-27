/**
 * One simulation for both fighters: keyboards, touch buttons and the CPU all produce a FightInput,
 * and the renderer only reacts to the events. Rules stay in combat.ts; no DOM or Three.js here.
 */
import {
  applyAttack, canHit, chargeSuperMeter, createComboState, getAttackProfile, getWhiffRecovery,
  jumpFighter, moveFighter, registerComboInput, resolveFighterOverlap, spendSuperMeter, tickFighter,
  type AttackKind, type AttackProfile, type ComboState, type FighterState,
} from './combat';

export type Action = 'punch' | 'kick' | 'super' | 'move1' | 'move2' | 'move3' | 'taunt';
export interface FightInput { move: number; guard: boolean; jump: boolean; action: Action | null }
export const idleInput = (): FightInput => ({ move: 0, guard: false, jump: false, action: null });

export interface SideSetup {
  attacks: Readonly<Partial<Record<AttackKind, AttackProfile>>>;
  /** The fighter's three signature moves, in button order. */
  signature: readonly [AttackKind, AttackKind, AttackKind];
  walk?: number;
  damage?: number;
}

export interface Side {
  state: FighterState;
  setup: SideSetup;
  meter: number;
  combo: ComboState;
  pending: AttackKind | null;
  pendingSuper: boolean;
  windup: number;
  /** A press that arrived while busy, replayed as soon as the fighter is free. */
  buffered: { action: Action; ttl: number } | null;
  tauntWait: number;
}

export interface Fight {
  sides: [Side, Side];
  time: number;
  remaining: number;
  over: { winner: 0 | 1 | null; reason: 'ko' | 'time' } | null;
  /** Who goes first when two blows land on the same frame. */
  first: 0 | 1;
}

export type FightEvent =
  | { type: 'windup'; side: 0 | 1; kind: AttackKind }
  | { type: 'hit' | 'block'; side: 0 | 1; kind: AttackKind; damage: number; combo: number; counter: boolean }
  | { type: 'whiff'; side: 0 | 1; kind: AttackKind }
  | { type: 'guardBreak' | 'guardUp' | 'jump' | 'taunt' | 'noMeter'; side: 0 | 1 }
  | { type: 'over'; winner: 0 | 1 | null; reason: 'ko' | 'time' };

export const BUFFER_SECONDS = 0.28;
export const GUARD_BREAK_STUN = 1.1;
export const COUNTER_BONUS = 1.3;
export const TAUNT_METER = 14;
export const METER_WHEN_HIT = 6;

const side = (state: FighterState, setup: SideSetup): Side => ({
  state, setup, meter: 0, combo: createComboState(), pending: null, pendingSuper: false, windup: 0, buffered: null, tauntWait: 0,
});

export function createFight(a: FighterState, b: FighterState, setups: readonly [SideSetup, SideSetup], seconds = 60): Fight {
  return { sides: [side(a, setups[0]), side(b, setups[1])], time: 0, remaining: seconds, over: null, first: 0 };
}

export function kindOf(setup: SideSetup, action: Action): AttackKind | null {
  if (action === 'punch' || action === 'kick') return action;
  if (action === 'super') return 'special';
  if (action === 'taunt') return null;
  return setup.signature[Number(action.slice(-1)) - 1];
}

const busy = (s: Side): boolean => s.pending !== null || s.state.cooldown > 0 || s.state.stun > 0;

function perform(s: Side, index: 0 | 1, action: Action, events: FightEvent[]): void {
  if (action === 'taunt') {
    if (!s.state.grounded || s.tauntWait > 0) return;
    s.tauntWait = 5;
    s.state.cooldown = 0.9;
    s.meter = Math.min(100, s.meter + TAUNT_METER);
    events.push({ type: 'taunt', side: index });
    return;
  }
  const kind = kindOf(s.setup, action)!;
  if (action === 'super') {
    const rest = spendSuperMeter(s.meter);
    if (rest === null) { events.push({ type: 'noMeter', side: index }); return; }
    s.meter = rest;
    s.pendingSuper = true;
  }
  s.pending = kind;
  s.windup = getAttackProfile(kind, s.setup.attacks).startup;
  events.push({ type: 'windup', side: index, kind });
}

function cancelPending(s: Side): void {
  if (s.pendingSuper) s.meter = 100; // an interrupted super is not lost
  s.pending = null;
  s.pendingSuper = false;
  s.windup = 0;
}

function resolve(fight: Fight, index: 0 | 1, events: FightEvent[]): void {
  const s = fight.sides[index];
  const other = fight.sides[index ? 0 : 1];
  const kind = s.pending!;
  s.pending = null;
  s.pendingSuper = false;
  s.windup = 0;
  const { attacks } = s.setup;
  const counter = other.pending !== null && other.windup > 0;
  const combo = canHit(s.state, other.state, kind, attacks) ? registerComboInput(s.combo, kind, fight.time) : 1;
  const health = other.state.health;
  const guard = other.state.guardMeter;
  const multiplier = combo * (counter ? COUNTER_BONUS : 1) * (s.setup.damage ?? 1);
  const startup = getAttackProfile(kind, attacks).startup;
  if (!applyAttack(s.state, other.state, kind, multiplier, attacks)) {
    // applyAttack already charged the whiff; an invulnerable target still costs recovery.
    s.state.cooldown = Math.max(0, (s.state.cooldown || getWhiffRecovery(kind, attacks)) - startup);
    events.push({ type: 'whiff', side: index, kind });
    return;
  }
  s.state.cooldown = Math.max(0, s.state.cooldown - startup);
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
    const guarding = input.guard && s.state.guardMeter > 0 && s.state.stun <= 0 && s.pending === null;
    if (guarding && !s.state.guarding) events.push({ type: 'guardUp', side: i });
    s.state.guarding = guarding;
    moveFighter(s.state, input.move, delta * (s.setup.walk ?? 1) * (guarding ? 0.35 : 1));
    if (input.jump && s.state.grounded && s.state.stun <= 0 && s.state.health > 0) {
      jumpFighter(s.state);
      events.push({ type: 'jump', side: i });
    }
  }
  for (const i of indices) {
    const s = fight.sides[i];
    tickFighter(s.state, delta);
    s.tauntWait = Math.max(0, s.tauntWait - delta);
  }
  const [a, b] = fight.sides;
  resolveFighterOverlap(a.state, b.state);
  a.state.facing = b.state.x >= a.state.x ? 1 : -1;
  b.state.facing = a.state.x >= b.state.x ? 1 : -1;

  for (const i of indices) {
    const s = fight.sides[i];
    const input = inputs[i];
    if (input.action) s.buffered = { action: input.action, ttl: BUFFER_SECONDS };
    else if (s.buffered && (s.buffered.ttl -= delta) <= 0) s.buffered = null;
    if (s.pending && (s.state.stun > 0 || s.state.health <= 0)) cancelPending(s);
    if (s.buffered && !busy(s) && s.state.health > 0) {
      const { action } = s.buffered;
      s.buffered = null;
      perform(s, i, action, events);
    }
  }
  // A fresh windup starts counting on the next frame.
  const started = new Set(events.filter((e) => e.type === 'windup').map((e) => (e as { side: number }).side));
  for (const i of indices) if (fight.sides[i].pending && !started.has(i)) fight.sides[i].windup -= delta;
  const due = (i: 0 | 1) => fight.sides[i].pending !== null && !started.has(i) && fight.sides[i].windup <= 0;
  const order: readonly (0 | 1)[] = fight.first ? [1, 0] : [0, 1];
  if (due(0) && due(1)) fight.first = fight.first ? 0 : 1;
  for (const i of order) if (due(i) && fight.sides[i ? 0 : 1].state.health > 0) resolve(fight, i, events);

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
