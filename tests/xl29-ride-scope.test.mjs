import assert from 'node:assert/strict';
import test from 'node:test';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
const scope='a'.repeat(64),other='b'.repeat(64);
const leg={from:'甲',to:'乙',line:{route:'eight',mode:'公交',name:'8 路'}};
const ride={...leg,key:'eight',scope,arrivalPhase:530,runAfterRide:true};
const trip={scope,legs:[leg],index:0,destination:{name:'市政厅',x:12,y:20}};
function memory(){
 const m=new Map();
 return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}
}
test('an old ride cannot be written under a newly selected character',()=>{
 const st=memory();assert.equal(persistBoardedRide(st,other,ride,trip),false);
 assert.equal(readBoardedRide(st,other),null)
});
for(const [name,patch] of Object.entries({character:{scope:other},index:{index:-1},fraction:{index:0.5},
 route:{legs:[{...leg,line:{...leg.line,route:'six'}}]},reversed:{legs:[{...leg,to:'甲',from:'乙'}]},
 destination:{destination:{name:'Test',x:null,y:2}},incomplete:{legs:[leg,null]}})){
 test('drop stale connector but retain verified ride intent: '+name,()=>{
  const st=memory();persistBoardedRide(st,scope,ride,{...trip,...patch});
  const key='xile.world63.bus-ride.v1:'+scope;
  const raw=JSON.parse(st.getItem(key));assert.equal(raw.autoTrip,null);
  st.setItem(key,JSON.stringify({...raw,autoTrip:{...trip,...patch}}));
  const saved=readBoardedRide(st,scope);assert.equal(saved.autoTrip,null);
  assert.equal(restoreBoardedRide(saved,scope).runAfterRide,true)
 })
}
test('retain the active segment after a through service changes key',()=>{
 const st=memory(),next={from:'乙',to:'丙',line:{...leg.line,route:'eight-2'}};
 const plan={...trip,index:1,legs:[leg,next]};
 persistBoardedRide(st,scope,{...ride,...next,key:'eight-2'},plan);
 const saved=readBoardedRide(st,scope);
 assert.equal(saved.autoTrip.index,1);assert.deepEqual(saved.autoTrip.legs,plan.legs)
});

test('retain at most 192 legs without losing an already accepted seat or vehicle proof',()=>{
 const st=memory(),key='xile.world63.bus-ride.v1:'+scope;
 const legs=Array.from({length:192},(_,i)=>i?{
  from:'s'+i,to:'s'+(i+1),line:{...leg.line,route:'route-'+i}
 }:leg);
 const accepted={...ride,vehicleId:'bus/17',cycle:32,routeGroundProof:{revision:8}};
 assert.equal(persistBoardedRide(st,scope,accepted,{...trip,legs}),true);
 assert.equal(readBoardedRide(st,scope).autoTrip.legs.length,192);
 const extra=[...legs,leg];
 assert.equal(persistBoardedRide(st,scope,accepted,{...trip,legs:extra}),true);
 const raw=JSON.parse(st.getItem(key));
 assert.equal(raw.autoTrip?.legs?.length??null,null);
 st.setItem(key,JSON.stringify({...raw,autoTrip:{...trip,legs:extra}}));
 const saved=readBoardedRide(st,scope);
 assert.equal(saved.autoTrip?.legs?.length??null,null);
 const restored=restoreBoardedRide(saved,scope);
 assert.equal(restored.key,ride.key);
 assert.equal(restored.vehicleId,accepted.vehicleId);
 assert.equal(restored.cycle,accepted.cycle);
 assert.deepEqual(restored.routeGroundProof,accepted.routeGroundProof);
});

test('a sparse plan is rejected before JSON serialization can turn gaps into null',()=>{
 const st=memory(),key='xile.world63.bus-ride.v1:'+scope;
 const legs=[leg];legs.length=2;
 assert.equal(persistBoardedRide(st,scope,ride,{...trip,legs}),true);
 assert.equal(JSON.parse(st.getItem(key)).autoTrip,null);
 assert.equal(restoreBoardedRide(readBoardedRide(st,scope),scope).runAfterRide,true);
});

test('only true enables a partial transfer or long final walk on read and write',()=>{
 const st=memory(),key='xile.world63.bus-ride.v1:'+scope;
 const malformed={...trip,partial:'false',longEgress:1};
 assert.equal(persistBoardedRide(st,scope,ride,malformed),true);
 const raw=JSON.parse(st.getItem(key));
 assert.equal(raw.autoTrip.partial,false);
 assert.equal(raw.autoTrip.longEgress,false);
 st.setItem(key,JSON.stringify({...raw,autoTrip:malformed}));
 const saved=readBoardedRide(st,scope);
 assert.equal(saved.autoTrip.partial,false);
 assert.equal(saved.autoTrip.longEgress,false);
 assert.equal(persistBoardedRide(st,scope,ride,{...trip,partial:true,longEgress:true}),true);
 assert.equal(readBoardedRide(st,scope).autoTrip.partial,true);
 assert.equal(readBoardedRide(st,scope).autoTrip.longEgress,true);
});
