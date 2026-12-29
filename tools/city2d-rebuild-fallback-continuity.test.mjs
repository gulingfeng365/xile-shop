import test from 'node:test';
import assert from 'node:assert/strict';
import {coreJ} from '../site/city2d-grid.js';
import {streetRect,layoutBlock,contains} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {createRebuildWalkers} from '../site/city2d-rebuild-walkers.js';
import {createStreetPopulation} from '../site/city2d-rebuild-population.js';
import {mapFormat} from '../site/city2d-map-contract.js';
const hour=ms=>Math.floor((ms+576000)%1728000/72000);
function measured(){
 const i=334,j=coreJ-1;
 const lot=(id,retail=false)=>({id,name:'测试门 '+id,district:'D',spec:{frontage:270,depth:240,
   type:retail?'shop':'lowrise',use:retail?'retail':'residential',kind:retail?'service':'housing'}});
 const block={...layoutBlock(streetRect(i,j,2,2),true,[lot('A'),lot('B',true)],[lot('C'),lot('D')]),i,j,nx:2,ny:2};
 const ground=streetGround({at:(...p)=>contains(block.envelope,...p)?block:null,around:()=>[block]});
 const tile={rebuild:{blocks:[block],bounds:block.envelope}};
 const [x,y,w,h]=block.envelope;
 const halves=[0,1].map(k=>({rebuild:{blocks:[{...block}],bounds:[x+k*w/2,y,w/2,h]}}));
 const wkr=createRebuildWalkers({ground});
 return {sample:(ms,mode,t=tile)=>wkr.sample(t,ms,hour(ms),1,mode),halves};
}
function midWalk(f){
 for(let t=0;t<120000;t+=100){
  const people=f.sample(t,'start');
  if(people.some(p=>p.progress>.1&&p.progress<.65))return {people,t};
 }
 throw Error('fixture has no measured walk');
}
test('valid sealed activity entering scope drains just the same fallback IDs to their doors, including across recreated tile seams',()=>{
 const f=measured(),{people,t}=midWalk(f),retained=new Map(people.map(p=>[p.id,p]));
 const closed=new Set();let marched=0;
 for(let u=t+20;u<=t+180000;u+=20){
  const parts=f.halves.flatMap(tile=>f.sample(u,'drain',tile));
  assert.equal(new Set(parts.map(p=>p.id)).size,parts.length);
  for(const p of parts){
   const prev=retained.get(p.id);assert.ok(prev&&!closed.has(p.id));
   assert.ok(p.progress>prev.progress);assert.equal(p.destinationDoor,prev.destinationDoor);
   assert.equal(p.formalPresence,false);assert.equal(p.actualDuty,false);
   if(Math.hypot(prev.x-p.x,prev.y-p.y)>0)marched++;
   retained.set(p.id,p);
  }
  for(const [id,last] of retained)if(!parts.some(p=>p.id===id)&&!closed.has(id)){
   assert.ok(Math.hypot(last.x-last.door[0],last.y-last.door[1])<1,
    'last visible sample must be within one map unit of the measured destination door');
   closed.add(id);
  }
 }
 assert.equal(closed.size,people.length);assert.ok(marched>100);
});
test('resuming fallback admits only new departures; explicit off clears, and clock rollback cannot resurrect retained walkers',()=>{
 const f=measured(),{t}=midWalk(f);
 f.sample(t+1,'drain');f.sample(t+180000,'drain');
 assert.deepEqual(f.sample(t+180010,'start'),[]);
 let seen=new Set();
 for(let u=t+180030;u<t+270000;u+=20){
  for(const p of f.sample(u,'start'))if(!seen.has(p.id)){
   assert.ok(p.progress<.005,'new departure cannot materialize halfway down the street');seen.add(p.id);
  }
 }
 assert.ok(seen.size>0);assert.deepEqual(f.sample(t+270000,'off'),[]);
 assert.deepEqual(f.sample(t+270001,'drain'),[]);
 f.sample(t+275000,'start');assert.deepEqual(f.sample(t-1,'drain'),[]);
});
test('official fallback -> accepted projection -> historical/off uses immediate hard mode boundaries',async()=>{
 const f=measured(),{t,people}=midWalk(f);
 const pin={...mapFormat,revision:'r',manifestDigest:'1'.repeat(64)},ms=2000000;
 const session={scope:'test',pin,scene:()=>'street',map:{view:()=>({pin,districtAt:()=>'D'})},
 world:{ground:()=>({clear:()=>true})},population:async mode=>({ok:true,available:true,reason:'verified',
 viewerScope:'test',mode,pin,source:'anonymous-current-street-scene-v1',formalWrites:0,formalPresence:false,
 modelOnly:true,district:'D',viewport:[0,0],scope:{epochId:'e',epochAt:0,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)},
 sealSequence:1,sealAsOfWorldMs:ms,worldMs:ms,samplingPolicy:'public-only-v1',
 plans:[{source:'anonymous-current-sealed-street-plan-v1',modelId:'anon-model-'+'a'.repeat(64),mode,district:'D',
 epochId:'e',epochAt:0,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16),sealSequence:1,sealAsOfWorldMs:ms,
 formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,interactable:false,solid:false,
 routeProof:'verified-public-walk-no-car-lane-v1',samplingPartition:'public-only-v1',direction:'outbound',intent:'shopping',
 startWorldMs:ms-5000,endWorldMs:ms+10000,destination:{venue:'shop',name:'商店',confirmedVisit:false},
 origin:{confirmedHome:false},pathPoints:[[0,0],[80,0]],city:'C'}]})};
 const p=createStreetPopulation(session,{now:()=>0});
 const mode=()=>p.ambient()?'start':p.snapshot().mode==='live-v1'&&p.snapshot().plans>0?'drain':'off';
 p.sample({active:true,x:0,y:0,worldMs:ms});assert.equal(mode(),'start');
 await new Promise(r=>setImmediate(r));
 assert.equal(p.sample({active:true,x:0,y:0,worldMs:ms}).length,1);
 assert.equal(mode(),'drain');
 assert.deepEqual(f.sample(t+1,mode()).map(x=>x.id),people.map(x=>x.id));
 for(const v of ['historical-v1','off']){p.setMode(v);assert.equal(mode(),'off');assert.deepEqual(f.sample(t+2,mode()),[])}
 p.close();
});