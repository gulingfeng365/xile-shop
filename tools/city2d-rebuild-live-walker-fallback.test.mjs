import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../site/city2d-map-contract.js';
import {createStreetPopulation,streetPopulationText} from '../site/city2d-rebuild-population.js';
const pin={...mapFormat,revision:'test-rebuilt',manifestDigest:'1'.repeat(64)};
const district='D',scope='viewer',epochAt=1000,sealAsOfWorldMs=2000000;
const topologyRevision=parseInt(pin.manifestDigest.slice(0,13),16);
const plan=mode=>({source:'anonymous-current-sealed-street-plan-v1',modelId:'anon-model-'+'2'.repeat(64),mode,district,
 epochId:'e',epochAt,topologyRevision,sealSequence:1,sealAsOfWorldMs,formalPresence:false,formalResidence:false,
 formalAssignment:false,formalPurchase:false,interactable:false,solid:false,routeProof:'verified-public-walk-no-car-lane-v1',
 samplingPartition:'public-only-v1',direction:'outbound',intent:'shopping',startWorldMs:1900000,endWorldMs:2300000,
 destination:{confirmedVisit:false,venue:'shop',name:'商店'},origin:{confirmedHome:false},pathPoints:[[0,0],[120,0]],city:'C'});
const response=(mode,plans=[],available=true)=>({ok:true,available,reason:available?'verified':'sealed-model-stale',
 viewerScope:scope,mode,pin,source:'anonymous-current-street-scene-v1',formalWrites:0,formalPresence:false,modelOnly:true,
 district,viewport:[0,0],scope:{epochId:'e',epochAt,topologyRevision},worldMs:sealAsOfWorldMs,sealAsOfWorldMs,sealSequence:1,
 samplingPolicy:'public-only-v1',plans});
const drain=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(make,enabled=true){
 let stamp=0,worldMs=sealAsOfWorldMs,active=true;
 const session={scope,pin,map:{view:()=>({pin,districtAt:()=>district})},world:{ground:()=>({clear:()=>true})},scene:()=>'street',
  population:async(mode,signal)=>make(mode,signal)};
 const population=createStreetPopulation(session,{now:()=>stamp,enabled});
 return {population,sample:()=>population.sample({active,x:0,y:0,worldMs}),setTime:t=>{worldMs=t},setStamp:t=>{stamp=t},
  hide:()=>{active=false}};
}
test('official stale or unavailable live projection must not disable the existing local walking layer',async()=>{
 const f=fixture(mode=>response(mode,[],false));const p=f.population;
 f.sample();await drain();
 assert.equal(p.snapshot().status,'sealed-model-stale');
 assert.equal(p.ambient(),true);
 assert.equal(p.snapshot().fallback,true);
 assert.match(streetPopulationText(p.snapshot()),/街区步行模型.*非正式/);
 assert.deepEqual(f.sample(),[]);
 p.close();
});
test('a verified but empty local plan list can use local walkers while awaiting real routes',async()=>{
 const f=fixture(mode=>response(mode,[]));f.sample();await drain();
 assert.equal(f.population.ambient(),true);
 assert.equal(f.population.snapshot().fallback,true);
 f.population.close();
});
test('positive verified live plan moves along its path without the ambient layer',async()=>{
 const f=fixture(mode=>response(mode,[plan(mode)])),p=f.population;f.sample();await drain();
 const a=f.sample()[0];f.setTime(sealAsOfWorldMs+1000);const b=f.sample()[0];
 assert.equal(p.ambient(),false);assert.equal(a.formalPresence,false);assert.ok(b.x>a.x);
 f.setTime(sealAsOfWorldMs+300001);assert.deepEqual(f.sample(),[]);assert.equal(p.ambient(),true);p.close();
});
test('off, historical and invisible modes never activate official visual fallback',async()=>{
 const f=fixture(mode=>response(mode,[],false)),p=f.population;
 f.sample();await drain();p.setMode('off');f.sample();assert.equal(p.ambient(),false);
 p.setMode('historical-v1');f.sample();await drain();assert.equal(p.ambient(),false);
 p.setMode('live-v1');f.sample();await drain();f.hide();f.sample();assert.equal(p.ambient(),false);p.close();
});
test('expiry of the live packet is explicit and cannot show stale projected actors',async()=>{
 const f=fixture(mode=>response(mode,[plan(mode)])),p=f.population;f.sample();await drain();
 f.setStamp(15001);assert.deepEqual(f.sample(),[]);assert.equal(p.ambient(),true);
 p.close();
});

import {coreJ} from '../site/city2d-grid.js';
import {streetRect,layoutBlock,contains} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {createRebuildWalkers} from '../site/city2d-rebuild-walkers.js';
test('fallback actually emits moving door-to-door visual walkers on a measured block',async()=>{
 const i=334,j=coreJ-1,lot=(id,retail=false)=>({id,name:'新街 '+id,district:'D',
  spec:{frontage:270,depth:240,type:retail?'shop':'lowrise',use:retail?'retail':'residential',
   kind:retail?'service':'housing'}});
 const block={...layoutBlock(streetRect(i,j,2,2),true,[lot('A'),lot('B',true)],[lot('C'),lot('D')]),i,j,nx:2,ny:2};
 const ground=streetGround({at:(...p)=>contains(block.envelope,...p)?block:null,around:()=>[block]});
 const tile={rebuild:{blocks:[block],bounds:block.envelope}};
 const visual=createRebuildWalkers({ground});
 const f=fixture(mode=>response(mode,[],false));f.sample();await drain();
 let prior=new Map(),moving=0;
 for(let ms=0;ms<360000;ms+=100){
  const people=f.population.ambient()?visual.sample(tile,ms,Math.floor((ms+576000)%1728000/72000)):[];
  for(const person of people){
   const last=prior.get(person.id);
   assert.equal(person.formalPresence,false);assert.equal(person.modelOnly,true);
   assert.ok(person.originDoor&&person.destinationDoor&&person.originDoor!==person.destinationDoor);
   if(last&&Math.hypot(person.x-last.x,person.y-last.y)>0)moving++;
  }
  prior=new Map(people.map(person=>[person.id,person]));
 }
 assert.ok(moving>100);f.population.close();
});
