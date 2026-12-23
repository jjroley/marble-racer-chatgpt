import {PerspectiveCamera, Vector3} from 'three';
import {RACERS,SECTIONS,OBSTACLES,RADIUS,FINISH,pointAt,type RacerId} from './track';
import {Simulation} from './simulation';
type P=[number,number,number];
type Projected={x:number;y:number;depth:number};
type Draw={depth:number; paint:()=>void};
export class SoftwareView {
 mode:'chase'|'top'='chase';selected:RacerId|'leader'='leader';
 private canvas:HTMLCanvasElement;private ctx:CanvasRenderingContext2D;private camera=new PerspectiveCamera(54,1,.05,220);private first=true;private target=new Vector3();private width=1;private height=1;private draws:Draw[]=[];private forward=new Vector3();
 constructor(private host:HTMLElement){this.canvas=document.createElement('canvas');this.canvas.setAttribute('aria-label','Software rendered 3D marble race');this.ctx=this.canvas.getContext('2d')!;host.replaceChildren(this.canvas);new ResizeObserver(()=>this.resize()).observe(host);this.resize();}
 private resize(){const dpr=Math.min(devicePixelRatio,1.8);this.width=this.host.clientWidth||1;this.height=this.host.clientHeight||1;this.canvas.width=this.width*dpr;this.canvas.height=this.height*dpr;this.ctx.setTransform(dpr,0,0,dpr,0,0);this.canvas.style.width=this.width+'px';this.canvas.style.height=this.height+'px';this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix();}
 reset(){this.first=true;}
 private project(p:P):Projected|undefined{const v=new Vector3(...p);const dep=v.clone().sub(this.camera.position).dot(this.forward);if(dep<.05)return;v.project(this.camera);return {x:(.5+v.x/2)*this.width,y:(.5-v.y/2)*this.height,depth:dep};}
 private polygon(vertices:P[],fill:string,stroke?:string){const points=vertices.map(p=>this.project(p));if(points.some(p=>!p))return;const ps=points as Projected[];const depth=ps.reduce((s,p)=>s+p.depth,0)/ps.length;this.draws.push({depth,paint:()=>{const c=this.ctx;c.beginPath();for(let i=0;i<ps.length;i++)i?c.lineTo(ps[i].x,ps[i].y):c.moveTo(ps[i].x,ps[i].y);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.8;c.stroke();}}});}
 private sphere(p:P,r:number,color:string,label?:string){const v=this.project(p);if(!v)return;const rr=Math.max(2,r*this.height/(2*v.depth*Math.tan(this.camera.fov*Math.PI/360)));if(v.x<-rr||v.x>this.width+rr||v.y<-rr||v.y>this.height+rr)return;this.draws.push({depth:v.depth-.05,paint:()=>{const c=this.ctx;const g=c.createRadialGradient(v.x-rr*.35,v.y-rr*.4,rr*.08,v.x,v.y,rr*1.12);g.addColorStop(0,'#fffdf4');g.addColorStop(.24,color);g.addColorStop(.7,color);g.addColorStop(1,'#26324b');c.fillStyle=g;c.beginPath();c.arc(v.x,v.y,rr,0,Math.PI*2);c.fill();c.strokeStyle='#ffedcd';c.lineWidth=Math.max(1,rr*.16);c.beginPath();c.ellipse(v.x,v.y,rr*.92,rr*.35,-.52,0,Math.PI);c.stroke();if(label&&rr>4){c.font='700 '+Math.max(9,Math.min(14,rr*.95))+'px sans-serif';c.textAlign='center';const w=c.measureText(label).width+8;c.fillStyle='#19283de8';c.beginPath();c.roundRect(v.x-w/2,v.y-rr-17,w,15,4);c.fill();c.fillStyle='#fff';c.fillText(label,v.x,v.y-rr-6);}}});}
 private box(x:number,y:number,z:number,w:number,h:number,d:number,angle=0,color='#37b8bd'){const cos=Math.cos(angle),sin=Math.sin(angle);const p=(a:number,b:number,c:number):P=>[x+a*cos+c*sin,y+b,z-a*sin+c*cos];const a=p(-w/2,0,-d/2),b=p(w/2,0,-d/2),c=p(w/2,0,d/2),e=p(-w/2,0,d/2),A=p(-w/2,h,-d/2),B=p(w/2,h,-d/2),C=p(w/2,h,d/2),E=p(-w/2,h,d/2);for(const q of [[a,b,B,A],[b,c,C,B],[c,e,E,C],[e,a,A,E]])this.polygon(q,color,'#1b4c6860');this.polygon([A,B,C,E],'#80e3dd');}
 private background(){
 const c=this.ctx;const g=c.createLinearGradient(0,0,0,this.height);g.addColorStop(0,'#77c9f1');g.addColorStop(.68,'#b7e9ef');g.addColorStop(1,'#efd2a6');c.fillStyle=g;c.fillRect(0,0,this.width,this.height);
 const horizon=this.height*(this.mode==='top'?.18:.39);c.fillStyle='#dca887';c.beginPath();c.moveTo(0,horizon);for(let i=0;i<=12;i++)c.lineTo(i*this.width/12,horizon+(i%3===0?-38:i%3===1?10:-10));c.lineTo(this.width,this.height);c.lineTo(0,this.height);c.fill();
 c.fillStyle='#efca9b';c.fillRect(0,horizon+22,this.width,this.height);
 }
 draw(sim:Simulation,dt:number){
 const rows=sim.standings();const id=this.selected==='leader'?(rows.find(r=>!r.finished)?.id??rows[0].id):this.selected;const m=sim.marbles.find(m=>m.id===id)!;const p=m.body.translation(),top=this.mode==='top',narrow=this.camera.aspect<.8;
 const wanted=new Vector3(p.x*.31+(top?0:3.2),p.y+(top?(narrow?13.5:11):5.3),p.z-(top?1:(narrow?8.8:7.7)));const look=new Vector3(p.x*.65,p.y-.12,p.z+(top?1.8:2.1));if(this.first){this.camera.position.copy(wanted);this.target.copy(look);this.first=false;}else{const a=1-Math.exp(-Math.min(dt,.1)*5);this.camera.position.lerp(wanted,a);this.target.lerp(look,a);}
 this.camera.lookAt(this.target);this.camera.updateMatrixWorld();this.camera.getWorldDirection(this.forward);this.background();this.draws=[];
 for(const s of SECTIONS){for(let z=s.start;z<s.end;z+=.75){const z2=Math.min(z+.75,s.end),a=pointAt(z),b=pointAt(z2);if(Math.abs(z-p.z)>65)continue;const l=-a.width/2,r=a.width/2,l2=-b.width/2,r2=b.width/2;
 this.polygon([[l,a.y,z],[r,a.y,z],[r2,b.y,z2],[l2,b.y,z2]],Math.round(z*4)%2?'#fb7937':'#f77c39');
 if(Math.floor(z)%3===0&&z<76)this.polygon([[-.035,a.y+.018,z],[.035,a.y+.018,z],[.035,b.y+.018,z2],[-.035,b.y+.018,z2]],'#ffe0af');
 for(const side of [-1,1]){const x=side*a.width/2,x2=side*b.width/2;this.polygon([[x,a.y-.22,z],[x2,b.y-.22,z2],[x2,b.y,z2],[x,a.y,z]],'#aa431f');if(!(side===1&&!top&&Math.abs(z-p.z)<8))this.polygon([[x,a.y,z],[x2,b.y,z2],[x2,b.y+1.15,z2],[x,a.y+1.15,z]],'#da5429');this.polygon([[x-.10,a.y+1.15,z],[x+.10,a.y+1.15,z],[x2+.10,b.y+1.15,z2],[x2-.1,b.y+1.15,z2]],'#fff0c2');}
 }}
 for(const o of OBSTACLES){const y=pointAt(o.z).y;if(o.kind==='spinner'){const s=sim.spinnerBodies[0],angle=s.phase+s.speed*sim.ticks/120;this.box(o.x,y+.25,o.z,o.width,o.height,o.depth,angle);this.sphere([o.x,y+.7,o.z],.3,'#263251');}else if(o.kind==='peg'){this.box(o.x,y,o.z,o.width,o.height,o.depth);this.sphere([o.x,y+o.height,o.z],o.width/2,'#90e6d5');}else this.box(o.x,y,o.z,o.width,o.height,o.depth,o.angle??0,o.kind==='divider'?'#415272':'#36b4c3');}
 for(const z of [3,FINISH]){const y=pointAt(z).y,w=z===3?7.3:2.4;this.box(-w/2,y,z,.32,2.7,.32,0,'#263251');this.box(w/2,y,z,.32,2.7,.32,0,'#263251');this.box(0,y+2.55,z,w+.3,.5,.4,0,'#263251');const ps=this.project([0,y+2.78,z-.25]);if(ps)this.draws.push({depth:ps.depth-.6,paint:()=>{this.ctx.fillStyle='#fff2c4';this.ctx.font='800 '+Math.min(18,Math.max(9,180/ps.depth))+'px sans-serif';this.ctx.textAlign='center';this.ctx.fillText(z===3?'START':'FINISH',ps.x,ps.y);}});}
 if(!sim.started)this.box(0,pointAt(3).y+.15,3,6.7,.45,.16,0,'#263251');
 for(let i=0;i<5;i++){const m=sim.marbles.find(x=>x.place===i+1);this.sphere([.58,.65,93-i*.84],.11,m?RACERS.find(x=>x.id===m.id)!.color:'#636b79');}
 for(const marble of sim.marbles){const pos=marble.body.translation(),r=RACERS.find(x=>x.id===marble.id)!;this.sphere([pos.x,pos.y,pos.z],RADIUS,r.color,r.name.toUpperCase());}
 this.draws.sort((a,b)=>b.depth-a.depth);for(const d of this.draws)d.paint();
 }
}
