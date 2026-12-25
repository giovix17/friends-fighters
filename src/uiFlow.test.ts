import { describe, expect, it } from 'vitest';
import { initialUiFlow, transitionUiFlow } from './uiFlow';
const fighters=()=>transitionUiFlow(transitionUiFlow(initialUiFlow,{type:'PLAY'}),{type:'SELECT_MODE',mode:'cpu'});
const stage=()=>transitionUiFlow(fighters(),{type:'SELECT_FIGHTERS',player:'big-antonio',cpu:'giovanni'});
const vs=()=>transitionUiFlow(stage(),{type:'SELECT_STAGE',stage:'la-cucina'});
const fight=()=>transitionUiFlow(vs(),{type:'VS_FINISHED'});
describe('arcade UI state machine',()=>{
 it('menu → mode → fighter-select',()=>{expect(transitionUiFlow(initialUiFlow,{type:'PLAY'}).screen).toBe('mode');expect(fighters().screen).toBe('fighter-select');});
 it('selects player and CPU before stage',()=>expect(stage()).toMatchObject({screen:'stage-select',player:'big-antonio',cpu:'giovanni'}));
 it('selects stage then enters VS and fight',()=>{expect(vs()).toMatchObject({screen:'vs-screen',stage:'la-cucina'});expect(fight().screen).toBe('fight');});
 it('supports skip, rematch and menu',()=>{expect(transitionUiFlow(vs(),{type:'SKIP_VS'}).screen).toBe('fight');expect(transitionUiFlow(transitionUiFlow(fight(),{type:'ROUND_FINISHED'}),{type:'REMATCH'}).screen).toBe('vs-screen');expect(transitionUiFlow(fight(),{type:'MENU'})).toEqual(initialUiFlow);});
 it('supports controls and back navigation',()=>{const controls=transitionUiFlow(initialUiFlow,{type:'CONTROLS'});expect(controls.screen).toBe('controls');expect(transitionUiFlow(controls,{type:'MENU'})).toEqual(initialUiFlow);expect(transitionUiFlow(fighters(),{type:'BACK'}).screen).toBe('mode');expect(transitionUiFlow(stage(),{type:'BACK'}).screen).toBe('fighter-select');expect(transitionUiFlow(vs(),{type:'BACK'}).screen).toBe('stage-select');});
 it('ignores events that are invalid for a screen',()=>expect(transitionUiFlow(initialUiFlow,{type:'SKIP_VS'})).toEqual(initialUiFlow));
});
