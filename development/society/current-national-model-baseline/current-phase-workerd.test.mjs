import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {join} from 'node:path';import {createHash} from 'node:crypto';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare');
const fixture=process.env.OPENING_FIXTURE,model=process.env.MODEL_FIXTURE;
const m=JSON.parse(await readFile(fixture+'/manifest.json')),cat=JSON.parse(await readFile(model+'/inputs/catalogue.json')),entry=m.entries[0],row=cat.rows[0];
const sha=b=>createHash('sha256').update(b).digest('hex');
const bundle=await readFile(model+'/model-build/national-life.mjs','utf8');
assert.equal(sha(bundle),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
// Test-only export facade from the *exact* original portable kernel; no logic replaced.
// Production build should export these same functions from its pinned source.
const original=bundle+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior};';
const wrapper=`
import * as roster from './original.mjs';
import {verifyCurrentOpening} from './adapter.mjs';
import {currentPhaseAuthority,createCurrentPhaseOwner} from './owner.mjs';
const manifest=${JSON.stringify({...m,entries:[entry]})},entry=${JSON.stringify(entry)},row=${JSON.stringify(row)},a=manifest.anchor;
export default {async fetch(req,env) {
 const u=new URL(req.url),scenario=u.searchParams.get('scenario'),args=await req.json(),clock=()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId:a[0],epochAt:a[1],elapsedWorldMs:a[3]-a[1]+7200000,clockRevision:2,motionMs:10000,rate:scenario==='paused'?0:1.5,paused:scenario==='paused',authorizesPay:false,clockWrites:0,formalWrites:0});
 const owner=createCurrentPhaseOwner({archive:env.CONTINUATION,manifestHash:manifest.manifestHash,epoch:a[1],epochId:a[0],openingWorldMs:a[3],districts:[{district:row.district,population:row.population,sha:entry.sha}],enabled:()=>scenario!=='disabled',readModelClock:async()=>clock(),loadVerifiedOpening:async(_row,{first,count})=>{
 const sourceBytes=new Uint8Array(await (await env.INPUT.get('district')).arrayBuffer()),compressed=new Uint8Array(await (await env.OPENING.get('opening')).arrayBuffer());
 if(scenario==='corrupt')compressed[0]^=1;
 return (await verifyCurrentOpening({manifest,entry,row,sourceBytes,compressed,roster,epoch:a[1],openingWorldMs:a[3]})).range(first,count);
 }},currentPhaseAuthority);
 try{return Response.json(await owner.advance(args))}catch(e){return Response.json({error:e.message},{status:422})}
 }};
`;
const modules=[['worker.mjs',wrapper],['owner.mjs',await readFile(join(import.meta.dirname,'current-phase-owner.mjs'),'utf8')],['adapter.mjs',(await readFile(join(import.meta.dirname,'current-phase-opening-adapter.mjs'),'utf8')).replace('./current-phase-owner.mjs','./owner.mjs')],['original.mjs',original],['current-phase-plan-cache.mjs',(await readFile(join(import.meta.dirname,'current-phase-plan-cache.mjs'),'utf8')).replace('./current-phase-owner.mjs','./owner.mjs')]];
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:import.meta.dirname,modules:modules.map(([name,contents])=>({type:'ESModule',path:join(import.meta.dirname,name),contents})),r2Buckets:['CONTINUATION','INPUT','OPENING']});
try{
 const [input,opening,out]=await Promise.all(['INPUT','OPENING','CONTINUATION'].map(k=>mf.getR2Bucket(k)));
 await input.put('district',await readFile(model+'/inputs/districts/'+row.district+'.json'));await opening.put('opening',await readFile(fixture+'/'+entry.sha+'.gz'));
 const start=m.anchor[3],run=async(first,expectedSequence,through,scenario='')=>{const r=await mf.dispatchFetch('https://fixture.invalid/?scenario='+scenario,{method:'POST',body:JSON.stringify({district:row.district,first,expectedSequence,through})});return {status:r.status,body:await r.json()}};
 const initial=await run(0,0,start+3600000);assert.equal(initial.status,200,JSON.stringify(initial));assert.equal(initial.body.sequence,1);assert.equal(initial.body.counts.reduce((a,b)=>a+b),65536);
 assert.equal(initial.body.financialEvents,0);assert.equal(initial.body.personMs.reduce((a,b)=>a+b),65536*3600000);
 const replay=await run(0,0,start+3600000);assert.equal(replay.body.replayed,true);assert.equal(replay.body.digest,initial.body.digest);
 const stale=await run(0,0,start+1800000);assert.equal(stale.body.code,'head-conflict');
 const concurrent=await Promise.all([run(0,1,start+5400000),run(0,1,start+7200000)]);assert.equal(concurrent.filter(x=>x.body.ok).length,1,JSON.stringify(concurrent));
 const other=await run(65536,0,start+3600000);assert.equal(other.body.sequence,1);
 for(const [first,seq,end,scenario] of [[0,2,start+10800000,''],[0,2,start+7200000,'paused'],[0,2,start+7200000,'disabled'],[131072,0,start+3600000,'corrupt'],[1,0,start+3600000,'']]){
  const result=await run(first,seq,end,scenario);assert.equal(result.status,422,JSON.stringify(result));}
 const list=await out.list();const head=list.objects.filter(x=>x.key.endsWith('/head.json'));assert.equal(head.length,2);
 const [savedSource,savedOpening]=await Promise.all([input.get('district'),opening.get('opening')]);assert.equal(sha(new Uint8Array(await savedSource.arrayBuffer())),row.digest);assert.equal(sha(new Uint8Array(await savedOpening.arrayBuffer())),entry.sha);
 console.log('Workerd actual R2: two genuine source partitions, replay + concurrent different results CAS + five invalid cases; immutable original source and opening unchanged; output objects',list.objects.length,'heads',head.length);
}finally{await mf.dispose()}

