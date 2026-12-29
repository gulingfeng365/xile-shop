import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeR880MobilityOwner,undoR880MobilityOwner} from './world63-national-life-mobility-history-r880-compose.mjs';
import {composeR882HistoricalMobilityLazy,undoR882HistoricalMobilityLazy,pins} from './world63-national-life-mobility-history-r882-lazy-compose.mjs';
const [sourceDir,actualFixture,laterFixture,miniflare,statsPath,manufacturingPath]=process.argv.slice(2);
const {captureFormalManufacturing:cap,deriveFormalManufacturingReceipt:derive}=await import(pathToFileURL(manufacturingPath));
const read=p=>fs.readFileSync(p),sha=b=>createHash('sha256').update(b).digest('hex'),parts=n=>Buffer.concat([0,1,2,3].map(i=>read(path.join(actualFixture,n+'.'+String(i).padStart(3,'0')))));
const host=read(path.join(sourceDir,'national-life-official-owner.mjs')).toString(),core=read(path.join(sourceDir,'national-life.mjs')).toString(),candidate=host,mobilityBase=read(path.join(sourceDir,'world63-national-life-mobility-historical-day1.mjs')).toString(),mobility=composeR880MobilityOwner(mobilityBase),stats=read(statsPath).toString(),statsNew=composeR882HistoricalMobilityLazy(stats),lazy=read(new URL('./world63-history-mobility-owner-read.mjs',import.meta.url)).toString();
assert.equal(sha(core),'f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6');assert.equal(sha(candidate),'068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe');assert.equal(undoR882HistoricalMobilityLazy(statsNew),stats);assert.equal(undoR880MobilityOwner(mobility),mobilityBase);
const {Miniflare}=await import(pathToFileURL(miniflare)),progress=read(path.join(laterFixture,'r880progress')),p=JSON.parse(progress),{root,epochId,epochAt}=p,head={root,epochId,epochAt,worldVersion:6582,worldMs:1805007644290},prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
const entries=[[prefix+'progress',progress],[prefix+'reports/1',parts('report1')],[prefix+'reports/2',parts('report2')],[prefix+'national-life/'+root+'/1/complete',read(path.join(actualFixture,'complete1'))],[prefix+'national-life/'+root+'/2/complete',read(path.join(actualFixture,'complete2'))],[prefix+'reports/3',Buffer.concat([0,1,2,3,4].map(i=>read(path.join(laterFixture,'r880report3.'+i))))],[prefix+'national-life/'+root+'/3/complete',read(path.join(laterFixture,'r880complete3'))]];
assert.equal(sha(entries[1][1]),'7dab0384e6ae7940e564c8f70a3998db34ed48714d3e85b7d649d4436be0d1b2');assert.equal(sha(entries[3][1]),'8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4');assert.equal(sha(entries[2][1]),'9912ee6c982c1a6e065117d303d3d5dcf1018df94de57d31d8103cfa2d3bda2f');assert.equal(sha(entries[4][1]),'3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820');assert.equal(sha(entries[5][1]),p.reportHash);assert.equal(sha(entries[6][1]),p.closedHash);assert.equal(p.day,4);
const modules=[['national-life-official-owner.mjs',candidate],['national-life.mjs',core],['world63-national-life-mobility-historical-day1.mjs',mobility]].map(([file,contents])=>({path:path.join(sourceDir,file),type:'ESModule',contents}));
const bindings={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_PUBLIC_REGION:'owner-approved-model-region-v1',XILE_OWNER_UID:'isolated-owner'};
const wrapper=`import {fetchNationalStatistics} from './world63-statistics-runtime.mjs';
let mobilityCalls=0,trendCalls=0,clockCalls=0,costQueries=0;
export default {async fetch(r,e){
 const url=new URL(r.url);
 if(url.pathname==='/fixture-count')return Response.json({mobilityCalls,trendCalls,clockCalls,costQueries});
 const mode=r.headers.get('X-Test-Mode'),service={readHistoricalMobility:async q=>{mobilityCalls++;const v=await e.OWNER.readHistoricalMobility(q);if(mode==='tamper'&&v)return {...v,scenarioVehicles:v.scenarioVehicles+1};if(mode==='foreign'&&v)return {...v,sourceSeal:'a'.repeat(64)};if(mode==='extra'&&v)return {...v,privateRows:['blocked'],comparison:{...v.comparison,privateRows:['blocked'],days:v.comparison.days.map(d=>({...d,privateRows:['blocked']}))}};if(mode==='comparison-tamper'&&v?.comparison){const c=structuredClone(v.comparison);c.days[1].scenarioOperableVehicles++;c.days[1].unfundedUpkeepVehicles--;return {...v,comparison:c}}if(mode==='comparison-hash'&&v?.comparison)return {...v,comparison:{...v.comparison,stableRosterManifest:'a'.repeat(64)}};return v;},readTrend:async q=>{trendCalls++;return e.OWNER.readTrend(q)},readEconomy:q=>e.OWNER.readEconomy(q)};
 const rawDb=e.XILE_DB,wrappedDb={
 prepare(sql){if(sql.includes("npcWagePosted")&&sql.includes("factoryCashOut"))costQueries++;return rawDb.prepare(sql)},
 async batch(q){const rows=await rawDb.batch(q);
 if(mode==='cost-tamper'&&rows[1]?.results?.[0]?.groups){const g=JSON.parse(rows[1].results[0].groups);g[0].factoryCashOut++;rows[1].results[0].groups=JSON.stringify(g)}
 if(mode==='cost-head'&&rows[2]?.results?.[0])rows[2].results[0].ok=0;
 return rows}}
 const ee=new Proxy(e,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_ECONOMY'?service:k==='XILE_DB'?wrappedDb:Reflect.get(t,k)}});
 return fetchNationalStatistics(r,ee,{authorize:async req=>req.headers.get('X-Test-Uid'),readClock:async()=>{clockCalls++;return null}});
}}`;
const started=performance.now();const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
{name:'owner',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules,bindings,r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'archive',WORLD63_NATIONAL_LIFE_INPUTS:'inputs'},d1Databases:{XILE_DB:'isolated'}},
{name:'consumer',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules:[{path:path.join(sourceDir,'test-only-statistics.mjs'),type:'ESModule',contents:wrapper},{path:path.join(sourceDir,'world63-statistics-runtime.mjs'),type:'ESModule',contents:statsNew},{path:path.join(sourceDir,'world63-history-mobility-owner-read.mjs'),type:'ESModule',contents:lazy}],bindings,d1Databases:{XILE_DB:'isolated'},serviceBindings:{OWNER:{name:'owner',entrypoint:'NationalLifeEconomy'}}}]});
try{
 await mf.ready;const readyMs=Math.round(performance.now()-started);
 const db=await mf.getD1Database('XILE_DB','owner'),archive=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE','owner');
 await db.prepare('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)').run();await db.prepare('CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id))').run();await db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt).run();await db.prepare('INSERT INTO society_world VALUES(1,?,?)').bind(head.worldVersion,JSON.stringify({format:2,now:head.worldMs,tick:Math.floor(head.worldMs/14400000)})).run();
 for(const [k,b] of entries)await archive.put(k,b,{customMetadata:{digest:sha(b)}});
 const clone=structuredClone,worldMs=head.worldMs;
 const manufactureBase=(city=0)=>({now:worldMs,tick:2,treasury:1000,people:{P:{cid:'C1',generation:1,firm:0,role:1,work:{elapsed:100,done:false,escrow:0}}},npcs:[{funds:100,skill:0}],firms:[{name:'factory',city,sector:7,open:true,cash:1000,stock:5,material:0,staff:['P']},{name:'supplier',city,sector:8,open:true,cash:1000,stock:5},{name:'buyer',city,sector:6,open:true,cash:1000,stock:5}]});
function npc(op,when=worldMs){let a=manufactureBase(),b=clone(a);a.now=b.now=when;let q={firmIndex:0,role:0,actor:{kind:'npc',index:0},sourceIndex:1};
 b.treasury+=2;b.firms[0].cash-=48;b.firms[0].stock+=2;b.firms[1].cash+=30;b.firms[1].stock--;b.firms[1].orders=1;b.npcs[0].funds+=16;b.npcs[0].skill++;
 let r=derive(cap(a,q),cap(b,q),{operationId:op,expectedPay:16});assert.ok(r);return r}
function player(op){let a=manufactureBase(),b=clone(a);a.firms[0].material=b.firms[0].material=1;let q={firmIndex:0,role:1,actor:{kind:'player',id:'P'},sourceIndex:null,sourceMode:'received-material'};
 b.treasury+=2;b.firms[0].cash-=14;b.firms[0].stock+=2;b.firms[0].material--;b.people.P.work.done=true;b.people.P.work.escrow=12;
 let r=derive(cap(a,q),cap(b,q),{operationId:op,expectedPay:12});assert.ok(r);return r}
function shipment(op){let a=manufactureBase(),b=clone(a);a.people.P.work.done=b.people.P.work.done=true;const q={firmIndex:0,role:1,actor:{kind:'player',id:'P'},sourceIndex:2,sourceMode:'shipment'};
 b.treasury+=2;b.firms[0].cash+=30;b.firms[0].stock--;b.firms[0].orders=1;b.firms[2].cash-=32;b.firms[2].stock+=2;b.people.P.work.delivered=true;
 const r=derive(cap(a,q),cap(b,q),{operationId:op,kind:'shipment',expectedPay:0});assert.ok(r);return r}
const current=npc('npc-valid'),prior=npc('npc-closed',epochAt+86400000),escrow=player('player-escrow'),ship=shipment('shipment');
const dup=npc('duplicated'),tamper={...npc('bad'),factoryCashDelta:-49},forged={...player('bad-final'),payrollFinal:true},wrongType={...npc('bad-type'),wagePosted:'16'},future=npc('future',worldMs+1);
const rows=[current,prior,escrow,ship,dup,dup,tamper,forged,wrongType,future];

 await db.prepare('CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT)').run();
 await db.prepare("INSERT INTO society_entities VALUES('firms','0',?,?)").bind(head.worldVersion,JSON.stringify({...manufactureBase().firms[0],manufacturingEvidence:rows})).run();

 const consumer=await mf.getWorker('consumer'),route='https://fixture.invalid/api/world/world63/society',base='feed=national-statistics&section=economy',req=(q,uid='isolated-owner',accept='application/json',mode)=>consumer.fetch(route+'?'+q,{headers:{Accept:accept,'X-Xile-Map-Mode':'national-63','X-Test-Uid':uid,...(mode?{'X-Test-Mode':mode}:{})}}),counts=async()=>await(await consumer.fetch('https://fixture.invalid/fixture-count')).json();
 assert.equal((await req('feed=national-statistics','isolated-owner','text/html')).status,200);assert.equal((await counts()).mobilityCalls,0);
 assert.equal((await req('feed=national-statistics','nonowner','text/html')).status,200);assert.equal((await req(base+'&mobility=1','nonowner')).status,403);
 for(const invalid of [base+'&mobility=0',base+'&mobility=2',base+'&mobility=1&trend=7',base+'&mobility=1&area=YD',base+'&mobility=1&mobility=1','feed=national-statistics&section=population&mobility=1'])assert.equal((await req(invalid)).status,400,invalid);
 assert.equal((await counts()).mobilityCalls,0);
 const t=performance.now(),response=await req(base+'&mobility=1');assert.equal(response.status,200,await response.clone().text());const r=await response.json(),latency=Math.round(performance.now()-t);
 assert.equal(r.scenarioVehicles,7475851);assert.equal(r.scenarioCarLegs,607396);assert.equal(r.sourceDay,1);assert.equal(r.latestSealedDay,3);assert.equal(r.comparison.latestSealedDay,3);assert.equal(r.comparison.days.length,2);assert.equal(r.comparison.days[0].scenarioVehicles,r.comparison.days[1].scenarioVehicles);assert.equal(r.comparison.days[1].scenarioOperableVehicles,6779215);assert.equal(r.comparison.days[1].scenarioCarLegs,584156);assert.equal(r.comparison.verifiedStableRosterPersons,25000000);assert.equal(r.comparison.verifiedDistricts,296);assert.equal(r.actualRegisteredVehicles,null);assert.equal(r.formalDebit,0);assert.equal(r.byIncome.length,6);assert(!Object.hasOwn(r,'districts'));assert.equal((await counts()).mobilityCalls,1);
 for(const mode of ['tamper','foreign'])assert.equal((await req(base+'&mobility=1','isolated-owner','application/json',mode)).status,503);
 const extra=await(await req(base+'&mobility=1','isolated-owner','application/json','extra')).json();assert.equal(extra.ok,true);assert(!Object.hasOwn(extra,'privateRows'));assert(!Object.hasOwn(extra.comparison,'privateRows'));assert(!Object.hasOwn(extra.comparison.days[0],'privateRows'));for(const mode of ['comparison-tamper','comparison-hash']){const response=await req(base+'&mobility=1','isolated-owner','application/json',mode),body=await response.json();assert.equal(response.status,200);assert.equal(body.scenarioVehicles,7475851);assert.equal(body.comparison,null)}
 const day2Report=entries[2];await archive.put(day2Report[0],day2Report[1].slice(0,-1),{customMetadata:{digest:sha(day2Report[1])}});
 const fallback=await(await req(base+'&mobility=1')).json();assert.equal(fallback.ok,true);assert.equal(fallback.scenarioVehicles,7475851);assert.equal(fallback.comparison,null);
 await archive.put(day2Report[0],day2Report[1],{customMetadata:{digest:sha(day2Report[1])}});
 const trend=await(await req(base+'&trend=7')).json();assert.equal(trend.available,3);
 const before=(await counts()).mobilityCalls;
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.events={};this.attrs={};this.value=''}append(...xs){this.children.push(...xs)}replaceChildren(...xs){this.children=xs}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,f){const prev=this.events[k];this.events[k]=prev?async(...a)=>{await prev(...a);await f(...a)}:f}find(p){if(p(this))return this;for(const n of this.children){const v=n.find?.(p);if(v)return v}}text(){return this.textContent+this.children.map(x=>x.text?.()??'').join(' ')}}
 const i=statsNew.indexOf('function xl5RegionalPanel(data)'),j=statsNew.indexOf('\nlet{empl',i),render=new Function('document','location','fetch',statsNew.slice(i,j)+';return xl5RegionalPanel;')({createElement:t=>new Node(t)},{pathname:'/api/world/world63/society'},async url=>req(url.split('?')[1]));
 const panel=render({epochId,epochAt,regions:[{id:'YD',name:'全国',tier:'federal',observations:[]}],period:{closedStart:null}});
 const button=panel.find(n=>n.attrs['aria-label']==='读取全国历史首日家庭车辆模型');assert(button);assert.equal((await counts()).mobilityCalls,before);await button.events.click();assert.equal((await counts()).mobilityCalls,before+1);assert.match(panel.text(),/7,475,851/);assert.match(panel.text(),/607,396/);assert.match(panel.text(),/历史首日家庭车辆模型（情景估算）/);assert.match(panel.text(),/最新已封存日为第 3 日/);assert.match(panel.text(),/6,779,215/);assert.match(panel.text(),/584,156/);assert.match(panel.text(),/\+597,089/);assert.match(panel.text(),/历史第1日 → 第2日家庭车辆对照/);assert.match(panel.text(),/296\/296原封存检查点/);assert.match(panel.text(),/正式登记私家车、驾照、停车权和实际车程/);assert.match(panel.text(),/不会从正式联邦币/);
 assert.equal((await db.prepare('SELECT version FROM society_world').first()).version,head.worldVersion);assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,1);assert.equal((await archive.list()).objects.length,7);assert.equal((await counts()).clockCalls,0);
 
 const cb=(await counts()).costQueries;assert.equal(cb,0);
 const costQ=base+'&manufacturing-costs=1';
 assert.equal((await req(costQ,'nonowner')).status,403);assert.equal((await req(costQ,'isolated-owner','text/html')).status,400);
 for(const invalid of [base+'&manufacturing-costs=0',base+'&manufacturing-costs=2',base+'&manufacturing-costs=1&trend=7',base+'&manufacturing-costs=1&mobility=1',base+'&manufacturing-costs=1&area=YD',base+'&manufacturing-costs=1&manufacturing-costs=1','feed=national-statistics&section=population&manufacturing-costs=1'])assert.equal((await req(invalid)).status,400,invalid);
 assert.equal((await counts()).costQueries,0);
 const ct=performance.now(),cr=await req(costQ),cost=await cr.json();assert.equal(cr.status,200,JSON.stringify(cost));const costLatency=Math.round(performance.now()-ct);
 assert.equal(cost.coverage.verified,4);assert.equal(cost.coverage.excluded,5);assert.equal(cost.regions.length,76);
 const national=cost.regions.find(x=>x.id==='YD'),city=cost.regions.find(x=>x.id==='YD-XL-XLC'),state=cost.regions.find(x=>x.id==='YD-XL');
 assert.deepEqual(national.current,city.current);assert.deepEqual(national.current,state.current);
 assert.equal(national.current.production.factoryCashOut,110);assert.equal(national.current.production.npcWagePosted,32);assert.equal(national.current.production.playerWageEscrow,12);
 assert.equal(national.current.shipment.buyerCost,32);assert.equal(national.current.shipment.salesRevenue,30);assert.equal(cost.gdp,null);assert.equal(cost.district,null);assert.equal(cost.actualPlayerPayroll,null);assert.equal(national.closed,null);
 assert(!cost.regions.some(x=>x.tier==='district'));assert.equal(cost.regions.find(x=>x.id==='YD-XL-02').status,'unknown-no-matched-evidence');assert(!JSON.stringify(cost).includes('"P"'));
 for(const mode of ['cost-tamper','cost-head'])assert.equal((await req(costQ,'isolated-owner','application/json',mode)).status,503);
 const cBefore=(await counts()).costQueries;
 const costUI=render({epochId,epochAt,regions:[{id:'YD',name:'全国',tier:'federal',observations:[]},{id:'YD-XL-XLC',name:'喜乐城',tier:'city',observations:[]},{id:'YD-XL-XLC-YX',name:'银杏区',tier:'district',observations:[]}],period:{closedStart:null}});
 const costButton=costUI.find(n=>n.attrs['aria-label']==='读取正式地区制造成本'),selector=costUI.find(n=>n.attrs['aria-label']==='正式经济地区');
 assert(costButton);assert.equal((await counts()).costQueries,cBefore);await costButton.events.click();
 assert.equal((await counts()).costQueries,cBefore+1);assert.match(costUI.text(),/工厂实际资金流出/);assert.match(costUI.text(),/110 联邦币/);assert.match(costUI.text(),/原社会NPC实际资金到账/);assert.match(costUI.text(),/玩家工资预留/);
 selector.value='YD-XL-XLC';await selector.events.change();assert.match(costUI.text(),/喜乐城/);assert.match(costUI.text(),/110 联邦币/);assert.equal((await counts()).costQueries,cBefore+1);
 selector.value='YD-XL-XLC-YX';selector.events.change();assert.match(costUI.text(),/制造成本未知/);assert.equal(costButton.disabled,true);assert.equal((await counts()).costQueries,cBefore+1);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_entities').first()).n,1);
 assert.equal((await db.prepare('SELECT version FROM society_world').first()).version,head.worldVersion);
 console.log(JSON.stringify({mfgExactR882Preserved:true,candidateSha:sha(statsNew),candidateBytes:Buffer.byteLength(statsNew),ownerOnly:true,strictQuery:true,actualOriginalReceipts:4,excluded:5,producerOut:110,npcPosted:32,playerEscrow:12,shipmentBuyer:32,shipmentSeller:30,cityStateNationalConservation:true,districtUnknown:true,noDefaultCalls:true,noRegionRequery:true,domActualClick:true,existingMobilityTrendRetained:true,tamperedBatchRejected:true,headChangeRejected:true,latencyMs:costLatency,formalWrites:0}));
 console.log(JSON.stringify({actualPackedOwner:true,actualCore:true,actualStatistics:true,actualNamedRpc:true,candidateStatisticsSha:sha(statsNew),candidateStatisticsBytes:Buffer.byteLength(statsNew),ownerOnly:true,noDefaultCalls:true,strictQuery:true,sourceDay:1,latestSealedDay:3,scenarioVehicles:r.scenarioVehicles,scenarioCarLegs:r.scenarioCarLegs,comparisonStockStable:true,operableDay2:r.comparison.days[1].scenarioOperableVehicles,carLegsDay2:r.comparison.days[1].scenarioCarLegs,verifiedDistricts:296,stableRosterPersons:25000000,candidateOwnerModuleSha:sha(mobility),candidateOwnerModuleBytes:Buffer.byteLength(mobility),lazyModuleSha:sha(lazy),lazyModuleBytes:Buffer.byteLength(lazy),localReadyMs:readyMs,statisticsSmallerThanR882:Buffer.byteLength(statsNew)<Buffer.byteLength(stats),actualUiClick:true,existingTrendRetained:true,tamperRejected:true,privateFieldsFiltered:true,latencyMs:latency,formalWrites:0}));
}finally{await mf.dispose()}

