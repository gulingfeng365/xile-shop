import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeR882HistoricalMobilityLazy,undoR882HistoricalMobilityLazy} from './world63-national-life-mobility-history-r882-lazy-compose.mjs';
import {composeR880MobilityOwner} from './world63-national-life-mobility-history-r880-compose.mjs';
const [sourceDir,miniflare,statsPath]=process.argv.slice(2),read=p=>fs.readFileSync(p,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const owner=read(path.join(sourceDir,'national-life-official-owner.mjs')),core=read(path.join(sourceDir,'national-life.mjs')),originalMobility=read(path.join(sourceDir,'world63-national-life-mobility-historical-day1.mjs')),stats=read(statsPath),statsNew=composeR882HistoricalMobilityLazy(stats),mobilityNew=composeR880MobilityOwner(originalMobility),lazy=read(new URL('./world63-history-mobility-owner-read.mjs',import.meta.url));
assert.equal(sha(owner),'068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe');assert.equal(sha(core),'f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6');assert.equal(sha(stats),'8449b4bf1bea6193a0d898a31c26021ef6b2cd9e32acacb18cb3dc4ae5d8843d');assert.equal(undoR882HistoricalMobilityLazy(statsNew),stats);
const {Miniflare}=await import(pathToFileURL(miniflare));
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',epochId='national-initial-world.formal.v2',epochAt=1802479753842,bindings={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_PUBLIC_REGION:'owner-approved-model-region-v1',XILE_OWNER_UID:'isolated-owner'};
const route='https://fixture.invalid/api/world/world63/society',html='feed=national-statistics',mobility='feed=national-statistics&section=economy&mobility=1';
const wrapper=`import {fetchNationalStatistics} from './world63-statistics-runtime.mjs';export default {fetch(r,e){const env=new Proxy(e,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_ECONOMY'?e.OWNER:Reflect.get(t,k)}});return fetchNationalStatistics(r,env,{authorize:async()=> 'isolated-owner',readClock:async()=>null})}}`;
function ticks(){
 try{let n=0;const ids=read('/proc/self/task/'+process.pid+'/children').trim().split(/\s+/).filter(Boolean);for(const i of ids){const s=read('/proc/'+i+'/stat'),r=s.slice(s.lastIndexOf(')')+2).split(/\s+/);if(s.slice(s.indexOf('(')+1,s.lastIndexOf(')')).includes('workerd'))n+=Number(r[11])+Number(r[12])}return n}catch{return null}
}
async function run(kind,round){
 const original=kind==='baseline',poison=kind==='lazy-not-evaluated-proof';
 const ownerModules=[['national-life-official-owner.mjs',owner],['national-life.mjs',core],['world63-national-life-mobility-historical-day1.mjs',original?originalMobility:mobilityNew]];
 const consumerModules=[['test-only-statistics.mjs',wrapper],['world63-statistics-runtime.mjs',original?stats:statsNew]];
 if(!original)consumerModules.push(['world63-history-mobility-owner-read.mjs',lazy+(poison?'\nthrow Error("test-only lazy module evaluation");':'')]);
 const mods=entries=>entries.map(([file,contents])=>({path:path.join(sourceDir,file),type:'ESModule',contents}));
 const start=performance.now(),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'owner',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules:mods(ownerModules),bindings,r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'archive',WORLD63_NATIONAL_LIFE_INPUTS:'inputs'},d1Databases:{XILE_DB:'isolated'}},
 {name:'consumer',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules:mods(consumerModules),bindings,d1Databases:{XILE_DB:'isolated'},serviceBindings:{OWNER:{name:'owner',entrypoint:'NationalLifeEconomy'}}}]});
 try{
  await mf.ready;const readyMs=Math.round(performance.now()-start),readyCpuTicks=ticks(),w=await mf.getWorker('consumer'),t=performance.now(),r=await w.fetch(route+'?'+html,{headers:{Accept:'text/html'}});assert.equal(r.status,200);const body=await r.text(),defaultHtmlMs=Math.round(performance.now()-t),defaultCpuTicks=ticks();assert(body.length>1000);
  if(poison){const request=await w.fetch(route+'?'+mobility,{headers:{Accept:'application/json','X-Xile-Map-Mode':'national-63'}});assert.equal(request.status,503,'poison lazy import must fail only explicit request');}
  return {kind,round,readyMs,defaultHtmlMs,readyCpuTicks,defaultCpuTicks,htmlBytes:Buffer.byteLength(body)};
 }finally{await mf.dispose()}
}
const rows=[];for(let i=0;i<3;i++)for(const k of i%2?['lazy','baseline']:['baseline','lazy'])rows.push(await run(k,i));rows.push(await run('lazy-not-evaluated-proof',0));
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)],report=Object.fromEntries(['baseline','lazy'].map(k=>[k,{readyMs:median(rows.filter(x=>x.kind===k).map(x=>x.readyMs)),defaultHtmlMs:median(rows.filter(x=>x.kind===k).map(x=>x.defaultHtmlMs)),readyCpuTicks:median(rows.filter(x=>x.kind===k).map(x=>x.readyCpuTicks)),defaultCpuTicks:median(rows.filter(x=>x.kind===k).map(x=>x.defaultCpuTicks))}]));
console.log(JSON.stringify({scope:'actual-exact-statistics-private-owner-graph-local-workerd-not-full-58-module-main',rows,median:report,statisticsOriginalBytes:Buffer.byteLength(stats),statisticsLazyBytes:Buffer.byteLength(statsNew),lazyModuleBytes:Buffer.byteLength(lazy),poisonModuleDefaultPageUnchanged:true,explicitLazyFailure503:true}));
