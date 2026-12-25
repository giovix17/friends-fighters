import {describe,it,expect} from 'vitest';
import {ROSTER,getFighter} from './roster';
import {STAGES,getStage} from './stages';
import {initialSelection,selectFighter,selectStage} from './selection';
describe('roster registry',()=>{it('has two selectable fighters and Albi-Sani reserved',()=>{expect(ROSTER.giovanni.available).toBe(true);expect(ROSTER['big-antonio'].available).toBe(true);expect(ROSTER['albi-sani'].available).toBe(false);});it('rejects unavailable fighters',()=>expect(()=>selectFighter(initialSelection,'player','albi-sani')).toThrow());});
describe('stage registry',()=>{it('has La Cucina available and Piazza reserved',()=>{expect(STAGES['la-cucina'].available).toBe(true);expect(STAGES['piazza-delle-ancore'].available).toBe(false);expect(getStage('la-cucina').name).toBe('La Cucina');});it('rejects unavailable stages',()=>expect(()=>selectStage(initialSelection,'piazza-delle-ancore')).toThrow());});
describe('player/cpu selection state',()=>{it('changes player and CPU fighter data independently',()=>{const p=selectFighter(initialSelection,'player','big-antonio');expect(getFighter(p.player).stats.power).toBe(10);expect(p.cpu).toBe('big-antonio');const c=selectFighter(p,'cpu','giovanni');expect(getFighter(c.cpu).stats.speed).toBe(9);expect(c.player).toBe('big-antonio');});});
