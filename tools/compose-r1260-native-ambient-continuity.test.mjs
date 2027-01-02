import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{composeR1260NativeAmbientContinuity,composeR1260NativeAmbientContinuityEntry,plans}from'./compose-r1260-native-ambient-continuity.mjs';
const root=process.env.R1260_ACTUAL_MODULE_DIR,sha=x=>createHash('sha256').update(x).digest('hex');
const helper=plans.ambient.edits.find(e=>e.label.startsWith('original native tile')).after.split('export const ordinaryRoadClosureContract=1;')[0];
const api=({road=true,dry=true,hull=true}={})=>Function('road','dry','hull',`const ordinaryRebuildRoad=()=>road,dryAmbientStreet=()=>dry,clearDriveHull=()=>hull;${helper}\nreturn {nativeAmbientWitness,nativeAmbientWitnessState,nativeAmbientComplete}`)(road,dry,hull);
const body={x:300,y:200,c:1,s:0,halfLength:45,halfWidth:18},pin={manifestDigest:'a'.repeat(64)},area={},retained={x:0,y:0,dy:0};
const bound=(tile=retained)=>({at:()=>tile});
const scope=(area0=area,pin0=pin,covers=()=>true)=>({area:area0,pin:pin0,covers});
test('actual original source and signed loaded coverage seam, no changed player/route data',{skip:!root},()=>{
 const a=readFileSync(root+'/original-city2d-ambient-motion.js','utf8'),c=readFileSync(root+'/r1260-current-city2d-leaf.mjs','utf8'),w=readFileSync(root+'/r1260-live-city2d-rebuild-world.js','utf8');
 assert.equal(sha(composeR1260NativeAmbientContinuity('ambient',a)),plans.ambient.candidate);assert.equal(sha(composeR1260NativeAmbientContinuity('city',c)),plans.city.candidate);
 assert.ok(w.includes('world.crosstownGroundScope=()=>{'));assert.ok(w.includes('ownerArea!==area||!sameRevision(pin,map.pin())'));assert.ok(w.includes('!ownerArea.districts.has(district.id)'));assert.ok(w.includes('ground.nativeRoadTile(native.at(x,y),i,j)'));
 const cc=composeR1260NativeAmbientContinuity('city',c),v=cc.slice(cc.indexOf('const v=paintVehicles[i]'),cc.indexOf('if(busFrame)busVisualContinuity.remember'));assert.ok(v.includes('v.visualOnly===true'));assert.ok(/if\(!visualOnly\)\{[\s\S]*?addRoadBody\(v,true\)/.test(v));assert.ok(v.includes('focus:!visualOnly&&v.driver'));assert.ok(!plans.city.edits.some(e=>e.before.includes('setCar(')));
});
test('a genuinely covered retained native road need not have rebuild field; memo stays exact within actual area',()=>{
 let calls=0;const p=api(),s=scope(area,pin,()=>{calls++;return true}),m=new Map(),world=bound(),v=p.nativeAmbientWitness(world,body,s,m);assert.ok(v.complete);assert.equal(calls,1);assert.ok(p.nativeAmbientComplete(world,{...body,x:301},s,m));assert.equal(calls,1);assert.equal(p.nativeAmbientWitnessState(world,{body,car:{route:'h1/1/1'},nativeWitness:v},s,m).kind,'same');assert.equal(calls,1);
});
test('unloaded native owner or unproved fallback cannot become current solid',()=>{
 const p=api(),world=bound(),v=p.nativeAmbientWitness(world,body,scope(),new Map()),entry={body,car:{route:'h1/1/1'},nativeWitness:v};assert.equal(p.nativeAmbientWitnessState(world,entry,scope(null),new Map()).kind,'unknown');assert.equal(p.nativeAmbientWitnessState(world,entry,scope({},pin,()=>false),new Map()).kind,'unknown');assert.equal(p.nativeAmbientComplete(world,body,scope({},pin,()=>false),new Map()),false);assert.equal(p.nativeAmbientWitnessState(world,entry,scope(null,{manifestDigest:'b'.repeat(64)}),new Map()).kind,'invalid');
});
test('changed signed tile only retains exact original pose if actual road/hull revalidate',()=>{
 const p=api(),v=p.nativeAmbientWitness(bound(),body,scope(),new Map()),entry={body,car:{route:'h1/1/1'},nativeWitness:v},world=bound({...retained,rebuild:{}});
 const next=p.nativeAmbientWitnessState(world,entry,scope({}),new Map());assert.equal(next.kind,'verified');assert.equal(next.witness.points[0][0],body.x);assert.equal(api({hull:false}).nativeAmbientWitnessState(world,entry,scope({}),new Map()).kind,'invalid');
});
test('current whole hull district proof and fallback exceptions fail closed without synthetic poses',()=>{
 const p=api(),cross={...body,x:830},world={at:x=>x<840?retained:null};assert.equal(p.nativeAmbientComplete(world,cross,scope(),new Map()),false);assert.equal(p.nativeAmbientComplete(bound(),body,scope(area,pin,()=>{throw Error('missing map')}),new Map()),false);assert.equal(p.nativeAmbientComplete(bound(),body,null,new Map()),true); // unchanged non-native world
});

test('full packed actual candidate and two current import edges inverse; prior V4 source anchors remain separate',{skip:!root},()=>{
 const original=readFileSync(root+'/r1260-current-modern-entry.mjs','utf8'),r=composeR1260NativeAmbientContinuityEntry(original);assert.equal(r.sha256,'1cb89dae89eb71097e88bc5384692d2353176b7c1ead4f303d5990c63d17a08f');assert.ok(r.inverseExact&&r.city.split(r.cacheEdge.after).length===3);
 const prior=readFileSync(root+'/v4-leaf-combinedSafe-city2d.mjs','utf8');let composed=prior;for(const e of plans.city.edits){assert.equal(composed.split(e.before).length,2);composed=composed.replace(e.before,()=>e.after)}assert.ok(composed.includes('frameAt:t,sceneScope:footScene?.scope??null'));
});
