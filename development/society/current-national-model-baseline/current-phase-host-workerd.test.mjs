import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {pin} from './current-phase-host.mjs';
const {Miniflare}=await import(process.env.MINIFLARE_ENTRY??'miniflare');
const f=process.env.OPENING_FIXTURE,model=process.env.MODEL_FIXTURE;
const mraw=await readFile(f+'/manifest.json'),m=JSON.parse(mraw),catraw=await readFile(model+'/inputs/catalogue.json'),cat=JSON.parse(catraw);
const sha=b=>createHash('sha256').update(b).digest('hex');
const manifestEntries=[];let loaded=[];
for(const e of m.entries){const data=await readFile(f+'/'+e.sha+'.gz');assert.equal(sha(data),e.sha);const parts=[];
 for(const p of e.bytes===4677978?[data.subarray(0,2337000),data.subarray(2337000)]:[data]){const digest=sha(p),key=pin.prefix+digest+(e.bytes===4677978?'.part':'.gz');parts.push({key,sha:digest,bytes:p.length});if(e===m.entries[0]||e.bytes===4677978)loaded.push({key,bytes:p})}
 manifestEntries.push({district:e.district,sha:e.sha,bytes:e.bytes,parts})
}
const closureFile=await readFile(process.env.OPENING_CLOSURE??'verified-production-current-opening-storage-closure.json');
assert.equal(sha(closureFile),'e8907f2286f52b6a29573ed8076097afbed2ecbf49e6940b885bb5bde403013d');
const closure=JSON.parse(closureFile),{closureHash,...body}=closure;
assert.equal(closureHash,pin.closureHash);assert.equal(sha(JSON.stringify(body)),closureHash);assert.deepEqual(closure.entries,manifestEntries);
const bundle=await readFile(model+'/model-build/national-life.mjs','utf8');assert.equal(sha(bundle),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const original=bundle+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior};';
const wrapper=`
import * as roster from './original.mjs';
import {createSealedCurrentPhaseHost,currentPhaseHostAuthority,pin} from './current-phase-host.mjs';
import {createCurrentModelClock,currentModelClockAuthority} from './current-phase-clock.mjs';
import {createCurrentPhaseRuntime,currentPhaseRuntimeAuthority} from './current-phase-runtime.mjs';
export default {async fetch(req,env){
 const u=new URL(req.url),scenario=u.searchParams.get('s'),a=pin.anchor,enabled=()=>scenario!=='disabled';
 const worldClock={fetch:async()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:a[3]+7200000,motionMs:123456,revision:4,rate:scenario==='paused'?0:1.5,paused:scenario==='paused',calendar:{revision:'different-display-year',displayInstantMs:scenario==='calendar-relabel'?1890000000000:820000000000,localIso:'not-used'}})};
 try{const readModelClock=createCurrentModelClock({worldClock,enabled},currentModelClockAuthority);
 let sourceReads=0,openingReads=0;const input={get(k){sourceReads++;return env.INPUT.get(k)}},opening={get(k){openingReads++;return env.OPENING.get(k)}};
 const h=await createSealedCurrentPhaseHost({input,opening,archive:env.OUT,enabled,readModelClock,roster,planCache:true},currentPhaseHostAuthority);
 const args=await req.json(),op=u.searchParams.get('op');if(op==='runtime'){
 const env2={WORLD63_NATIONAL_LIFE_INPUTS:env.INPUT,XILE_CURRENT_LIFE_R2:env.OPENING,XILE_CURRENT_PHASE_R2:env.OUT,WORLD_CLOCK:worldClock,WORLD63_CURRENT_PHASE_MODE:'owner-approved-current-activity-v3',WORLD63_CURRENT_PHASE_MANIFEST_HASH:pin.manifestHash,WORLD63_CURRENT_PHASE_CLOSURE_HASH:pin.closureHash,WORLD63_CURRENT_PHASE_SOURCE_ROOT:pin.sourceRoot,WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS:String(a[3]+7200000),WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS:scenario==='expired'?'1700000000000':'1999999999999'};
 const rt=await createCurrentPhaseRuntime(env2,currentPhaseRuntimeAuthority);return Response.json(await rt.inspectBatch(args));
 }const result=await (op==='continue'?h.continueBatch(args):op==='inspect'?h.inspectBatch(args):h.advanceBatch(args));return Response.json({...result,sourceReads,openingReads})}catch(e){return Response.json({error:e.message},{status:422})}
}};
`;
const files=['current-phase-owner.mjs','current-phase-opening-adapter.mjs','current-phase-host.mjs','current-phase-clock.mjs','current-phase-seal.mjs','current-phase-runtime.mjs','current-phase-plan-cache.mjs'];
const mods=[['worker.mjs',wrapper],['original.mjs',original],...await Promise.all(files.map(async n=>[n,(await readFile(join(import.meta.dirname,n),'utf8')).replace(/\.\.\/offline-district-cycle\/national-(roster|careers|worksites)\.mjs/g,'./original.mjs')]))];
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:import.meta.dirname,modules:mods.map(([name,contents])=>({type:'ESModule',path:join(import.meta.dirname,name),contents})),r2Buckets:['INPUT','OPENING','OUT']});
try{
 const input=await mf.getR2Bucket('INPUT'),opening=await mf.getR2Bucket('OPENING'),out=await mf.getR2Bucket('OUT');
 await input.put('national-life-inputs/'+pin.sourceRoot+'/catalogue.json',catraw);
 for(const row of [cat.rows[0],cat.rows.find(r=>r.district===m.entries.find(e=>e.bytes===4677978).district)])await input.put('national-life-inputs/'+pin.sourceRoot+'/districts/'+row.district+'.json',await readFile(model+'/inputs/districts/'+row.district+'.json'));
 for(const x of loaded)await opening.put(x.key,x.bytes);
 await opening.put(pin.prefix+'manifest.json',mraw);await opening.put(pin.prefix+'storage-closure.json',closureFile);
 const run=async(district,requests,s='')=>{const r=await mf.dispatchFetch('https://test.invalid/?s='+s,{method:'POST',body:JSON.stringify({district,requests})});return [r.status,await r.json()]};
 const t=m.anchor[3],d=cat.rows[0].district;
 const req=(first,expectedSequence,through)=>({first,expectedSequence,through});
 const a=await run(d,[req(0,0,t+3600000),req(65536,0,t+3600000)]);
 assert.equal(a[0],200,JSON.stringify(a));assert.equal(a[1].results.length,2);assert.equal(a[1].results.filter(x=>x.ok).length,2);assert.equal(a[1].sourceReads,2);assert.equal(a[1].openingReads,3);
 const b=await run(d,[req(0,1,t+7200000)],'calendar-relabel');assert.equal(b[0],200,JSON.stringify(b));assert.equal(b[1].results[0].sequence,2);assert.equal(b[1].sourceReads,1);assert.equal(b[1].openingReads,2);
 const paused=await run(d,[req(0,2,t+7300000)],'paused');assert.equal(paused[0],422);
 const denied=await run(d,[req(0,2,t+7200000)],'disabled');assert.equal(denied[0],422);
 const tooMany=await run(d,[0,1,2,3,4].map(i=>req(i*65536,0,t+3600000)));assert.equal(tooMany[0],422);
 const largest=m.entries.find(e=>e.bytes===4677978),c=await run(largest.district,[req(0,0,t+3600000)]);assert.equal(c[0],200,JSON.stringify(c));
 const auto=async(op,args)=>{const r=await mf.dispatchFetch('https://test.invalid/?op='+op,{method:'POST',body:JSON.stringify(args)});return [r.status,await r.json()]};
 const resumed=await auto('continue',{district:d,first:65536,limit:1});assert.equal(resumed[0],200,JSON.stringify(resumed));assert.equal(resumed[1].results[0].sequence,2);assert.equal(resumed[1].nextFirst,131072);
 const inspect=await auto('inspect',{district:d,first:0,limit:2});assert.equal(inspect[0],200,JSON.stringify(inspect));assert.ok(inspect[1].results.every(x=>x.sequence===2&&x.through===t+7200000));
 const runtime=await auto('runtime',{district:d,first:0,limit:1});assert.equal(runtime[0],200,JSON.stringify(runtime));assert.equal(runtime[1].results[0].sequence,2);
 const expired=await mf.dispatchFetch('https://test.invalid/?op=runtime&s=expired',{method:'POST',body:JSON.stringify({district:d,first:0,limit:1})});assert.equal(expired.status,422);
 const output=(await out.list()).objects;assert.equal(output.filter(x=>x.key.endsWith('/head.json')&&!x.key.includes('plan-cache-v1')).length,3);assert.equal(output.filter(x=>x.key.includes('plan-cache-v1')&&x.key.endsWith('/head.json')).length,3);
 console.log('Exact original 296 district/297 part sealed metadata verified in isolation; first + split largest genuine model opening Workerd R2; calendar changed independently, paused/disabled/oversized blocked; no formal ledger or economic cursor; output heads 3. Warm cache avoided re-reading entire district source and opening; only pinned metadata reads remain.');
}finally{await mf.dispose()}

