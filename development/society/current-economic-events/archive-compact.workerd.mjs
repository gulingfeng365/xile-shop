// Actual Workerd emulator R2 isolated CAS/restart using original anonymous
// model source and smallest verified opening district. All writes local.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const {Miniflare}=await import(process.env.XILE_MINIFLARE_PATH?pathToFileURL(process.env.XILE_MINIFLARE_PATH).href:'miniflare');
const f=process.env.OPENING_FIXTURE,src=process.env.MODEL_FIXTURE,man=readFileSync(f+'/manifest.json'),m=JSON.parse(man),cat=readFileSync(src+'/inputs/catalogue.json'),catalogue=JSON.parse(cat);
const sha=x=>createHash('sha256').update(x).digest('hex'),rawModel=readFileSync(src+'/model-build/national-life.mjs');
assert.equal(sha(rawModel),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');assert.equal(sha(cat),m.sourceRoot);
const e=m.entries.reduce((a,b)=>a.people<b.people?a:b),source=readFileSync(src+'/inputs/districts/'+e.district+'.json'),opening=readFileSync(f+'/'+e.sha+'.gz');
const [epochId,epoch,,start]=m.anchor,hh=60*60000;
const wrapper=`import * as roster from './original.mjs';
import {verifyCurrentOpening} from './current-phase-opening-adapter.mjs';
import {fingerprint} from './current-phase-owner.mjs';
import {createCurrentDistrictEconomy,currentEconomicEventAuthority} from './events.mjs';
import {createCurrentCompactEconomicArchive,currentCompactEconomicArchiveAuthority} from './archive-compact.mjs';
export default {async fetch(r,env){try{
 const req=await r.json(),{scenario,...args}=req;
 const read=async(k)=>new Uint8Array(await (await env.INPUT.get(k)).arrayBuffer()),manifest=JSON.parse(new TextDecoder().decode(await read('manifest.json'))),cat=await read('catalogue.json'),rows=JSON.parse(new TextDecoder().decode(cat)).rows;
 if(await fingerprint(cat)!==manifest.sourceRoot)throw Error('catalogue root');
 const [epochId,epoch,,opening]=manifest.anchor;
 const clock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:opening-epoch+18000000,motionMs:1234,clockRevision:2,rate:scenario==='paused'?0:1.5,paused:scenario==='paused',formalWrites:0,clockWrites:0,authorizesPay:false});
 const ops={get:0,put:0};const archive={get:async(...a)=>{ops.get++;return env.OUT.get(...a)},put:async(...a)=>{ops.put++;return env.OUT.put(...a)}};
 const host=await createCurrentCompactEconomicArchive({archive,manifest,enabled:()=>true,publicationGuard:async()=>scenario!=='deny'&&!(await clock()).paused,bindingProof:{verified:true,modelOnly:true,distinctFromInputAndOpeningAndFormal:true},loadDistrict:async(entry)=>{
 const row=rows.find(q=>q.district===entry.district),sourceBytes=await read(row.district+'.json'),compressed=await read(entry.sha+'.gz');
 const v=await verifyCurrentOpening({manifest,entry,row,sourceBytes,compressed,roster,epoch,openingWorldMs:opening});
 const {d}=JSON.parse(new TextDecoder().decode(sourceBytes));d.ordinalFirst=row.ordinalFirst;
 const book=roster.openingRoster(d);Object.assign(book,roster.planWorksites(d,book));
 return {verifiedOpening:v,createOwner:checkpoint=>createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock:clock,checkpoint},currentEconomicEventAuthority)}
 }},currentCompactEconomicArchiveAuthority);
 const result=args.op==='inspect'?await host.inspectDistrict(args.district):await host.continueDistrict(args);
 return Response.json({...result,fixtureArchiveOps:ops});
 }catch(e){return Response.json({error:e.message},{status:422})}}};`;
const read=p=>readFileSync(join(import.meta.dirname,p),'utf8');
const modules={'worker.mjs':wrapper,'original.mjs':rawModel.toString('utf8')+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior,C1 as wage};',
 'current-phase-owner.mjs':read('../current-national-model-baseline/current-phase-owner.mjs'),'current-phase-opening-adapter.mjs':read('../current-national-model-baseline/current-phase-opening-adapter.mjs'),
 'events.mjs':read('events.mjs').replace('../current-national-model-baseline/current-phase-owner.mjs','./current-phase-owner.mjs'),
 'archive-compact.mjs':read('archive-compact.mjs').replace('../current-national-model-baseline/current-phase-owner.mjs','./current-phase-owner.mjs'),'compact-checkpoint.mjs':read('compact-checkpoint.mjs').replace('../current-national-model-baseline/current-phase-owner.mjs','./current-phase-owner.mjs')};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:import.meta.dirname,modules:Object.entries(modules).map(([name,contents])=>({path:join(import.meta.dirname,name),type:'ESModule',contents})),r2Buckets:['INPUT','OUT']});
try{
 const i=await mf.getR2Bucket('INPUT'),o=await mf.getR2Bucket('OUT');
 for(const [key,data] of [['manifest.json',man],['catalogue.json',cat],[e.district+'.json',source],[e.sha+'.gz',opening]])await i.put(key,data);
 const req=async(args)=>{const r=await mf.dispatchFetch('https://fixture.invalid/economic',{method:'POST',body:JSON.stringify({district:e.district,...args})});return [r.status,await r.json()]};
 let [status,x]=await req({op:'inspect'});assert.equal(status,200);assert.equal(x.sequence,0);
 [status,x]=await req({expectedSequence:0,through:start+hh/2});assert.equal(status,200,JSON.stringify(x));assert.equal(x.sequence,1);
 const firstDigest=x.digest,firstCash=x.closingModelHouseholdCash,firstOps=x.fixtureArchiveOps;
 [status,x]=await req({expectedSequence:0,through:start+hh/2});assert.equal(status,200);assert(x.replayed);assert.equal(x.digest,firstDigest);assert.equal(x.closingModelHouseholdCash,firstCash);
 [status,x]=await req({expectedSequence:1,through:start+hh,scenario:'deny'});assert.equal(status,422);assert.match(x.error,/publication guard/);
 [status,x]=await req({op:'inspect'});assert.equal(x.sequence,1);
 const race=await Promise.all([req({expectedSequence:1,through:start+hh}),req({expectedSequence:1,through:start+hh})]);
 assert(race.every(a=>a[0]===200),JSON.stringify(race));assert(race.some(a=>a[1].ok===true));assert(race.every(a=>a[1].replayed||a[1].sequence===2||a[1].code==='head-conflict'));
 [status,x]=await req({op:'inspect'});assert.equal(x.sequence,2);const committed=x,sequenceTwo=await o.list();
 [status,x]=await req({expectedSequence:2,through:start+1.5*hh,scenario:'paused'});assert.equal(status,200);assert(x.frozen&&x.zeroDelta);
 [status,x]=await req({op:'inspect'});assert.equal(x.sequence,2);assert.equal(x.stateDigest,committed.stateDigest);
 const lane='current-model-economic-compact-v2/'+m.manifestHash+'/'+e.district+'/',frame=JSON.parse(await (await o.get(lane+committed.compactManifestSha+'.json')).text());
 const objects=sequenceTwo.objects;const committedSize=frame.rawBytes,storedSize=objects.reduce((s,x)=>s+x.size,0);const key=lane+frame.parts.find(p=>p.storedSha).storedSha+'.part',b=new Uint8Array(await (await o.get(key)).arrayBuffer());b[0]^=1;await o.put(key,b);
 [status,x]=await req({expectedSequence:2,through:start+1.5*hh});assert.equal(status,422);assert.match(x.error,/stored part hash/);
 [status,x]=await req({op:'inspect'});assert.equal(x.sequence,2);
 console.log(JSON.stringify({tests:10,engine:'Workerd isolated compact R2 CAS',district:e.district,people:e.people,formalWrites:0,checkpointHead:committed.stateDigest,sequence:2,firstSuccessfulArchiveOps:firstOps,secondWindowConcurrentArchiveOps:race.map(a=>a[1].fixtureArchiveOps),committedFrameBytes:committedSize,committedFrameParts:frame.parts.length,storedFrameBytes:frame.parts.reduce((s,p)=>s+(p.storedBytes??0),0),retainedArchiveObjects:objects.length,retainedArchiveBytes:storedSize}));
}finally{await mf.dispose()}
