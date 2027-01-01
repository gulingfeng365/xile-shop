import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeHistoricalMobilityDay1} from './world63-national-life-mobility-historical-day1-compose.mjs';
import {composeR877HistoricalMobilityStatistics,undoR877HistoricalMobilityStatistics} from './world63-national-life-mobility-history-r877-statistics-compose.mjs';
const [sourceDir,actualFixture,miniflare,statsPath]=process.argv.slice(2);
const read=p=>fs.readFileSync(p),sha=b=>createHash('sha256').update(b).digest('hex'),parts=n=>Buffer.concat([0,1,2,3].map(i=>read(path.join(actualFixture,n+'.'+String(i).padStart(3,'0')))));
const host=read(path.join(sourceDir,'national-life-official-owner.mjs')).toString(),core=read(path.join(sourceDir,'national-life.mjs')).toString(),candidate=composeHistoricalMobilityDay1(host),mobility=read(new URL('./world63-national-life-mobility-historical-day1.mjs',import.meta.url)).toString(),stats=read(statsPath).toString(),statsNew=composeR877HistoricalMobilityStatistics(stats);
assert.equal(sha(core),'f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6');assert.equal(sha(candidate),'068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe');assert.equal(undoR877HistoricalMobilityStatistics(statsNew),stats);
const {Miniflare}=await import(pathToFileURL(miniflare)),progress=read(path.join(actualFixture,'progress')),p=JSON.parse(progress),{root,epochId,epochAt}=p,head={root,epochId,epochAt,worldVersion:6582,worldMs:1805007644290},prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
const entries=[[prefix+'progress',progress],[prefix+'reports/1',parts('report1')],[prefix+'reports/2',parts('report2')],[prefix+'national-life/'+root+'/1/complete',read(path.join(actualFixture,'complete1'))],[prefix+'national-life/'+root+'/2/complete',read(path.join(actualFixture,'complete2'))]];
assert.equal(sha(entries[1][1]),'7dab0384e6ae7940e564c8f70a3998db34ed48714d3e85b7d649d4436be0d1b2');assert.equal(sha(entries[3][1]),'8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4');assert.equal(sha(entries[2][1]),p.reportHash);assert.equal(sha(entries[4][1]),p.closedHash);
const modules=[['national-life-official-owner.mjs',candidate],['national-life.mjs',core],['world63-national-life-mobility-historical-day1.mjs',mobility]].map(([file,contents])=>({path:path.join(sourceDir,file),type:'ESModule',contents}));
const bindings={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_PUBLIC_REGION:'owner-approved-model-region-v1',XILE_OWNER_UID:'isolated-owner'};
const wrapper=`import {fetchNationalStatistics} from './world63-statistics-runtime.mjs';
let mobilityCalls=0,trendCalls=0,clockCalls=0;
export default {async fetch(r,e){
 const url=new URL(r.url);
 if(url.pathname==='/fixture-count')return Response.json({mobilityCalls,trendCalls,clockCalls});
 const mode=r.headers.get('X-Test-Mode'),service={readHistoricalMobility:async q=>{mobilityCalls++;const v=await e.OWNER.readHistoricalMobility(q);if(mode==='tamper'&&v)return {...v,scenarioVehicles:v.scenarioVehicles+1};if(mode==='foreign'&&v)return {...v,sourceSeal:'a'.repeat(64)};if(mode==='extra'&&v)return {...v,privateRows:['blocked']};return v;},readTrend:async q=>{trendCalls++;return e.OWNER.readTrend(q)},readEconomy:q=>e.OWNER.readEconomy(q)};
 const ee=new Proxy(e,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_ECONOMY'?service:Reflect.get(t,k)}});
 return fetchNationalStatistics(r,ee,{authorize:async req=>req.headers.get('X-Test-Uid'),readClock:async()=>{clockCalls++;return null}});
}}`;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
{name:'owner',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules,bindings,r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'archive',WORLD63_NATIONAL_LIFE_INPUTS:'inputs'},d1Databases:{XILE_DB:'isolated'}},
{name:'consumer',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules:[{path:path.join(sourceDir,'test-only-statistics.mjs'),type:'ESModule',contents:wrapper},{path:path.join(sourceDir,'world63-statistics-runtime.mjs'),type:'ESModule',contents:statsNew}],bindings,d1Databases:{XILE_DB:'isolated'},serviceBindings:{OWNER:{name:'owner',entrypoint:'NationalLifeEconomy'}}}]});
try{
 const db=await mf.getD1Database('XILE_DB','owner'),archive=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE','owner');
 await db.prepare('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)').run();await db.prepare('CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id))').run();await db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt).run();await db.prepare('INSERT INTO society_world VALUES(1,?,?)').bind(head.worldVersion,JSON.stringify({format:2,now:head.worldMs,tick:Math.floor(head.worldMs/14400000)})).run();
 for(const [k,b] of entries)await archive.put(k,b,{customMetadata:{digest:sha(b)}});
 const consumer=await mf.getWorker('consumer'),route='https://fixture.invalid/api/world/world63/society',base='feed=national-statistics&section=economy',req=(q,uid='isolated-owner',accept='application/json',mode)=>consumer.fetch(route+'?'+q,{headers:{Accept:accept,'X-Xile-Map-Mode':'national-63','X-Test-Uid':uid,...(mode?{'X-Test-Mode':mode}:{})}}),counts=async()=>await(await consumer.fetch('https://fixture.invalid/fixture-count')).json();
 assert.equal((await req('feed=national-statistics','isolated-owner','text/html')).status,200);assert.equal((await counts()).mobilityCalls,0);
 assert.equal((await req('feed=national-statistics','nonowner','text/html')).status,200);assert.equal((await req(base+'&mobility=1','nonowner')).status,403);
 for(const invalid of [base+'&mobility=0',base+'&mobility=2',base+'&mobility=1&trend=7',base+'&mobility=1&area=YD',base+'&mobility=1&mobility=1','feed=national-statistics&section=population&mobility=1'])assert.equal((await req(invalid)).status,400,invalid);
 assert.equal((await counts()).mobilityCalls,0);
 const t=performance.now(),response=await req(base+'&mobility=1');assert.equal(response.status,200,await response.clone().text());const r=await response.json(),latency=Math.round(performance.now()-t);
 assert.equal(r.scenarioVehicles,7475851);assert.equal(r.scenarioCarLegs,607396);assert.equal(r.sourceDay,1);assert.equal(r.latestSealedDay,2);assert.equal(r.actualRegisteredVehicles,null);assert.equal(r.formalDebit,0);assert.equal(r.byIncome.length,6);assert(!Object.hasOwn(r,'districts'));assert.equal((await counts()).mobilityCalls,1);
 for(const mode of ['tamper','foreign'])assert.equal((await req(base+'&mobility=1','isolated-owner','application/json',mode)).status,503);
 const extra=await(await req(base+'&mobility=1','isolated-owner','application/json','extra')).json();assert.equal(extra.ok,true);assert(!Object.hasOwn(extra,'privateRows'));
 const trend=await(await req(base+'&trend=7')).json();assert.equal(trend.available,2);
 const before=(await counts()).mobilityCalls;
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.events={};this.attrs={};this.value=''}append(...xs){this.children.push(...xs)}replaceChildren(...xs){this.children=xs}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,f){this.events[k]=f}find(p){if(p(this))return this;for(const n of this.children){const v=n.find?.(p);if(v)return v}}text(){return this.textContent+this.children.map(x=>x.text?.()??'').join(' ')}}
 const i=statsNew.indexOf('function xl5RegionalPanel(data)'),j=statsNew.indexOf('\nlet{empl',i),render=new Function('document','location','fetch',statsNew.slice(i,j)+';return xl5RegionalPanel;')({createElement:t=>new Node(t)},{pathname:'/api/world/world63/society'},async url=>req(url.split('?')[1]));
 const panel=render({epochId,epochAt,regions:[{id:'YD',name:'全国',tier:'federal',observations:[]}],period:{closedStart:null}});
 const button=panel.find(n=>n.attrs['aria-label']==='读取全国历史首日家庭车辆模型');assert(button);assert.equal((await counts()).mobilityCalls,before);await button.events.click();assert.equal((await counts()).mobilityCalls,before+1);assert.match(panel.text(),/7,475,851/);assert.match(panel.text(),/607,396/);assert.match(panel.text(),/历史首日家庭车辆模型（情景估算）/);assert.match(panel.text(),/最新已封存日为第 2 日/);assert.match(panel.text(),/正式登记私家车、驾照、停车权和实际车程/);assert.match(panel.text(),/不会从正式联邦币/);
 assert.equal((await db.prepare('SELECT version FROM society_world').first()).version,head.worldVersion);assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,1);assert.equal((await archive.list()).objects.length,5);assert.equal((await counts()).clockCalls,0);
 console.log(JSON.stringify({actualPackedOwner:true,actualCore:true,actualStatistics:true,actualNamedRpc:true,candidateStatisticsSha:sha(statsNew),candidateStatisticsBytes:Buffer.byteLength(statsNew),ownerOnly:true,noDefaultCalls:true,strictQuery:true,sourceDay:1,latestSealedDay:2,scenarioVehicles:r.scenarioVehicles,scenarioCarLegs:r.scenarioCarLegs,actualUiClick:true,existingTrendRetained:true,tamperRejected:true,privateFieldsFiltered:true,latencyMs:latency,formalWrites:0}));
}finally{await mf.dispose()}
