import type { CharacterId } from './roster';
import type { StageId } from './stages';

export type Screen = 'menu' | 'mode' | 'fighter-select' | 'stage-select' | 'vs-screen' | 'fight' | 'result' | 'controls';
export type UiFlowState =
  | { screen: 'menu' }
  | { screen: 'mode' }
  | { screen: 'fighter-select'; player: CharacterId; cpu: CharacterId }
  | { screen: 'stage-select'; player: CharacterId; cpu: CharacterId }
  | { screen: 'vs-screen'; player: CharacterId; cpu: CharacterId; stage: StageId }
  | { screen: 'fight'; player: CharacterId; cpu: CharacterId; stage: StageId }
  | { screen: 'result'; player: CharacterId; cpu: CharacterId; stage: StageId };

export type UiFlowEvent =
  | { type: 'PLAY' }
  | { type: 'SELECT_MODE'; mode: 'cpu' }
  | { type: 'SELECT_FIGHTERS'; player: CharacterId; cpu: CharacterId }
  | { type: 'SELECT_STAGE'; stage: StageId }
  | { type: 'VS_FINISHED' }
  | { type: 'SKIP_VS' }
  | { type: 'ROUND_FINISHED' }
  | { type: 'REMATCH' }
  | { type: 'MENU' }\n  | { type: 'CONTROLS' }
  | { type: 'BACK' };

export const initialUiFlow: UiFlowState = { screen: 'menu' };

export function transitionUiFlow(state: UiFlowState, event: UiFlowEvent): UiFlowState {
  switch (state.screen) {
    case 'menu':
      if (event.type === 'PLAY') return { screen: 'mode' };
      return state;
    case 'mode':
      if (event.type === 'SELECT_MODE') return { screen: 'fighter-select', player: 'giovanni', cpu: 'big-antonio' };
      if (event.type === 'BACK') return initialUiFlow;
      return state;
    case 'fighter-select':
      if (event.type === 'SELECT_FIGHTERS') return { screen: 'stage-select', player: event.player, cpu: event.cpu };
      if (event.type === 'BACK') return { screen: 'mode' };
      return state;
    case 'stage-select':
      if (event.type === 'SELECT_STAGE') return { screen: 'vs-screen', player: state.player, cpu: state.cpu, stage: event.stage };
      if (event.type === 'BACK') return { screen: 'fighter-select', player: state.player, cpu: state.cpu };
      return state;
    case 'vs-screen':
      if (event.type === 'VS_FINISHED' || event.type === 'SKIP_VS') return { screen: 'fight', player: state.player, cpu: state.cpu, stage: state.stage };
      if (event.type === 'BACK') return { screen: 'stage-select', player: state.player, cpu: state.cpu };
      return state;
    case 'fight':
      if (event.type === 'ROUND_FINISHED') return { screen: 'result', player: state.player, cpu: state.cpu, stage: state.stage };
      if (event.type === 'MENU') return initialUiFlow;
      return state;
    case 'result':
      if (event.type === 'REMATCH') return { screen: 'vs-screen', player: state.player, cpu: state.cpu, stage: state.stage };
      if (event.type === 'MENU') return initialUiFlow;
      return state;
  }
}
