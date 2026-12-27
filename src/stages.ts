export type StageId='la-cucina'|'piazza-delle-ancore'|'dop'|'prenditempo';
export interface StageDefinition {id:StageId;name:string;available:boolean;background:string;fog:string;skyColor:string;ambient:number;keyLight:string;subtitle:string;preview:string;}
export const STAGES:Readonly<Record<StageId,StageDefinition>>={
 'la-cucina':{id:'la-cucina',name:'La Cucina',available:true,background:'#171a22',fog:'#171a22',skyColor:'#252b38',ambient:2.1,keyLight:'#ffe2bd',subtitle:'ARENA · INTERNO',preview:'/assets/stages/la-cucina/preview.svg'},
 'piazza-delle-ancore':{id:'piazza-delle-ancore',name:'Piazza delle Ancore',available:true,background:'#57514d',fog:'#17232a',skyColor:'#30495a',ambient:1.5,keyLight:'#c4ddff',subtitle:'LUNGOMARE · TRAMONTO',preview:'/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp'},
 'dop':{id:'dop',name:'DOP',available:true,background:'#38a4f4',fog:'#d8cabb',skyColor:'#38a4f4',ambient:2.2,keyLight:'#ffedd0',subtitle:'PIAZZA · SEME D’ARANCIO',preview:'/assets/stages/dop/dop-bg.webp'},
 'prenditempo':{id:'prenditempo',name:'Prenditempo',available:true,background:'#867972',fog:'#c9bfc0',skyColor:'#8fc4ee',ambient:2.2,keyLight:'#ffedd0',subtitle:'VIA LONGO · GIORNO',preview:'/assets/stages/prenditempo/prenditempo-bg.webp'}
};
export function getStage(id:StageId):StageDefinition {const item=STAGES[id];if(!item)throw new Error('Unknown stage: '+id);return item;}
