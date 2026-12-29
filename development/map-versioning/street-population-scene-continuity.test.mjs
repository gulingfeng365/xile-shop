import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createStreetPopulation,anonymousStreetFigureInViewport} from '../../site/city2d-rebuild-population.js';
import {mapFormat} from '../../site/city2d-map-contract.js';

// Synthetic isolated continuity fixture. No real residents, production reads or writes.
const pin={...mapFormat,revision:'fixture',manifestDigest:'1'.repeat(64)},topologyRevision=parseInt(pin.manifestDigest.slice(0,13),16);
const seal=1000000,district='YD-XL-XLC-YX',epochAt=1,epochId='fixture-ep',viewer='fixture-role',worldMs=seal+1000;
const modelId='anon-model-'+'a'.repeat(64),p=[0,0];
const createPacket=(mode='live-v1',scope=viewer)=>( {
 ok:true,source:'anonymous-current-street-scene-v1',mode,modelOnly:true,formalPresence:false,formalWrites:0,
 available:true,pin,viewerScope:scope,district,viewport:p,scope:{epochAt,epochId,topologyRevision,worldMs},
 sealSequence:1,sealAsOfWorldMs:seal,worldMs,rate:50,paused:false,samplingPolicy:'public-only-v1',reason:'ready',
 plans:[{source:'anonymous-current-sealed-street-plan-v1',mode,modelId,district,epochAt,epochId,topologyRevision,
 sealSequence:1,sealAsOfWorldMs:seal,formalPresence:false,formalResidence:false,formalAssignment:false,
 formalPurchase:false,interactable:false,solid:false,routeProof:'verified-public-walk-no-car-lane-v1',
 samplingPartition:'public-only-v1',direction:'outbound',intent:'shopping',startWorldMs:seal-20000,endWorldMs:seal+100000,
 destination:{venue:'isolated-shop',name:'隔离商铺',confirmedVisit:false},origin:{confirmedHome:false},pathPoints:[[0,0],[100,0]]}]
});
const settle=()=>Promise.resolve().then(()=>Promise.resolve());
function setup(enabled=true){
 let room='street',stamp=0,scope=viewer,calls=[],pending=[];
 const session={get scope(){return scope},pin,map:{view:()=>({pin,districtAt:()=>district})},
 scene:()=>room,world:{ground:()=>({clear:()=>true})},
 population:(mode,signal)=>{calls.push({mode,signal});return new Promise(resolve=>pending.push({resolve,mode,scope}))}};
 const pop=createStreetPopulation(session,{enabled,now:()=>stamp}),view={active:true,x:0,y:0,worldMs};
 return {pop,view,calls,step(t){stamp=t},room(r){room=r},scope(s){scope=s},reply(packet){const q=pending.shift();assert.ok(q);q.resolve(packet??createPacket(q.mode,q.scope));}};
}
test('same-door floor return performs a new read, never replays the former street packet',async()=>{
 const s=setup(),{pop,view,calls}=s;
 assert.equal(pop.sample(view).length,0);s.reply();await settle();
 assert.equal(pop.sample(view).length,1);pop.rendered(1);
 s.room('floor');let statuses=[];pop.watch(q=>statuses.push(q));
 pop.suspend();assert.equal(pop.snapshot().plans,0);assert.equal(pop.snapshot().shown,0);
 assert.equal(statuses.at(-1).fallback,false);assert.equal(pop.snapshot().mode,'live-v1');
 s.step(1000);s.room('street');assert.equal(pop.sample(view).length,0);
 assert.equal(calls.length,2);s.reply();await settle();assert.equal(pop.sample(view).length,1);
});
test('late response from previous scene cannot enter new street scope',async()=>{
 const s=setup(),{pop,view,calls}=s;
 pop.sample(view);s.room('metro');pop.suspend();assert.equal(calls[0].signal.aborted,true);
 s.room('street');s.step(10);pop.sample(view);assert.equal(calls.length,2);
 s.reply();await settle();assert.equal(pop.snapshot().plans,0);
 s.reply();await settle();assert.equal(pop.sample(view).length,1);
});
test('suspension idempotent, preserves off, historical and managed-disabled states',async()=>{
 const s=setup(),{pop,view,calls}=s;
 pop.setMode('historical-v1');pop.sample(view);s.reply();await settle();
 const before=pop.sample(view)[0];assert.ok(before);pop.suspend();pop.suspend();
 assert.equal(pop.snapshot().mode,'historical-v1');assert.equal(pop.ambient(),false);
 pop.sample(view);s.reply();await settle();assert.equal(pop.sample({...view,worldMs:worldMs+2000})[0].x,before.x);
 pop.setMode('off');pop.suspend();assert.equal(pop.snapshot().status,'off');assert.equal(pop.sample(view).length,0);
 assert.equal(calls.length,2);
 const disabled=setup(false);disabled.pop.suspend();assert.equal(disabled.pop.snapshot().status,'not-enabled');
});
test('repeated inactive frames do not notify, issue owner reads or restart a packet',async()=>{
 const s=setup(),{pop,view,calls}=s;
 let notices=0;pop.watch(()=>notices++);
 pop.sample(view);s.reply();await settle();assert.equal(pop.sample(view).length,1);
 pop.sample({active:false});const stopped=notices;
 for(let i=0;i<120;i++){s.step(30+i*16);pop.suspend();pop.sample({active:false})}
 assert.equal(notices,stopped);assert.equal(calls.length,1);
 assert.equal(pop.snapshot().plans,0);assert.equal(pop.sample(view).length,0);assert.equal(calls.length,2);
 s.reply();await settle();assert.equal(pop.sample(view).length,1);
});
test('wrong viewer, expired seal, outside owner viewport remain excluded',async()=>{
 const s=setup(),{pop,view}=s;
 pop.sample(view);s.reply(createPacket('live-v1','wrong'));await settle();
 assert.equal(pop.sample(view).length,0);s.step(13000);pop.sample(view);s.reply();await settle();
 assert.equal(pop.sample(view).length,1);assert.equal(pop.sample({...view,worldMs:seal+300001}).length,0);
 s.step(31000);pop.sample(view);s.step(31400);pop.sample(view);s.reply();await settle();
 assert.equal(pop.sample({...view,x:421}).length,0);
});
test('screen edge clips the standing figure on canvas rather than its centre point',()=>{
 const f=anonymousStreetFigureInViewport;
 for(const s of [0.5,1,2]){
  for(const [x,y] of [[-1,200],[401,200],[200,-1],[200,301]])assert.equal(f(x,y,400,300,s),true);
  for(const [x,y] of [[-70*s-1,200],[400+70*s+1,200],[200,-10*s-1],[200,300+80*s+1]])assert.equal(f(x,y,400,300,s),false);
 }
 assert.equal(f(NaN,20,400,300,1),false);
});
test('actual host hooks suspend before non-street render and delegate viewport envelope',()=>{
 const game=readFileSync(new URL('../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 const city=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 assert.match(game,/if\(mode!=='street'\)\{population\.suspend\(\);access/);
 assert.match(game,/if\(document\.hidden\)\{population\.suspend\(\);/);
 assert.match(game,/if\(!options\.onFoot\)\{[\s\S]*?if\(!options\.outdoor\)population\.suspend\(\);/);
 assert.match(game,/if\(type==='scene'\)retailModels\.clear\(\);/);
 assert.match(city,/if\(!population\.inViewport\(sx,sy,w,h,scale\)\)continue;\s*const historical=population\.historical/);
});