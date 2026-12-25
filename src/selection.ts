import { getFighter,type CharacterId } from './roster';
import { getStage,type StageId } from './stages';
export type FighterSlot='player'|'cpu';
export interface SelectionState {player:CharacterId;cpu:CharacterId;stage:StageId;}
export const initialSelection:SelectionState={player:'giovanni',cpu:'big-antonio',stage:'la-cucina'};
export function selectFighter(state:SelectionState,slot:FighterSlot,id:CharacterId):SelectionState {if(!getFighter(id).available)throw new Error('Fighter unavailable: '+id);return {...state,[slot]:id};}
export function selectStage(state:SelectionState,id:StageId):SelectionState {if(!getStage(id).available)throw new Error('Stage unavailable: '+id);return {...state,stage:id};}
