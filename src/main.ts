import './style.css';
import {initializePhysics,Simulation,FixedClock,sameOfficial,type OfficialResult,ENGINE,DT} from './simulation';
import {RACERS,FINISH,type RacerId} from './track';
import {RaceView} from './view';
import {SoftwareView} from './software-view';
const app=document.querySelector<HTMLElement>('#app')!;
app.innerHTML=`
<header class="mast"><div class="brand"><div class="logo-ball">M</div><div><h1>MARBLE RACER</h1><p>THE LITTLE BIG LEAGUE</p></div></div><span class="badge">MILESTONE 01</span></header>
<div class="layout"><section class="arena">
<div id="stage" class="stage"></div>
<div class="hud-top"><div class="track-label"><span class="eyebrow">TRACK 01</span><strong>SUNSET SPEEDWAY</strong><span>88 M · 5 RACERS</span></div><div class="timer"><span id="stateLabel">READY</span><strong id="clock">00.00</strong></div></div>
<div id="countdown" class="countdown" hidden></div>
<div class="camera-controls"><button id="chase" class="cam active" aria-label="Chase camera">◉ Chase</button><button id="top" class="cam" aria-label="Top-down camera">▣ Top</button><button id="leader" class="cam active">♛ Leader</button></div>
<div class="progress"><div id="progressBar"></div></div>
<div class="racer-bar" id="racerBar"></div>
</section>
<aside class="scoreboard"><div class="section-title"><span>LIVE STANDINGS</span><span class="live"><i></i> LIVE</span></div><div id="standings"></div><div class="race-meta"><span>SEED <b id="seed"></b></span><span id="remaining">5 / 5 RACING</span></div></aside></div>
<footer class="actions"><button id="exit" class="button secondary">Exit</button><button id="skip" class="button secondary" disabled>Skip race »</button><button id="start" class="button primary">START RACE <span>▶</span></button></footer>
<div id="resultOverlay" class="overlay" hidden><div class="result-card"><div class="eyebrow">SUNSET SPEEDWAY · OFFICIAL RESULTS</div><h2 id="winnerTitle">FINISH LINE!</h2><p id="replayStatus"></p><div id="resultRows"></div><div class="result-seed" id="resultSeed"></div><div class="result-actions"><button class="button secondary" id="replay">↻ Replay</button><button class="button primary" id="newRace">NEW RACE ▶</button></div><button class="text-btn" id="return">Exit to ready screen</button></div></div>
<div id="exitOverlay" class="overlay" hidden><div class="result-card"><h2>RACE ENDED</h2><p>Race abandoned. No result recorded.</p><button class="button primary" id="exitNew">NEW RACE ▶</button></div></div>
`;
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const stage=$('stage');let view:RaceView|SoftwareView;let sim:Simulation;
const clock=new FixedClock();let state:'ready'|'countdown'|'racing'|'results'|'exited'='ready';
let countStart=0,last=0,displayTime=0,reference:OfficialResult|undefined,official:OfficialResult|undefined;
let seed=Number(new URLSearchParams(location.search).get('seed')||crypto.getRandomValues(new Uint32Array(1))[0])>>>0;
const racer=(id:RacerId)=>RACERS.find(r=>r.id===id)!;
const ball=(id:RacerId)=>`<i class="swatch" style="--ball:${racer(id).color}"></i>`;
const formatTime=(n:number)=>n.toFixed(2).padStart(5,'0');
function newRace(newSeed=crypto.getRandomValues(new Uint32Array(1))[0],ref?:OfficialResult){
 if(sim)sim.free();seed=newSeed;sim=new Simulation(seed);reference=ref;official=undefined;state='ready';clock.reset();displayTime=0;view.selected='leader';view.reset();
 $('resultOverlay').hidden=true;$('exitOverlay').hidden=true;$('countdown').hidden=true;$('seed').textContent=String(seed);
 $('start').textContent=ref?'START OFFICIAL REPLAY ▶':'START RACE ▶';($('start') as HTMLButtonElement).disabled=false;($('skip') as HTMLButtonElement).disabled=true;
 $('stateLabel').textContent=ref?'REPLAY READY':'READY';$('clock').textContent='00.00';$('progressBar').style.width='0%';update();
}
function select(id:RacerId|'leader'){view.selected=id;update();}
function update(){
 const rows=sim.standings();
 $('standings').innerHTML=rows.map(r=>`<button class="standing ${view.selected===r.id?'focused':''}" data-id="${r.id}"><span class="place ${r.place===1?'gold':''}">${r.place.toString().padStart(2,'0')}</span>${ball(r.id)}<span class="racer-name">${racer(r.id).name}${r.id==='player'?'<small> PLAYER</small>':''}</span><b>${r.finished?'✓ '+r.time.toFixed(2)+'s':r.place===1?'LEADER':'+'+r.gap.toFixed(1)+' m'}</b></button>`).join('');
 $('racerBar').innerHTML=RACERS.map(r=>{const s=rows.find(x=>x.id===r.id)!;return `<button class="racer-tap ${view.selected===r.id?'focused':''}" data-id="${r.id}">${ball(r.id)}<span>${r.name}</span><b>#${s.place}</b></button>`}).join('');
 $('leader').classList.toggle('active',view.selected==='leader');
 $('remaining').textContent=`${rows.filter(r=>!r.finished).length} / 5 RACING`;
 $('progressBar').style.width=Math.max(0,Math.min(100,rows[0].progress/FINISH*100))+'%';
}
function begin(){
 if(state!=='ready')return;state='countdown';countStart=performance.now();$('countdown').hidden=false;$('countdown').textContent='3';($('start') as HTMLButtonElement).disabled=true;($('skip') as HTMLButtonElement).disabled=false;$('stateLabel').textContent='STARTING';
}
function finish(){
 official=sim.official();state='results';$('countdown').hidden=true;$('stateLabel').textContent='FINAL';$('resultOverlay').hidden=false;$('start').textContent='FINISHED';($('skip') as HTMLButtonElement).disabled=true;
 const win=official.racers[0];$('winnerTitle').textContent=racer(win.id).name.toUpperCase()+' WINS!';
 $('replayStatus').textContent=reference?(sameOfficial(reference,official)?'✓ Official replay matched all recorded stats.':'⚠ Official replay did not match the saved result.'):'Official · deterministic race complete';
 $('resultRows').innerHTML='<div class="result-head"><span>PLACE / RACER</span><span>TIME</span><span>GAP</span><span>PTS</span></div>'+official.racers.map(r=>`<div class="result-row"><span><strong class="ordinal">${r.place}</strong> ${ball(r.id)} ${racer(r.id).name}${r.dnf?' · DNF':''}</span><b>${r.time.toFixed(2)}s</b><span>${r.place===1?'—':'+'+r.gap.toFixed(2)+'s'}</span><strong>${r.points}</strong></div>`).join('');
 $('resultSeed').textContent=`SEED ${official.seed} · ${ENGINE} · ${official.racers.reduce((s,r)=>s+r.unsticks,0)} unsticks`;
 try{localStorage.setItem('marble-racer.last-result',JSON.stringify(official));}catch{}
 update();
}
function skip(){if(state!=='racing'&&state!=='countdown')return;state='racing';sim.start();$('countdown').hidden=true;$('stateLabel').textContent='SIMULATING';setTimeout(()=>{if(state!=='racing')return;while(!sim.complete)sim.step();$('clock').textContent=formatTime(sim.ticks*DT);view.draw(sim,1);finish();},0);}
function frame(now:number){
 const dt=last?Math.max(0,(now-last)/1000):0;last=now;
 if(state==='countdown'){const elapsed=(now-countStart)/1000;if(elapsed<3){$('countdown').textContent=String(3-Math.floor(elapsed));}else{state='racing';sim.start();clock.reset();$('countdown').textContent='GO!';$('stateLabel').textContent=reference?'REPLAY':'RACING';setTimeout(()=>{$('countdown').hidden=true;},500);}}
 else if(state==='racing'){clock.advance(Math.min(dt,.25),()=>sim.step());$('clock').textContent=formatTime(sim.ticks*DT);displayTime+=dt;if(displayTime>.08){displayTime=0;update();}if(sim.complete)finish();}
 view.draw(sim,dt);requestAnimationFrame(frame);
}
async function boot(){
 try{await initializePhysics();try{view=new RaceView(stage);}catch{view=new SoftwareView(stage);}newRace(seed);
 $('start').onclick=begin;$('skip').onclick=skip;
 $('exit').onclick=()=>{if(state==='ready'){newRace();return;}if(state==='results'){newRace();return;}state='exited';$('countdown').hidden=true;$('exitOverlay').hidden=false;};
 $('exitNew').onclick=()=>newRace();$('newRace').onclick=() =>newRace();$('return').onclick=()=>newRace(seed);
 $('replay').onclick=()=>{if(official){newRace(official.seed,official);begin();}};
 $('leader').onclick=()=>select('leader');$('chase').onclick=()=>{view.mode='chase';view.reset();$('chase').classList.add('active');$('top').classList.remove('active');};
 $('top').onclick=()=>{view.mode='top';view.reset();$('top').classList.add('active');$('chase').classList.remove('active');};
 for(const id of ['racerBar','standings'])$(id).onclick=e=>{const el=(e.target as HTMLElement).closest<HTMLElement>('[data-id]');if(el)select(el.dataset.id as RacerId);};
 requestAnimationFrame(frame);
 }catch(e){stage.innerHTML='<div class="error">Unable to initialize the 3D race. Reload to try again.</div>';console.error(e);}
}
void boot();
