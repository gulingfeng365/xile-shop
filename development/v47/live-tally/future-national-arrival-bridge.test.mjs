
import assert from 'node:assert/strict';
import {createCertifiedFrontierBridge} from './future-national-arrival-bridge.mjs';
const stations=Array.from({length:1024},(_,i)=>'S'+i);
const cfg={checkIn:{lanes:1,serviceMs:20000},mark:{lanes:1,serviceMs:30000},deposit:{lanes:1,serviceMs:5000}};
const m=new Map(),e={id:'r1',planDigest:'pin',npcManifest:'sign',opensAtUtcMs:0,partCount:2};
const approved=async()=>({verified:true,id:'r1',planDigest:'pin',npcManifest:'sign',clock:'wall',opensAt:0,closesAt:60000,privateSeed:'fixture',optionIds:['yes','no'],stationKit:()=>cfg});
const model=async (r,p)=>({privateKey:r.id,optionId:'yes',willingnessBp:r.willing?10000:0,notifiedAt:0,freeAt:0,responseMs:0,travelMs:r.trip});
const b=createCertifiedFrontierBridge({readAuthorizedTurnout:approved,modelFrozenElector:model,storage:{put:async(k,v)=>m.set(k,v),has:async k=>m.has(k),readStation:async (k,s)=>{const x=m.get(k);return x&&{id:x.id,part:x.part,clock:x.clock,row:x.rows.find(r=>r.station===s)};}},stationIds:stations});
for(let part=0;part<2;part++){
 const phase=await b.openPart(e,part);
 await phase.accept({eligible:true,id:'p'+part,willing:true,trip:0},stations[8]);
 await phase.accept({eligible:true,id:'np'+part,willing:false,trip:0},stations[8]);
 const stage=phase.finish();
 await assert.rejects(b.commit('p'+part,stage,[{ordinal:9,registered:2}]),/coverage/);
 await b.commit('p'+part,stage,[{ordinal:8,registered:2}]);
}
assert.equal((await b.countStation(e,'S8',['p0','p1'],55000)).participation.cast,1);
assert.equal((await b.countStation(e,'S8',['p0','p1'],59000)).stationResult,null);
assert.equal((await b.countStation(e,'S8',['p0','p1'],60000)).stationResult.cast,1);
await assert.rejects(b.countStation(e,'S8',['p1','p0'],60000),/ordered/);
console.log('1024-station bridge, roster proof and distributed cutoff: OK');
