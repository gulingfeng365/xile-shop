import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {stageR1263SparsePopulationEntry} from './compose-r1263-sparse-local-model-admission.mjs';
// Pure original adapter acceptance decisions only. No game, DOM, network, or real identities.
function adapter(source){
 const chunk=source.slice(source.indexOf('const near='),source.indexOf('// Same conservative standing-figure')).replace(/^export /gm,'');
 const sameRevision=(a,b)=>a.revision===b.revision&&a.manifestDigest===b.manifestDigest&&a.minor===b.minor;
 return Function('sameRevision','sampleAnonymousCurrentStreetPlan','anonymousStreetFigureInViewport','anonymousStreetArtworkInViewport','anonymousStreetVisualContact','groupAnonymousStreetContact','paintAnonymousStreetContact',chunk+';return createStreetPopulation')(sameRevision,()=>null,()=>false,()=>false,()=>null,()=>null,()=>null);
}
async function sampleDecisions(create){
 let stamp=0,calls=0,scope='a'.repeat(64),district='D',pin={revision:'r',manifestDigest:'1'.repeat(64),minor:0};
 const packet={ok:true,available:true,viewerScope:scope,mode:'live-v1',surface:'street',source:'anonymous-current-street-scene-v1',formalWrites:0,formalPresence:false,modelOnly:true,district,viewport:[0,0],pin,rate:1.5,paused:false,scope:{epochId:'e',epochAt:1,worldMs:10000,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)},worldMs:10000,sealSequence:1,sealAsOfWorldMs:9999,plans:Array.from({length:8},(_,i)=>({modelId:'anon-model-'+String(i).repeat(64)})),reason:'verified-model-plans'};
 const session={scope,pin,scene:()=> 'street',map:{view:()=>({pin,districtAt:()=>district})},population:async()=>{calls++;return packet},world:{ground:()=>({clear:()=>true})}};
 const p=create(session,{now:()=>stamp,enabled:true}),sample=()=>p.sample({active:true,x:0,y:0,worldMs:10000});const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve()};
 sample();await flush();const observed=[];for(const n of [0,1,2,3,4,3,2,3,4,0,1]){p.rendered(n);observed.push([n,p.ambient()])}
 stamp=11000;sample();await flush();const afterIdentical=p.ambient();
 p.setMode('historical-v1');p.rendered(1);const historical=p.ambient();
 p.setMode('off');p.rendered(1);const off=p.ambient();
 p.setMode('live-v1');stamp+=20000;sample();await flush();p.rendered(1);p.suspend();const suspended=p.ambient();
 return {observed,afterIdentical,historical,off,suspended,calls};
}
test('actual source adapter old any-visible drain, new 0–2 low/3 hold/4+ drain',{skip:!process.env.XL_R1263_ENTRY},async()=>{
 const p=await stageR1263SparsePopulationEntry(readFileSync(process.env.XL_R1263_ENTRY,'utf8')),old=await sampleDecisions(adapter(p.originalPopulation)),next=await sampleDecisions(adapter(p.leaves['city2d-rebuild-population.js']));
 assert.deepEqual(old.observed.map(q=>q[1]),[true,false,false,false,false,false,false,false,false,true,false]);
 assert.deepEqual(next.observed.map(q=>q[1]),[true,true,true,true,false,false,true,true,false,true,true]);
 assert.equal(old.afterIdentical,false);assert.equal(next.afterIdentical,true);assert.equal(next.historical,false);assert.equal(next.off,false);assert.equal(next.suspended,false);assert.equal(next.calls,old.calls);
});
