import { describe, expect, it } from 'vitest';
import { initialUiFlow, transitionUiFlow } from './uiFlow';

const toFighters = () => transitionUiFlow(transitionUiFlow(initialUiFlow, { type: 'PLAY' }), { type: 'SELECT_MODE', mode: 'cpu' });
const toStage = () => transitionUiFlow(toFighters(), { type: 'SELECT_FIGHTERS', player: 'big-antonio', cpu: 'giovanni' });
const toVs = () => transitionUiFlow(toStage(), { type: 'SELECT_STAGE', stage: 'la-cucina' });
const toFight = () => transitionUiFlow(toVs(), { type: 'VS_FINISHED' });

describe('uiFlow state machine', () => {
  it('moves menu → mode → fighter-select', () => {
    expect(transitionUiFlow(initialUiFlow, { type: 'PLAY' }).screen).toBe('mode');
    expect(toFighters()).toMatchObject({ screen: 'fighter-select', player: 'giovanni', cpu: 'big-antonio' });
  });
  it('moves fighter-select → stage-select and preserves both fighters', () => {
    expect(toStage()).toMatchObject({ screen: 'stage-select', player: 'big-antonio', cpu: 'giovanni' });
  });
  it('moves stage-select → VS and VS → fight', () => {
    expect(toVs()).toMatchObject({ screen: 'vs-screen', stage: 'la-cucina', player: 'big-antonio', cpu: 'giovanni' });
    expect(toFight()).toMatchObject({ screen: 'fight', stage: 'la-cucina' });
  });
  it('allows skipping the VS screen', () => {
    expect(transitionUiFlow(toVs(), { type: 'SKIP_VS' }).screen).toBe('fight');
  });
  it('moves fight → result → rematch VS', () => {
    const result = transitionUiFlow(toFight(), { type: 'ROUND_FINISHED' });
    expect(result.screen).toBe('result');
    expect(transitionUiFlow(result, { type: 'REMATCH' })).toMatchObject({ screen: 'vs-screen', player: 'big-antonio' });
  });
  it('returns to menu and supports back navigation', () => {
    expect(transitionUiFlow(toFighters(), { type: 'BACK' }).screen).toBe('mode');
    expect(transitionUiFlow(toStage(), { type: 'BACK' }).screen).toBe('fighter-select');
    expect(transitionUiFlow(toVs(), { type: 'BACK' }).screen).toBe('stage-select');
    expect(transitionUiFlow(toFight(), { type: 'MENU' })).toEqual(initialUiFlow);
  });
  it('ignores events that are invalid for the current screen', () => {
    expect(transitionUiFlow(initialUiFlow, { type: 'SKIP_VS' })).toEqual(initialUiFlow);
    expect(transitionUiFlow(toFighters(), { type: 'SELECT_STAGE', stage: 'la-cucina' })).toEqual(toFighters());
  });
});
