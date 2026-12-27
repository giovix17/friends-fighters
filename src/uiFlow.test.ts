import {describe,expect,it} from 'vitest';
import{initialUiFlow,transitionUiFlow}from'./uiFlow';
const fighters=()=>transitionUiFlow(transitionUiFlow(initialUiFlow,{type:'PLAY'}),{type:'SELECT_MODE',mode:'cpu'});
const stage=()=>transitionUiFlow(fighters(),{type:'SELECT_FIGHTERS',player:'big-antonio',cpu:'giovanni'});
const vs=()=>transitionUiFlow(stage(),{type:'SELECT_STAGE',stage:'la-cucina'});
const fight=()=>transitionUiFlow(vs(),{type:'VS_FINISHED'});
describe('uiFlow',()=>{
it('menu to mode to fighter selection',()=>{expect(transitionUiFlow(initialUiFlow,{type:'PLAY'}).screen).toBe('mode');expect(fighters().screen).toBe('fighter-select');});
it('fighter selection to stage selection preserves choices',()=>expect(stage()).toMatchObject({screen:'stage-select',player:'big-antonio',cpu:'giovanni'}));
it('stage selection to VS to fight',()=>{expect(vs()).toMatchObject({screen:'vs-screen',stage:'la-cucina'});expect(fight().screen).toBe('fight');});
it('skip and rematch return to VS',()=>{expect(transitionUiFlow(vs(),{type:'SKIP_VS'}).screen).toBe('fight');expect(transitionUiFlow(transitionUiFlow(fight(),{type:'ROUND_FINISHED'}),{type:'REMATCH'}).screen).toBe('vs-screen');});
it('controls, back and menu work',()=>{const c=transitionUiFlow(initialUiFlow,{type:'CONTROLS'});expect(c.screen).toBe('controls');expect(transitionUiFlow(c,{type:'BACK'})).toEqual(initialUiFlow);expect(transitionUiFlow(fighters(),{type:'BACK'}).screen).toBe('mode');expect(transitionUiFlow(stage(),{type:'BACK'}).screen).toBe('fighter-select');expect(transitionUiFlow(vs(),{type:'BACK'}).screen).toBe('stage-select');expect(transitionUiFlow(fight(),{type:'MENU'})).toEqual(initialUiFlow);});
it('ignores invalid transitions',()=>expect(transitionUiFlow(initialUiFlow,{type:'SKIP_VS'})).toEqual(initialUiFlow));
});

describe('leaving a running match', () => {
  const fight = { screen: 'fight', player: 'enzo', cpu: 'pasquale', stage: 'dop' } as const;
  it('goes back to the fighter select keeping who was chosen', () => {
    expect(transitionUiFlow(fight, { type: 'CHARACTERS' })).toEqual({ screen: 'fighter-select', player: 'enzo', cpu: 'pasquale' });
  });
  it('goes back to the main menu', () => {
    expect(transitionUiFlow(fight, { type: 'MENU' })).toEqual({ screen: 'menu' });
  });
});
