import { describe, it, expect } from 'vitest';
import { ROSTER, getFighter } from './roster';
import { STAGES, getStage } from './stages';
import { initialSelection, selectFighter, selectStage } from './selection';
import { getAttackProfile } from './combat';

describe('roster registry', () => {
  it('has five selectable fighters including Albisani, Pasquale and Christian', () => {
    expect(ROSTER.giovanni.available).toBe(true);
    expect(ROSTER['big-antonio'].available).toBe(true);
    expect(ROSTER['albi-sani'].available).toBe(true);
    expect(ROSTER['albi-sani'].moves).toEqual(['White Flash', 'Air Force Kick', 'Ice Breaker', 'Albino Rush']);
    expect(ROSTER['albi-sani'].stats.speed).toBe(10);
    expect(ROSTER['albi-sani'].name).toBe('Albisani');
    expect(Object.values(ROSTER).filter((fighter) => fighter.available)).toHaveLength(5);
  });
  it('selects Albi-Sani and exposes signature combat profiles', () => {
    const selected = selectFighter(initialSelection, 'player', 'albi-sani');
    expect(selected.player).toBe('albi-sani');
    expect(getFighter('albi-sani').attacks.special?.damage).toBe(26);
    expect(getAttackProfile('kick', getFighter('albi-sani').attacks).range).toBe(2.3);
  });
});

describe('stage registry', () => {
  it('has both stages available', () => {
    expect(STAGES['la-cucina'].available).toBe(true);
    expect(STAGES['piazza-delle-ancore'].available).toBe(true);
    expect(getStage('piazza-delle-ancore').name).toBe('Piazza delle Ancore');
  });
  it('selects Piazza delle Ancore', () => {
    expect(selectStage(initialSelection, 'piazza-delle-ancore').stage).toBe('piazza-delle-ancore');
  });
});

describe('player/cpu selection state', () => {
  it('updates both selected fighters and their combat profiles', () => {
    const player = selectFighter(initialSelection, 'player', 'big-antonio');
    expect(getFighter(player.player).stats.power).toBe(10);
    expect(getAttackProfile('punch', getFighter(player.player).attacks).damage).toBe(11);
    const cpu = selectFighter(player, 'cpu', 'giovanni');
    expect(getFighter(cpu.cpu).stats.speed).toBe(9);
    expect(getAttackProfile('punch', getFighter(cpu.cpu).attacks).damage).toBe(7);
  });
});
