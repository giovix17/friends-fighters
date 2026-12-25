export type StageId='la-cucina'|'piazza-delle-ancore';
export interface StageDefinition {id:StageId;name:string;available:boolean;background:string;fog:string;skyColor:string;ambient:number;keyLight:string;}
export const STAGES:Readonly<Record<StageId,StageDefinition>>={
 'la-cucina':{id:'la-cucina',name:'La Cucina',available:true,background:'#171a22',fog:'#171a22',skyColor:'#252b38',ambient:2.1,keyLight:'#ffe2bd'},
 'piazza-delle-ancore':{id:'piazza-delle-ancore',name:'Piazza delle Ancore',available:false,background:'#17232a',fog:'#17232a',skyColor:'#30495a',ambient:1.5,keyLight:'#c4ddff'}
};
export function getStage(id:StageId):StageDefinition {const item=STAGES[id];if(!item)throw new Error('Unknown stage: '+id);return item;}
