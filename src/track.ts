export type Section = { start:number; end:number; widthStart:number; widthEnd:number; startY:number; endY:number; name:string };
export type Obstacle = {kind:'peg'|'spinner'|'wedge'|'divider'; x:number; z:number; width:number; depth:number; height:number; angle?:number; speed?:number};
export const RADIUS=.3;
const layout = [
  [0,14,7,9,16,13.4,'Launch chute'],
  [14,29,9,6.6,13.4,10.6,'Peg garden'],
  [29,43,6.6,8,10.6,8.35,'Spinner plaza'],
  [43,54,8,6,8.35,7.15,'Roller rise'],
  [54,61,6,6,7.15,5.15,'Drop ramp'],
  [61,76,6,6,5.15,2.4,'Split lane'],
  [76,88,6,0.88,2.4,.15,'Finish funnel'],
  [88,94,.88,.88,.15,.15,'Finish queue']
] as const;
export const SECTIONS: Section[]=layout.map(([start,end,widthStart,widthEnd,startY,endY,name])=>({start,end,widthStart,widthEnd,startY,endY,name}));
export const FINISH=88;
export const TRACK_LENGTH=94;
export const OBSTACLES: Obstacle[]=[
  {kind:'peg',x:-2.1,z:17,width:.48,depth:.48,height:.8},
  {kind:'peg',x:0,z:17.7,width:.48,depth:.48,height:.8},
  {kind:'peg',x:2.1,z:17,width:.48,depth:.48,height:.8},
  {kind:'peg',x:-1.1,z:22,width:.48,depth:.48,height:.8},
  {kind:'peg',x:1.2,z:23,width:.48,depth:.48,height:.8},
  {kind:'spinner',x:0,z:35,width:5.2,depth:.25,height:.36,speed:1.45},
  {kind:'wedge',x:-2.0,z:45,width:1.05,depth:2.1,height:.55,angle:-.38},
  {kind:'wedge',x:1.7,z:49,width:1.1,depth:2.3,height:.55,angle:.35},
  {kind:'divider',x:0,z:67,width:.28,depth:4.5,height:.65},
  {kind:'peg',x:-1.5,z:73,width:.48,depth:.48,height:.65},
  {kind:'peg',x:1.5,z:73,width:.48,depth:.48,height:.65}
];
export function sectionAt(z:number){return SECTIONS.find(s=>z>=s.start && z<=s.end) ?? (z<0?SECTIONS[0]:SECTIONS.at(-1)!);}
export function pointAt(z:number){const s=sectionAt(z),t=Math.max(0,Math.min(1,(z-s.start)/(s.end-s.start)));return {y:s.startY+t*(s.endY-s.startY),width:s.widthStart+t*(s.widthEnd-s.widthStart)};}
export function segments(){return SECTIONS.map(s=>({ ...s, slope:(s.endY-s.startY)/(s.end-s.start)}))}
export const RACERS = [
  {id:'player',name:'You',color:'#f9e6aa',number:1},
  {id:'ruby',name:'Ruby',color:'#e8344e',number:2},
  {id:'cobalt',name:'Cobalt',color:'#2f6fe8',number:3},
  {id:'lime',name:'Lime',color:'#4cc23a',number:4},
  {id:'amber',name:'Amber',color:'#f5a623',number:5}
] as const;
export type RacerId=typeof RACERS[number]['id'];

// Plan-view triangular deflector, a shared convex geometry for collisions and rendering.
export function wedgeVertices(width:number,height:number,depth:number){
 return new Float32Array([0,-height/2,-depth/2,-width/2,-height/2,depth/2,width/2,-height/2,depth/2,0,height/2,-depth/2,-width/2,height/2,depth/2,width/2,height/2,depth/2]);
}
export const WEDGE_INDICES=[0,1,2,3,5,4,0,3,4,0,4,1,0,2,5,0,5,3,1,4,5,1,5,2];
