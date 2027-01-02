import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gzipSync} from 'node:zlib';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const root=process.env.ROSTER_ROOT?pathToFileURL(resolve(process.env.ROSTER_ROOT)+'/').href:new URL('../offline-district-cycle/',import.meta.url).href;
const {openingRoster,child,senior,resting}=await import(new URL('national-roster.mjs',root));const {entryStatus}=await import(new URL('national-careers.mjs',root));const {planWorksites,routeFor}=await import(new URL('national-worksites.mjs',root));
import {verifyCurrentOpening} from './current-phase-opening-adapter.mjs';import {advancePhases} from './current-phase-owner.mjs';import {decodeDescriptor} from './current-phase-plan-cache.mjs';
const f=process.env.OPENING_FIXTURE,model=process.env.MODEL_FIXTURE,m=JSON.parse(readFileSync(f+'/manifest.json')),cat=JSON.parse(readFileSync(model+'/inputs/catalogue.json')),roster={openingRoster,child,senior,resting,entryStatus,planWorksites,routeFor};
let total=0,bytes=0,zbytes=0,maxLaneCpuMs=0,maxLaneWallMs=0;
for(const entry of [m.entries[0],m.entries.find(e=>e.bytes===4677978)]){const row=cat.rows.find(r=>r.district===entry.district),opts={manifest:m,entry,row,sourceBytes:readFileSync(model+'/inputs/districts/'+row.district+'.json'),compressed:readFileSync(f+'/'+entry.sha+'.gz'),roster,epoch:m.anchor[1],openingWorldMs:m.anchor[3]};
 const start=Date.now(),v=await verifyCurrentOpening(opts),loaded=Date.now()-start;
 for(const first of [0,65536,Math.floor((row.population-1)/65536)*65536]){
  const count=Math.min(65536,row.population-first),a=v.range(first,count),descriptor=v.descriptor(first,count),b=decodeDescriptor(descriptor,{...opts,first,count});
  assert.deepEqual(a.phase,b.phase);assert.equal(a.plan.first,b.plan.first);
  const wall=Date.now(),cpu=process.cpuUsage();advancePhases({plan:b.plan,previous:b.phase,from:m.anchor[3],through:m.anchor[3]+14400000,epoch:m.anchor[1]});const used=process.cpuUsage(cpu);maxLaneCpuMs=Math.max(maxLaneCpuMs,(used.user+used.system)/1000);maxLaneWallMs=Math.max(maxLaneWallMs,Date.now()-wall);

  let phaseA=a.phase,phaseB=b.phase;
  let phaseLong=a.phase;for(let block=0;block<6;block++){const from=m.anchor[3]+block*14400000,through=from+14400000,one=advancePhases({plan:b.plan,previous:phaseLong,from,through,epoch:m.anchor[1]});let phase=phaseLong,persons=new Array(one.personMs.length).fill(0),transitions=new Array(one.transitions.length).fill(0),pa=0,pc=0;
   for(let h=0;h<4;h++){const x=advancePhases({plan:a.plan,previous:phase,from:from+h*3600000,through:from+(h+1)*3600000,epoch:m.anchor[1]});phase=x.next;persons=persons.map((v,i)=>v+x.personMs[i]);transitions=transitions.map((v,i)=>v+x.transitions[i]);pa+=x.policyActivations;pc+=x.policyPhaseChanges}
   assert.deepEqual(one.next,phase);assert.deepEqual(one.personMs,persons);assert.deepEqual(one.transitions,transitions);assert.equal(one.policyActivations,pa);assert.equal(one.policyPhaseChanges,pc);phaseLong=one.next;
  }
  for(let hour=0;hour<24;hour++){const from=m.anchor[3]+hour*3600000,through=from+3600000,resA=advancePhases({plan:a.plan,previous:phaseA,from,through,epoch:m.anchor[1]}),resB=advancePhases({plan:b.plan,previous:phaseB,from,through,epoch:m.anchor[1]});
   assert.deepEqual(resA,resB);phaseA=resA.next;phaseB=resB.next}
  total+=count;bytes+=descriptor.length;zbytes+=gzipSync(descriptor).length;
 }
 console.log(JSON.stringify({district:row.district,pop:row.population,originalVerifiedReadAndRosterMs:loaded,total,bytes,zbytes}));
}
console.log(JSON.stringify({exactPersonPhasesAcross24Hours:total,personHours:total*24,rawBytes:bytes,gzipBytes:zbytes,ratio:bytes/zbytes,maxLaneCpuMs,maxLaneWallMs,maxFourLaneCpuModelEstimateMs:maxLaneCpuMs*4}));

