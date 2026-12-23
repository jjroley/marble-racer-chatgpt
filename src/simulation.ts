import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import {RACERS, RADIUS, FINISH, SECTIONS, OBSTACLES, pointAt, wedgeVertices, type RacerId} from './track';
import {randomFrom} from './random';
export const DT=1/120, CAP_TICKS=240*120;
export const ENGINE='sunset-v1/rapier-0.21.0';
export type Vec={x:number;y:number;z:number};
export type Quat=Vec&{w:number};
export interface RacerStats {id:RacerId; place:number; time:number; gap:number; points:number; unsticks:number; topSpeed:number; dnf:boolean}
export interface OfficialResult {seed:number;engine:string;track:'sunset-speedway';racers:RacerStats[];ticks:number}
export interface Marble {id:RacerId;body:RAPIER.RigidBody;place:number;finishTick:number;unsticks:number;progress:number;lastAdvance:number;topSpeed:number;startX:number;startZ:number}
let ready:Promise<void>|undefined;
export function initializePhysics(){return ready??=RAPIER.init();}
const rotation=(axis:Vec,angle:number):Quat=>{const s=Math.sin(angle/2);return {x:axis.x*s,y:axis.y*s,z:axis.z*s,w:Math.cos(angle/2)}};
export function fromZ(v:Vec):Quat{
 const len=Math.hypot(v.x,v.y,v.z),x=v.x/len,y=v.y/len,z=v.z/len,w=1+z,n=Math.hypot(-y,x,w);return {x:-y/n,y:x/n,z:0,w:w/n};
}
const origin=(x:number,y:number,z:number)=>({x,y,z});
export class Simulation {
 readonly world: RAPIER.World;
 readonly marbles: Marble[]=[];
 readonly seed:number;
 readonly spinnerBodies:{body:RAPIER.RigidBody;speed:number;phase:number}[]=[];
 ticks=0;started=false;complete=false;
 private result?:OfficialResult;
 constructor(seed:number){
  this.seed=seed>>>0;
  const rng=randomFrom(this.seed);
  this.world=new RAPIER.World({x:0,y:-32,z:0}); this.world.timestep=DT; this.world.maxCcdSubsteps=4;
  for(const s of SECTIONS){
   const z=(s.start+s.end)/2,y=(s.startY+s.endY)/2, dz=s.end-s.start,dy=s.endY-s.startY;
   const q=fromZ(origin(0,dy,dz));
   // Continuous sloping surfaces with a short overlap below the active surface at seam.
   const ground=RAPIER.ColliderDesc.trimesh(new Float32Array([
     -s.widthStart/2,s.startY,s.start, s.widthStart/2,s.startY,s.start,
     s.widthEnd/2,s.endY,s.end, -s.widthEnd/2,s.endY,s.end
   ]),new Uint32Array([0,2,1,0,3,2])).setFriction(.028).setRestitution(.03);
   this.world.createCollider(ground);
   for(const side of [-1,1]){
    const x0=side*(s.widthStart/2+.11),x1=side*(s.widthEnd/2+.11),v=origin(x1-x0,dy,dz);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(.12,.75,Math.hypot(v.x,v.y,v.z)/2+.13).setTranslation((x0+x1)/2,y+.68,z).setRotation(fromZ(v)).setFriction(.035).setRestitution(.42));
   }
  }
  for(const o of OBSTACLES){
   const y=pointAt(o.z).y;
   if(o.kind==='spinner'){
    const phase=rng()*Math.PI*2;
    const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(o.x,y+.43,o.z).setRotation(rotation(origin(0,1,0),phase)));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(o.width/2,o.height/2,o.depth/2).setRestitution(.55).setFriction(.03),body);
    this.spinnerBodies.push({body,speed:o.speed!,phase});
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(.43,.29).setTranslation(o.x,y+.43,o.z).setRestitution(.4));
   }else if(o.kind==='peg'){
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(o.height/2,o.width/2).setTranslation(o.x,y+o.height/2,o.z).setRestitution(.55).setFriction(.035));
   }else{
    const shape=o.kind==='wedge'?RAPIER.ColliderDesc.convexHull(wedgeVertices(o.width,o.height,o.depth))!:RAPIER.ColliderDesc.cuboid(o.width/2,o.height/2,o.depth/2);
    this.world.createCollider(shape.setTranslation(o.x,y+o.height/2,o.z).setRotation(rotation(origin(0,1,0),o.angle??0)).setRestitution(.5).setFriction(.035));
   }
  }
  const slots=[-2.4,-1.2,0,1.2,2.4];
  for(let i=slots.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}
  RACERS.forEach((r,i)=>{
   const x=slots[i],z=2+rng()*.16;
   const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,pointAt(z).y+RADIUS+.015,z).setCcdEnabled(true).setCanSleep(false).setLinearDamping(.025).setAngularDamping(.008));
   this.world.createCollider(RAPIER.ColliderDesc.ball(RADIUS).setDensity(1.3).setFriction(.045).setRestitution(.32),body);
   this.marbles.push({id:r.id,body,place:0,finishTick:0,unsticks:0,progress:z,lastAdvance:0,topSpeed:0,startX:x,startZ:z});
  });
 }
 start(){this.started=true;}
 step(){
  if(!this.started||this.complete)return;
  this.ticks++;
  for(const s of this.spinnerBodies){s.body.setNextKinematicRotation(rotation(origin(0,1,0),s.phase+s.speed*this.ticks*DT));}
  this.world.step();
  const arrived:Marble[]=[];
  for(const m of this.marbles){
   if(m.place)continue;
   const p=m.body.translation(),v=m.body.linvel();
   m.topSpeed=Math.max(m.topSpeed,Math.hypot(v.x,v.y,v.z));
   if(p.z>=FINISH){arrived.push(m);continue;}
   if(p.z>m.progress+.35){m.progress=p.z;m.lastAdvance=this.ticks;}
   if(this.ticks-m.lastAdvance>=9*120||p.y<pointAt(p.z).y-2||p.z<0){
    const z=Math.min(FINISH-.5,Math.max(2,m.progress+3)),width=pointAt(z).width;
    m.body.setTranslation(origin(Math.max(-width*.22,Math.min(width*.22,p.x)),pointAt(z).y+RADIUS+.12,z),true);
    m.body.setLinvel(origin(0,-.2,3),true);m.body.setAngvel(origin(0,0,0),true);
    m.unsticks++;m.progress=z;m.lastAdvance=this.ticks;
   }
  }
  arrived.sort((a,b)=>b.body.translation().z-a.body.translation().z||(a.id<b.id?-1:a.id>b.id?1:0));
  for(const m of arrived){
   m.place=this.marbles.filter(x=>x.place).length+1;m.finishTick=this.ticks;
   m.body.setEnabled(false);
   const z=93-(m.place-1)*.84;
   m.body.setTranslation(origin(0,pointAt(z).y+RADIUS,z),true);
  }
  if(this.marbles.every(m=>m.place)||this.ticks>=CAP_TICKS)this.complete=true;
 }
 standings(){
  const sorted=[...this.marbles].sort((a,b)=>a.place&&b.place?a.place-b.place:a.place?-1:b.place?1:b.body.translation().z-a.body.translation().z);
  const lead=sorted[0].place?FINISH:sorted[0].body.translation().z;
  return sorted.map((m,i)=>({id:m.id,place:i+1,gap:m.place?0:Math.max(0,lead-m.body.translation().z),progress:m.place?FINISH:m.body.translation().z,finished:!!m.place,time:m.finishTick*DT,unsticks:m.unsticks}));
 }
 official():OfficialResult{
  if(!this.complete)throw Error('Race still running');
  if(this.result)return this.result;
  const round=(n:number)=>Math.round(n*1000)/1000;
  const winner=this.marbles.find(m=>m.place===1)?.finishTick??this.ticks;
  this.result={seed:this.seed,engine:ENGINE,track:'sunset-speedway',ticks:this.ticks,racers:this.standings().map((s,i)=>{
   const m=this.marbles.find(m=>m.id===s.id)!; const t=m.finishTick||this.ticks;
   return {id:m.id,place:i+1,time:round(t*DT),gap:round((t-winner)*DT),points:m.place?[5,3,1,0,0][i]:0,unsticks:m.unsticks,topSpeed:round(m.topSpeed),dnf:!m.place};
  })};return this.result;
 }
 free(){this.world.free();}
}
export async function simulate(seed:number){await initializePhysics();const sim=new Simulation(seed);try{sim.start();while(!sim.complete)sim.step();return sim.official();}finally{sim.free();}}
export function sameOfficial(a:OfficialResult,b:OfficialResult){return JSON.stringify(a)===JSON.stringify(b);}
export class FixedClock{
 private remainder=0;
 advance(seconds:number,step:()=>void){this.remainder+=Math.max(0,seconds);let n=0;while(this.remainder+1e-10>=DT){this.remainder-=DT;step();n++;}return n;}
 reset(){this.remainder=0;}
}
