import * as T from 'three';
import {RACERS,SECTIONS,OBSTACLES,RADIUS,FINISH,pointAt,wedgeVertices,WEDGE_INDICES,type RacerId} from './track';
import {Simulation,fromZ} from './simulation';
import {randomFrom} from './random';
const material=(color:string|number,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function mesh(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;return a;}
const orange=material('#fb7937'),side=material('#d84b20'),cream=material('#fff3c6'),navy=material('#263251'),teal=material('#43c4c6');
export class RaceView{
 scene=new T.Scene();renderer:T.WebGLRenderer;camera=new T.PerspectiveCamera(54,1,.05,220);
 private objects=new Map<RacerId,T.Group>();private spinners:T.Mesh[]=[];private rails:T.Mesh[]=[];
 private lights:T.Mesh[]=[];private gate=new T.Group();private target=new T.Vector3(); private resize:ResizeObserver;
 mode:'chase'|'top'='chase';selected:RacerId|'leader'='leader';private look=new T.Vector3();private first=true;
 constructor(private host:HTMLElement){
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.2;
  host.append(this.renderer.domElement);this.scene.background=new T.Color('#81d7f0');this.scene.fog=new T.Fog('#a6e2f0',50,175);
  this.scene.add(new T.HemisphereLight('#fff8dc','#88b7d0',2.4));
  const sun=new T.DirectionalLight('#fff1cf',3.3);sun.position.set(-20,42,18);sun.target.position.set(0,7,44);this.scene.add(sun,sun.target);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-22,right:22,top:58,bottom:-45,near:.1,far:130});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0002;
  const ground=mesh(new T.PlaneGeometry(380,380),material('#d5b68f'),0,-3.3,40);ground.rotation.x=-Math.PI/2;this.scene.add(ground);
  this.buildScenery();this.buildTrack();this.buildMarbles();
  this.resize=new ResizeObserver(()=>this.size());this.resize.observe(host);this.size();
 }
 private size(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 private buildScenery(){
  const rng=randomFrom(8305);
  for(let i=0;i<35;i++){
   const x=(i%2===0?-1:1)*(14+rng()*38),z=-12+rng()*133,h=4+rng()*16;
   const hill=mesh(new T.ConeGeometry(5+rng()*11,h,5),material(i%3===0?'#d18b65':i%3===1?'#e4ad85':'#c6af8a'),x,-3+h/2,z);hill.rotation.y=rng()*6;this.scene.add(hill);
  }
  for(let i=0;i<24;i++){
   const x=(i%2===0?-1:1)*(9+rng()*12),z=5+rng()*95,h=3+rng()*4;
   const trunk=mesh(new T.CylinderGeometry(.13,.25,h,7),material('#af7952'),x,-3+h/2,z);this.scene.add(trunk);
   for(let j=0;j<6;j++){const leaf=mesh(new T.ConeGeometry(.68,2.4,4),material('#4d9d89'),x,-3+h,z);leaf.rotation.z=Math.PI/2.5;leaf.rotation.y=j*Math.PI/3;this.scene.add(leaf);}
  }
  for(let i=0;i<14;i++){const grp=new T.Group();grp.position.set((rng()-.5)*140,25+rng()*23,-20+rng()*170);for(let j=0;j<3;j++)grp.add(mesh(new T.SphereGeometry(3+j,12,8),material('#fffdf3'),j*3.1,Math.sin(j)*.7,0));this.scene.add(grp);}
 }
 private buildTrack(){
  for(const s of SECTIONS){
   const verts=new Float32Array([-s.widthStart/2,s.startY,s.start,s.widthStart/2,s.startY,s.start,s.widthEnd/2,s.endY,s.end,-s.widthEnd/2,s.endY,s.end]);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(verts,3));g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();this.scene.add(mesh(g,orange));
   const dz=s.end-s.start,dy=s.endY-s.startY,z=(s.start+s.end)/2,y=(s.startY+s.endY)/2;
   // Raised painted central dashed stripe.
   for(let p=s.start+.8;p<s.end-.2;p+=3){const q=pointAt(p);if(p<76){const dash=mesh(new T.BoxGeometry(.06,.018,1.3),cream,0,q.y+.013,p);dash.quaternion.copy(fromZ({x:0,y:dy,z:dz}));this.scene.add(dash);}}
   for(const sideSign of [-1,1]){
    const x0=sideSign*(s.widthStart/2+.11),x1=sideSign*(s.widthEnd/2+.11),v={x:x1-x0,y:dy,z:dz};const q=fromZ(v),len=Math.hypot(v.x,v.y,v.z);
    const rail=mesh(new T.BoxGeometry(.24,1.5,len+.12),material('#da4b23'),(x0+x1)/2,y+.68,z);rail.quaternion.copy(q);rail.material.transparent=true;this.rails.push(rail);this.scene.add(rail);
    const cap=mesh(new T.BoxGeometry(.31,.10,len+.14),cream,(x0+x1)/2,y+1.43,z);cap.quaternion.copy(q);this.scene.add(cap);
    const skirt=mesh(new T.BoxGeometry(.35,.38,len+.1),side,(x0+x1)/2,y-.23,z);skirt.quaternion.copy(q);this.scene.add(skirt);
   }
   for(let p=s.start+1;p<s.end;p+=6){const {y,width}=pointAt(p);for(const x of [-width*.35,width*.35]){const support=mesh(new T.BoxGeometry(.42,y+3.1,.42),navy,x,(y-3.1)/2,p);this.scene.add(support);}this.scene.add(mesh(new T.BoxGeometry(width+.2,.32,.5),navy,0,y-.55,p));}
  }
  for(const o of OBSTACLES){const y=pointAt(o.z).y;
   if(o.kind==='spinner'){
    const blade=mesh(new T.BoxGeometry(o.width,o.height,o.depth),teal,o.x,y+.43,o.z);this.spinners.push(blade);this.scene.add(blade);
    this.scene.add(mesh(new T.CylinderGeometry(.29,.29,.86,20),navy,o.x,y+.43,o.z));
    this.scene.add(mesh(new T.SphereGeometry(.32,16,12),cream,o.x,y+.86,o.z));
   }else if(o.kind==='peg'){
    this.scene.add(mesh(new T.CylinderGeometry(o.width/2,o.width/2,o.height,18),teal,o.x,y+o.height/2,o.z));
    this.scene.add(mesh(new T.CylinderGeometry(o.width/2+.025,o.width/2+.025,.11,18),cream,o.x,y+o.height+.025,o.z));
   }else{
    const shape=o.kind==='wedge'?new T.BufferGeometry():new T.BoxGeometry(o.width,o.height,o.depth);
    if(o.kind==='wedge'){shape.setAttribute('position',new T.BufferAttribute(wedgeVertices(o.width,o.height,o.depth),3));shape.setIndex(WEDGE_INDICES);shape.computeVertexNormals();}
    const b=mesh(shape,o.kind==='divider'?navy:teal,o.x,y+o.height/2,o.z);b.rotation.y=o.angle??0;this.scene.add(b);
    if(o.kind==='divider'){const c=mesh(new T.BoxGeometry(o.width*.77,.04,o.depth*.8),cream,o.x,y+o.height+.025,o.z);c.rotation.y=b.rotation.y;this.scene.add(c);}
   }
  }
  this.gate.position.set(0,pointAt(3).y+.5,3);
  this.gate.add(mesh(new T.BoxGeometry(6.7,.45,.16),navy));
  for(let x=-3;x<=3;x+=.6)this.gate.add(mesh(new T.BoxGeometry(.3,.42,.18),cream,x,0,0));
  this.scene.add(this.gate);
  this.arch(3,7.3,'START');this.arch(FINISH,2.4,'FINISH');
  for(let i=0;i<8;i++){const tile=mesh(new T.BoxGeometry(.11,.025,.5),i%2?navy:cream,-.385+i*.11,pointAt(FINISH).y+.018,FINISH);this.scene.add(tile);}
  for(let i=0;i<5;i++){const z=93-i*.84;const marker=mesh(new T.SphereGeometry(.11,12,10),material('#5c6371'),.58,.65,z);this.lights.push(marker);this.scene.add(marker);const plate=this.label(String(i+1),'#263251','#ffffff',128,128);plate.scale.set(.36,.36,1);plate.position.set(-.65,.85,z);this.scene.add(plate);}
 }
 private label(text:string,bg:string,fg:string,w=512,h=128){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.fillStyle=fg;ctx.font='900 '+Math.floor(h*.55)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,h/2);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:tex}));return sp;}
 private arch(z:number,w:number,name:string){const y=pointAt(z).y;for(const x of [-w/2,w/2])this.scene.add(mesh(new T.BoxGeometry(.32,2.8,.4),navy,x,y+1.4,z));this.scene.add(mesh(new T.BoxGeometry(w+.4,.65,.38),navy,0,y+2.7,z));const sign=this.label(name,'#263251','#fff2c4');sign.position.set(0,y+2.7,z-.25);sign.scale.set(w,.55,1);this.scene.add(sign);}
 private buildMarbles(){for(const r of RACERS){const g=new T.Group();const ball=mesh(new T.SphereGeometry(RADIUS,32,24),material(r.color,.22,.12));g.add(ball);const stripe=mesh(new T.TorusGeometry(RADIUS*.984,.034,8,36),material('#fff4d8',.34));stripe.rotation.x=.8;g.add(stripe);const label=this.label(r.name.toUpperCase(),'#263251','#ffffff',256,100);label.scale.set(.9,.35,1);label.position.y=.65;const wrap=new T.Group();wrap.add(g,label);this.scene.add(wrap);this.objects.set(r.id,wrap);}}
 reset(){this.first=true;}
 draw(sim:Simulation,dt:number){
  for(const m of sim.marbles){const group=this.objects.get(m.id)!;group.position.copy(m.body.translation());group.children[0].quaternion.copy(m.body.rotation());}
  sim.spinnerBodies.forEach((s,i)=>this.spinners[i].quaternion.copy(s.body.rotation()));
  this.gate.position.y=pointAt(3).y+.5+(sim.started?3:0);
  for(let i=0;i<5;i++){const m=sim.marbles.find(m=>m.place===i+1),mat=this.lights[i].material as T.MeshStandardMaterial;mat.color.set(m?RACERS.find(r=>r.id===m.id)!.color:'#5c6371');mat.emissive.copy(mat.color);mat.emissiveIntensity=m?1:.04;}
  const rows=sim.standings();const id=this.selected==='leader'?(rows.find(r=>!r.finished)?.id??rows[0].id):this.selected;
  const m=sim.marbles.find(m=>m.id===id)!;const p=m.body.translation();const top=this.mode==='top';
  const narrow=this.camera.aspect<.8;const wanted=new T.Vector3(p.x*.31+(top?0:3.2),p.y+(top?(narrow?13.5:11):5.3),p.z-(top?1:(narrow?8.8:7.7)));this.look.set(p.x*.65,p.y-.12,p.z+(top?1.8:2.1));
  if(this.first){this.camera.position.copy(wanted);this.target.copy(this.look);this.first=false;}else{const a=1-Math.exp(-Math.min(dt,.1)*5);this.camera.position.lerp(wanted,a);this.target.lerp(this.look,a);}
  this.camera.lookAt(this.target);
  for(const rail of this.rails){const material=rail.material as T.MeshStandardMaterial;material.opacity=!top&&rail.position.x>0&&Math.abs(rail.position.z-p.z)<8?.32:1;}
  this.renderer.render(this.scene,this.camera);
 }
}
