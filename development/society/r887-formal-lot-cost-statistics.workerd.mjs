import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeR887ManufacturingLotCosts,undoR887ManufacturingLotCosts} from './r887-formal-lot-cost-statistics-compose.mjs';
import {prepareFormalLot,reserveFormalLot,inspectFormalLot} from './world63-formal-manufacturing-lots.mjs';
import {offerFormalBatchFreight,chooseFormalBatchFreight,dispatchFormalBatchFreight,markFormalBatchArrival,markFormalBatchMaterialConsumed} from './world63-formal-batch-freight.mjs';
const [sourceDir,actualFixture,laterFixture,miniflare,statsPath,manufacturingPath,lazyPath,farmModulePath,farmOriginalPath]=process.argv.slice(2);
const {captureFormalManufacturing:cap,deriveFormalManufacturingReceipt:derive,appendFormalManufacturingReceipt:append}=await import(pathToFileURL(manufacturingPath));
const read=p=>fs.readFileSync(p),sha=b=>createHash('sha256').update(b).digest('hex'),parts=n=>Buffer.concat([0,1,2,3].map(i=>read(path.join(actualFixture,n+'.'+String(i).padStart(3,'0')))));
const host=read(path.join(sourceDir,'national-life-official-owner.mjs')).toString(),core=read(path.join(sourceDir,'national-life.mjs')).toString(),candidate=host,mobility=read(path.join(sourceDir,'world63-national-life-mobility-historical-day1.mjs')).toString(),stats=read(statsPath).toString(),statsNew=composeR887ManufacturingLotCosts(stats),lazy=read(lazyPath).toString(),farmModule=read(farmModulePath).toString(),lotModule=read(new URL('./world63-manufacturing-lot-cost-owner-read.mjs',import.meta.url)).toString();
assert.equal(sha(core),'f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6');assert.equal(sha(candidate),'068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe');assert.equal(undoR887ManufacturingLotCosts(statsNew),stats);assert.equal(sha(mobility),'47a05e8d5d6feb26af335f3e24d3be1bf785e5fe1e8c869de74c9f0bf9c152c6');assert.equal(sha(lazy),'aa1d2eb0109b4700888f8f7b1b6bb050c377d537506e381623c844d2c1322ee3');assert.equal(sha(farmModule),'8ff570751a4d48284e0677a673976cf6be08ad3a7d092bffd185f1a050c01c99');assert.equal(sha(statsNew),'84efdbf0cb5ddd99cf8e8f5e665147ede89627d449ae135de6252ee9d2f86abf');assert.equal(sha(lotModule),'d1e009083670895dd178e628a8570231f04a94c4d8faa4c673eb71a0cf8b948a');
const {Miniflare}=await import(pathToFileURL(miniflare)),progress=read(path.join(laterFixture,'r880progress')),p=JSON.parse(progress),{root,epochId,epochAt}=p,head={root,epochId,epochAt,worldVersion:6582,worldMs:1805007644290},prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
const entries=[[prefix+'progress',progress],[prefix+'reports/1',parts('report1')],[prefix+'reports/2',parts('report2')],[prefix+'national-life/'+root+'/1/complete',read(path.join(actualFixture,'complete1'))],[prefix+'national-life/'+root+'/2/complete',read(path.join(actualFixture,'complete2'))],[prefix+'reports/3',Buffer.concat([0,1,2,3,4].map(i=>read(path.join(laterFixture,'r880report3.'+i))))],[prefix+'national-life/'+root+'/3/complete',read(path.join(laterFixture,'r880complete3'))]];
assert.equal(sha(entries[1][1]),'7dab0384e6ae7940e564c8f70a3998db34ed48714d3e85b7d649d4436be0d1b2');assert.equal(sha(entries[3][1]),'8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4');assert.equal(sha(entries[2][1]),'9912ee6c982c1a6e065117d303d3d5dcf1018df94de57d31d8103cfa2d3bda2f');assert.equal(sha(entries[4][1]),'3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820');assert.equal(sha(entries[5][1]),p.reportHash);assert.equal(sha(entries[6][1]),p.closedHash);assert.equal(p.day,4);
const modules=[['national-life-official-owner.mjs',candidate],['national-life.mjs',core],['world63-national-life-mobility-historical-day1.mjs',mobility]].map(([file,contents])=>({path:path.join(sourceDir,file),type:'ESModule',contents}));
const bindings={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt),WORLD63_NATIONAL_LIFE_PUBLIC_REGION:'owner-approved-model-region-v1',XILE_OWNER_UID:'isolated-owner'};
const wrapper=`import {fetchNationalStatistics} from './world63-statistics-runtime.mjs';
let mobilityCalls=0,trendCalls=0,clockCalls=0,costQueries=0,farmQueries=0,lotQueries=0;
export default {async fetch(r,e){
 const url=new URL(r.url);
 if(url.pathname==='/fixture-count')return Response.json({mobilityCalls,trendCalls,clockCalls,costQueries,farmQueries,lotQueries});
 const mode=r.headers.get('X-Test-Mode'),service={readHistoricalMobility:async q=>{mobilityCalls++;const v=await e.OWNER.readHistoricalMobility(q);if(mode==='tamper'&&v)return {...v,scenarioVehicles:v.scenarioVehicles+1};if(mode==='foreign'&&v)return {...v,sourceSeal:'a'.repeat(64)};if(mode==='extra'&&v)return {...v,privateRows:['blocked'],comparison:{...v.comparison,privateRows:['blocked'],days:v.comparison.days.map(d=>({...d,privateRows:['blocked']}))}};if(mode==='comparison-tamper'&&v?.comparison){const c=structuredClone(v.comparison);c.days[1].scenarioOperableVehicles++;c.days[1].unfundedUpkeepVehicles--;return {...v,comparison:c}}if(mode==='comparison-hash'&&v?.comparison)return {...v,comparison:{...v.comparison,stableRosterManifest:'a'.repeat(64)}};return v;},readTrend:async q=>{trendCalls++;return e.OWNER.readTrend(q)},readEconomy:q=>e.OWNER.readEconomy(q)};
 const rawDb=e.XILE_DB,wrappedDb={
 prepare(sql){if(sql.includes("npcWagePosted")&&sql.includes("factoryCashOut"))costQueries++;if(sql.includes("matchedSeedCashPaid")&&sql.includes("harvestObserved"))farmQueries++;if(sql.includes("transferProof AS MATERIALIZED")&&sql.includes("inspectionCommand"))lotQueries++;return rawDb.prepare(sql)},
 async batch(q){const rows=await rawDb.batch(q);
 if(mode==='cost-tamper'&&rows[1]?.results?.[0]?.groups){const g=JSON.parse(rows[1].results[0].groups);g[0].factoryCashOut++;rows[1].results[0].groups=JSON.stringify(g)}
 if(mode==='cost-head'&&rows[2]?.results?.[0])rows[2].results[0].ok=0;
 if(mode==='farm-tamper'&&rows[1]?.results?.[0]?.groups){const g=JSON.parse(rows[1].results[0].groups);g[0].matchedSeedCashPaid++;rows[1].results[0].groups=JSON.stringify(g)}
 if(mode==='farm-head'&&rows[2]?.results?.[0])rows[2].results[0].ok=0;
 if(mode==='lot-tamper'&&rows[1]?.results?.[0]?.lots)rows[1].results[0].lots='[]';
 if(mode==='lot-transfer-tamper'&&rows[1]?.results?.[0]?.transfers){const a=JSON.parse(rows[1].results[0].transfers);a[0].transfer.sourcePayment++;rows[1].results[0].transfers=JSON.stringify(a)}
 if(mode==='lot-head'&&rows[2]?.results?.[0])rows[2].results[0].ok=0;
 return rows}}
 const ee=new Proxy(e,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_ECONOMY'?service:k==='XILE_DB'?wrappedDb:Reflect.get(t,k)}});
 return fetchNationalStatistics(r,ee,{authorize:async req=>req.headers.get('X-Test-Uid'),readClock:async()=>{clockCalls++;return null}});
}}`;
const started=performance.now();const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
{name:'owner',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules,bindings,r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'archive',WORLD63_NATIONAL_LIFE_INPUTS:'inputs'},d1Databases:{XILE_DB:'isolated'}},
{name:'consumer',compatibilityDate:'2025-04-01',modulesRoot:sourceDir,modules:[{path:path.join(sourceDir,'test-only-statistics.mjs'),type:'ESModule',contents:wrapper},{path:path.join(sourceDir,'world63-statistics-runtime.mjs'),type:'ESModule',contents:statsNew},{path:path.join(sourceDir,'world63-history-mobility-owner-read.mjs'),type:'ESModule',contents:lazy},{path:path.join(sourceDir,'world63-farm-cost-owner-read.mjs'),type:'ESModule',contents:farmModule},{path:path.join(sourceDir,'world63-manufacturing-lot-cost-owner-read.mjs'),type:'ESModule',contents:lotModule}],bindings,d1Databases:{XILE_DB:'isolated'},serviceBindings:{OWNER:{name:'owner',entrypoint:'NationalLifeEconomy'}}}]});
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

 assert.equal((await counts()).farmQueries,0);
 const farmOriginalText=read(farmOriginalPath).toString();
 assert.equal(sha(farmOriginalText),'406b32e21aad463cd6d90fbff07df794a9f9221bab3393dc84d9fab4ac61ac67');
 const original=new Function(farmOriginalText+';return _farm63;')(),farmStart=epochAt+2*86400000;
 const scope='a'.repeat(64),otherScope='b'.repeat(64),spot={room:'district-0-10:1',x:420,y:250,vehicle:0},farmState={now:0,firms:Array.from({length:11},()=>null)};
farmState.firms[10]={city:0,sector:10,open:true,sealed:false,cash:1000,stock:5,farmSeeds:0,farmProduce:{}};
const farmPlayer={basket:{'小白菜':2},farmBeds:{},farmRevision:0};let playerCash=100,version=3;
const farmReceipts=[];const receipt=(actor,a,when,d)=>farmReceipts.push([actor,a.request,JSON.stringify(a),d,version++,when]);
function doFarm(op,extra,when,request){
 farmState.now=when;const a={type:'produce',op,city:0,item:'小白菜',revision:farmPlayer.farmRevision,scope,request,...extra},f=farmState.firms[10],before=f.cash;
 const [delta]=original.farmTrade(farmState,farmPlayer,a,spot,(ok,msg)=>{if(!ok)throw Error(msg)});assert.equal(f.cash+delta,before);
 playerCash+=delta;assert.equal(f.cash+playerCash,1100);
 receipt('fixture-person',a,when,delta);return a;
}
// First purchased seed belongs to prior period; harvest to current.
// Opening basket already held two units not from this batch.
const plant1=doFarm('plant',{slot:0,source:'farm',price:4},farmStart-13*60000,'plant1');
assert.equal(farmPlayer.basket['小白菜'],2);
doFarm('reap',{slot:0,batch:plant1.revision+1},farmStart+60000,'reap1');assert.equal(farmPlayer.basket['小白菜'],5);
doFarm('deliver',{quantity:2,expected:5,price:2},farmStart+2*60000,'sale1');assert.equal(farmPlayer.basket['小白菜'],3);
const retained=doFarm('plant',{slot:0,source:'basket',price:0,expected:3},farmStart+3*60000,'retained');
const paid=doFarm('plant',{slot:1,source:'farm',price:4},farmStart+4*60000,'plant2');
doFarm('reap',{slot:0,batch:retained.revision+1},farmStart+16*60000,'reap2');
doFarm('reap',{slot:1,batch:paid.revision+1},farmStart+17*60000,'reap3');
assert.equal(farmPlayer.basket['小白菜'],8);
doFarm('deliver',{quantity:5,expected:8,price:2},farmStart+18*60000,'sale2');assert.equal(farmPlayer.basket['小白菜'],3);
// Actual owner refuses a bad bid without mutating any stock or balance.
const beforeBad=JSON.stringify({farmState,farmPlayer});assert.throws(()=>original.farmTrade(farmState,farmPlayer,{type:'produce',op:'deliver',city:0,item:'小白菜',revision:farmPlayer.farmRevision,quantity:1,expected:3,price:99},spot,(ok,msg)=>{if(!ok)throw Error(msg)}));
assert.equal(JSON.stringify({farmState,farmPlayer}),beforeBad);
assert.equal(farmState.firms[10].cash,994);assert.equal(playerCash,106);
assert.equal(farmState.firms[10].farmProduce['小白菜'],6);
// Disputed, malformed historical rows inserted solely for negative reader tests.
const forgedFarm=(actor,op,extra,when,d,request)=>receipt(actor,{type:'produce',op,city:0,item:'小白菜',scope,revision:0,request,...extra},when,d);
function genuineOtherPlant(actor,request){
 const ownState={now:farmStart+100000,firms:Array.from({length:11},()=>null)},ownPlayer={basket:{},farmBeds:{},farmRevision:0};
 ownState.firms[10]={city:0,sector:10,open:true,sealed:false,cash:100,stock:1,farmSeeds:0,farmProduce:{}};
 const a={type:'produce',op:'plant',city:0,item:'小白菜',scope,revision:0,request,slot:0,source:'farm',price:4};
 const [delta]=original.farmTrade(ownState,ownPlayer,a,spot,(ok,msg)=>{if(!ok)throw Error(msg)});
 assert.equal(delta,-4);assert.equal(ownState.firms[10].cash,104);receipt(actor,a,ownState.now,delta);
}
genuineOtherPlant('early','early-plant');
forgedFarm('early','reap',{slot:0,batch:1,revision:1},farmStart+100001,0,'early-reap');
genuineOtherPlant('scope','scope-plant');
forgedFarm('scope','reap',{slot:0,batch:1,revision:1,scope:otherScope},farmStart+100000+15*60000,0,'scope-reap');
forgedFarm('duplicate','deliver',{quantity:1,expected:1,price:2},farmStart+200000,2,'dup1');
forgedFarm('duplicate','deliver',{quantity:1,expected:1,price:2},farmStart+300000,2,'dup2');
forgedFarm('wrongprice','deliver',{quantity:1,expected:1,price:99},farmStart+200000,99,'wrong-price');
forgedFarm('expected','deliver',{quantity:2,expected:1,price:2},farmStart+200000,4,'wrong-expected');
forgedFarm('wrongcity','reap',{slot:0,batch:1,revision:1,city:1},farmStart+100000+15*60000,0,'wrong-city');

 for(const row of farmReceipts)await db.prepare('INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES(?,?,?,?,?,?)').bind(...row).run();
 const fQ=base+'&farm-costs=1';
 assert.equal((await req(fQ,'nonowner')).status,403);assert.equal((await req(fQ,'isolated-owner','text/html')).status,400);
 for(const invalid of [base+'&farm-costs=0',base+'&farm-costs=2',base+'&farm-costs=1&trend=7',base+'&farm-costs=1&mobility=1',base+'&farm-costs=1&manufacturing-costs=1',base+'&farm-costs=1&area=YD',base+'&farm-costs=1&farm-costs=1','feed=national-statistics&section=population&farm-costs=1'])assert.equal((await req(invalid)).status,400,invalid);
 assert.equal((await counts()).farmQueries,0);
 const ft=performance.now(),fr=await req(fQ),farm=await fr.json(),farmLatency=Math.round(performance.now()-ft);assert.equal(fr.status,200,JSON.stringify(farm));assert.equal(farm.regions.length,76);
 assert.deepEqual(farm.coverage,{scannedReceipts:18,seedObserved:4,seedVerified:4,buybackObserved:6,buybackVerified:2,harvestObserved:6,harvestVerified:3});
 const fn=farm.regions.find(x=>x.id==='YD'),fc=farm.regions.find(x=>x.id==='YD-XL-XLC'),fsr=farm.regions.find(x=>x.id==='YD-XL');
 assert.deepEqual(fn.current,fc.current);assert.deepEqual(fn.current,fsr.current);assert.equal(fn.closed,null);
 assert.equal(fn.current.seedSales.cashIn,16);assert.equal(fn.current.buyback.cashOut,14);assert.equal(fn.current.buyback.acquiredUnits,7);
 assert.equal(fn.current.harvest.batches,3);assert.equal(fn.current.harvest.catalogYieldUnits,9);assert.equal(fn.current.harvest.matchedPurchasedSeedCashPaid,8);assert.equal(fn.current.harvest.retainedSeedBatches,1);assert.equal(fn.current.harvest.retainedSeedCostBasis,null);assert.equal(fn.current.harvest.totalProductionCost,null);assert.equal(fn.current.harvest.realizedBatchSales,null);
 assert.equal(farm.costOfGoodsSold,null);assert.equal(farm.actualFirmProfit,null);assert.equal(farm.actualFarmProfit,null);assert.equal(farm.gdp,null);assert.equal(farm.district,null);assert(!JSON.stringify(farm).includes('fixture-person'));
 assert.equal(farm.regions.find(x=>x.id==='YD-XL-02').status,'unknown-no-matched-evidence');assert(!farm.regions.some(x=>x.tier==='district'));
 for(const mode of ['farm-tamper','farm-head'])assert.equal((await req(fQ,'isolated-owner','application/json',mode)).status,503);
 const fBefore=(await counts()).farmQueries;
 const farmUI=render({epochId,epochAt,regions:[{id:'YD',name:'全国',tier:'federal',observations:[]},{id:'YD-XL-XLC',name:'喜乐城',tier:'city',observations:[]},{id:'YD-XL-XLC-YX',name:'银杏区',tier:'district',observations:[]}],period:{closedStart:null}});
 const farmButton=farmUI.find(n=>n.attrs['aria-label']==='读取正式地区农业成本'),farmSelector=farmUI.find(n=>n.attrs['aria-label']==='正式经济地区');
 assert(farmButton);assert.equal((await counts()).farmQueries,fBefore);await farmButton.events.click();assert.equal((await counts()).farmQueries,fBefore+1);
 assert.match(farmUI.text(),/种苗柜台实际收款/);assert.match(farmUI.text(),/16 联邦币/);assert.match(farmUI.text(),/农场收购库存实际支出/);assert.match(farmUI.text(),/14 联邦币/);assert.match(farmUI.text(),/已匹配收获批次的购种投入/);assert.match(farmUI.text(),/8 联邦币/);assert.match(farmUI.text(),/收付款差额不是净利润/);
 farmSelector.value='YD-XL-XLC';await farmSelector.events.change();assert.match(farmUI.text(),/喜乐城/);assert.match(farmUI.text(),/14 联邦币/);assert.equal((await counts()).farmQueries,fBefore+1);
 farmSelector.value='YD-XL-XLC-YX';await farmSelector.events.change();assert.match(farmUI.text(),/农业成本未知/);assert.equal(farmButton.disabled,true);assert.equal((await counts()).farmQueries,fBefore+1);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,18);assert.equal((await db.prepare('SELECT version FROM society_world').first()).version,head.worldVersion);
 console.log(JSON.stringify({actualR885Stats:true,candidateSha:sha(statsNew),candidateBytes:Buffer.byteLength(statsNew),farmModuleSha:sha(farmModule),farmModuleBytes:Buffer.byteLength(farmModule),actualOriginalFarmOperations:10,ownerOnly:true,strictQuery:true,seedVerified:4,buybackVerified:2,harvestVerified:3,paidSeedCashMatched:8,seedCashIn:16,buybackCashOut:14,buybackUnits:7,harvestYield:9,retainedCostUnknown:true,pooledSaleUnassigned:true,cityStateNationalConservation:true,districtUnknown:true,noDefaultCalls:true,noRegionRequery:true,domActualClick:true,tamperedBatchRejected:true,headChangeRejected:true,latencyMs:farmLatency,formalWrites:0}));

 assert.equal((await counts()).lotQueries,0);
 const lotFixture=(()=>{const createdAt=epochAt+2*86400000,baseTick=Math.floor(createdAt/14400000);
 const spot={room:'district-0-7:1',x:240,y:230},atWork=()=>true,ctx={spot,atWork};
const s={now:createdAt,tick:baseTick,treasury:1000,firms:Array.from({length:19},()=>null),people:{O:{cid:'operator-cid',generation:1,firm:7,role:0,work:{done:false,elapsed:100,last:createdAt,escrow:0},energy:100},I:{cid:'inspector-cid',generation:2,firm:7,role:2,work:{done:false,elapsed:100,last:createdAt,escrow:0},energy:100}}};
s.firms[7]={name:'factory',city:0,sector:7,open:true,cash:1000,stock:5,material:0,orders:0,staff:['O','I']};
s.firms[8]={name:'carrier-and-local-source',city:0,sector:8,open:true,cash:1000,stock:10,orders:0};
s.firms[18]={name:'downstream-bakery',city:1,sector:6,open:true,cash:1000,stock:0,material:0,received:0,contract:7};
const q={firmIndex:7,role:0,actor:{kind:'player',id:'O'},sourceIndex:8,sourceMode:'local-stock'};
const prep=prepareFormalLot(s,'O',7,'actual-prod',ctx);assert(prep.ok);const before=cap(s,q);assert(before);
// Exact canonical local source payment, stock output, public fee and operator reserve.
s.firms[7].cash-=44;s.firms[7].stock+=2;s.firms[8].cash+=30;s.firms[8].stock--;s.firms[8].orders++;s.treasury+=2;s.people.O.work.done=true;s.people.O.work.escrow=12;
const r=derive(before,cap(s,q),{operationId:'actual-prod',expectedPay:12});assert(r);s.firms[7].manufacturingEvidence=append([],r);
const held=reserveFormalLot(s,'O',7,prep,r,ctx);assert(held.ok);assert.equal(s.firms[7].stock,5);
s.now+=1000;const inspectAt=s.now;
assert.equal(inspectFormalLot(s,'I',7,held.lotId,16,ctx).ok,true);assert.equal(s.firms[7].cash,940);
assert.equal(offerFormalBatchFreight(s,'I',7,18,held.lotId,'offer',ctx).ok,true);
const choice=chooseFormalBatchFreight(s,18);assert.equal(choice.lotId,held.lotId);
assert.equal(dispatchFormalBatchFreight(s,choice,8,()=>{const b=s.firms[18],f=s.firms[7],truck=s.firms[8];b.cash-=33;f.cash+=30;truck.cash+=3;f.stock--;f.orders++;b.freight={carrier:8,source:7,due:s.tick+1,delayed:false}}).ok,true);
const b=s.firms[18],order=b.freight;s.tick++;s.now=s.tick*14400000;b.material++;b.received++;
assert.equal(markFormalBatchArrival(s,18,order,0,0),true);delete b.freight;
s.tick++;s.now=s.tick*14400000;b.material--;
assert.equal(markFormalBatchMaterialConsumed(s,18,1),true);
const l=s.firms[7].formalManufacturingLots[0];assert.equal(l.held,1);assert.equal(l.shipped,1);assert.equal(l.freightTransfers[0].status,'consumed');
assert.equal(s.firms[7].cash,970);assert.equal(s.firms[8].cash,1033);assert.equal(s.firms[18].cash,967);
// All cash movements conserve against originally reserved wages and public fee.
assert.equal(s.firms[7].cash+s.firms[8].cash+s.firms[18].cash+s.people.O.work.escrow+s.people.I.work.escrow+s.treasury,4000);

 return {s,l,createdAt,inspectAt};})();
 for(const id of [7,8,18])await db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('firms',?,?,?)").bind(String(id),head.worldVersion,JSON.stringify(lotFixture.s.firms[id])).run();
 for(const [id,p] of Object.entries(lotFixture.s.people))await db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('people',?,?,?)").bind(id,head.worldVersion,JSON.stringify(p)).run();
 await db.prepare("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES(?,?,?,?,?,?)").bind('O','actual-prod',JSON.stringify({type:'duty',op:'manufacturing-batch',request:'actual-prod'}),0,3,lotFixture.createdAt).run();
 await db.prepare("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES(?,?,?,?,?,?)").bind('I','actual-inspect',JSON.stringify({type:'duty',op:'manufacturing-inspect',lotId:lotFixture.l.id,request:'actual-inspect'}),0,4,lotFixture.inspectAt).run();
 const lotQ=base+'&manufacturing-lots=1';
 assert.equal((await req(lotQ,'nonowner')).status,403);assert.equal((await req(lotQ,'isolated-owner','text/html')).status,400);
 for(const invalid of [base+'&manufacturing-lots=0',base+'&manufacturing-lots=2',base+'&manufacturing-lots=1&trend=7',base+'&manufacturing-lots=1&mobility=1',base+'&manufacturing-lots=1&manufacturing-costs=1',base+'&manufacturing-lots=1&farm-costs=1',base+'&manufacturing-lots=1&area=YD',base+'&manufacturing-lots=1&manufacturing-lots=1','feed=national-statistics&section=population&manufacturing-lots=1'])assert.equal((await req(invalid)).status,400,invalid);
 assert.equal((await counts()).lotQueries,0);
 const lt=performance.now(),lr=await req(lotQ),lot=await lr.json(),lotLatency=Math.round(performance.now()-lt);assert.equal(lr.status,200,JSON.stringify(lot));assert.equal(lot.regions.length,76);
 assert.deepEqual(lot.coverage,{firmsScanned:4,receiptsScanned:20,observedLots:1,verifiedLots:1,observedFreightTags:1,verifiedFreightTags:1});
 const ln=lot.regions.find(x=>x.id==='YD'),lc=lot.regions.find(x=>x.id==='YD-XL-XLC'),lb=lot.regions.find(x=>x.id==='YD-XL-02'),ls=lot.regions.find(x=>x.id==='YD-XL');
 assert.deepEqual(ln.cost,lc.cost);assert.deepEqual(ln.cost,ls.cost);assert.equal(lb.cost,null);
 assert.deepEqual(ln.freight,lc.freight);assert.deepEqual(ln.freight,lb.freight);assert.equal(ls.freight.length,1);assert.equal(ln.freight.length,1);assert.equal(ln.cost.units,2);assert.equal(ln.cost.held,1);assert.equal(ln.cost.shipped,1);
 assert.equal(ln.cost.rawPurchaseCash,30);assert.equal(ln.cost.processingFee,2);assert.equal(ln.cost.operatorWageEscrow,12);assert.equal(ln.cost.inspectionWageEscrow,16);assert.equal(ln.cost.knownBookedCashOut,60);assert.equal(ln.cost.verifiedFreightUnits,1);
 assert.equal(ln.freight[0].status,'consumed');assert.equal(ln.freight[0].sourcePayment,30);assert.equal(ln.freight[0].carrierFee,3);assert.equal(ln.freight[0].buyerDispatchCost,33);
 assert.equal(lot.costOfGoodsSold,null);assert.equal(lot.paidPayroll,null);assert.equal(lot.totalProductionCost,null);assert.equal(lot.netProfit,null);assert.equal(lot.gdp,null);assert.equal(lot.district,null);assert(!JSON.stringify(lot).includes('operator-cid')&&!JSON.stringify(lot).includes(lotFixture.l.id));
 for(const mode of ['lot-tamper','lot-head'])assert.equal((await req(lotQ,'isolated-owner','application/json',mode)).status,503);
 const rejected=await(await req(lotQ,'isolated-owner','application/json','lot-transfer-tamper')).json();assert.equal(rejected.coverage.verifiedFreightTags,0);assert.equal(rejected.regions.find(x=>x.id==='YD').cost.unresolvedShippedUnits,1);assert.equal(rejected.regions.find(x=>x.id==='YD').freight.length,0);
 const lBefore=(await counts()).lotQueries;
 const lotUI=render({epochId,epochAt,regions:[{id:'YD',name:'全国',tier:'federal',observations:[]},{id:'YD-XL-XLC',name:'喜乐城',tier:'city',observations:[]},{id:'YD-XL-02',name:'云埠市',tier:'city',observations:[]},{id:'YD-XL-XLC-YX',name:'银杏区',tier:'district',observations:[]}],period:{closedStart:null}});
 const lotButton=lotUI.find(n=>n.attrs['aria-label']==='读取制造批次与跨城交付成本'),lotSelector=lotUI.find(n=>n.attrs['aria-label']==='正式经济地区');
 assert(lotButton);assert.equal((await counts()).lotQueries,lBefore);await lotButton.events.click();assert.equal((await counts()).lotQueries,lBefore+1);
 assert.match(lotUI.text(),/已核验记账资金流出/);assert.match(lotUI.text(),/60 联邦币/);assert.match(lotUI.text(),/操作员工资托管/);assert.match(lotUI.text(),/独立质检员工资托管/);assert.match(lotUI.text(),/下游实际耗用/);assert.match(lotUI.text(),/卖方原收款 30 联邦币/);assert.match(lotUI.text(),/初始承运费 3 联邦币/);assert.match(lotUI.text(),/买方原发运支付 33 联邦币/);
 lotSelector.value='YD-XL-XLC';await lotSelector.events.change();assert.match(lotUI.text(),/60 联邦币/);assert.equal((await counts()).lotQueries,lBefore+1);
 lotSelector.value='YD-XL-02';await lotSelector.events.change();assert.match(lotUI.text(),/下列收货不是本地产出/);assert.match(lotUI.text(),/买方原发运支付 33 联邦币/);assert.equal((await counts()).lotQueries,lBefore+1);
 lotSelector.value='YD-XL-XLC-YX';await lotSelector.events.change();assert.match(lotUI.text(),/制造批次成本未知/);assert.equal(lotButton.disabled,true);assert.equal((await counts()).lotQueries,lBefore+1);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,20);assert.equal((await db.prepare('SELECT version FROM society_world').first()).version,head.worldVersion);
 console.log(JSON.stringify({actualR887Stats:true,candidateSha:sha(statsNew),candidateBytes:Buffer.byteLength(statsNew),lotModuleSha:sha(lotModule),lotModuleBytes:Buffer.byteLength(lotModule),actualOriginalLotFreightOwners:true,ownerOnly:true,strictQuery:true,lotUnits:2,held:1,shipped:1,rawCash:30,fee:2,operatorEscrow:12,inspectorEscrow:16,knownBookedCashOut:60,sellerPayment:30,carrierFee:3,buyerDispatchCost:33,downstreamConsumed:true,cityStateNationalConservation:true,buyerInboundNotProduction:true,districtUnknown:true,noDefaultCalls:true,noRegionRequery:true,domActualClick:true,tamperedBatchRejected:true,tamperedTransferExcluded:true,headChangeRejected:true,latencyMs:lotLatency,formalWrites:0}));
 console.log(JSON.stringify({mfgExactR882Preserved:true,candidateSha:sha(statsNew),candidateBytes:Buffer.byteLength(statsNew),ownerOnly:true,strictQuery:true,actualOriginalReceipts:4,excluded:5,producerOut:110,npcPosted:32,playerEscrow:12,shipmentBuyer:32,shipmentSeller:30,cityStateNationalConservation:true,districtUnknown:true,noDefaultCalls:true,noRegionRequery:true,domActualClick:true,existingMobilityTrendRetained:true,tamperedBatchRejected:true,headChangeRejected:true,latencyMs:costLatency,formalWrites:0}));
 console.log(JSON.stringify({actualPackedOwner:true,actualCore:true,actualStatistics:true,actualNamedRpc:true,candidateStatisticsSha:sha(statsNew),candidateStatisticsBytes:Buffer.byteLength(statsNew),ownerOnly:true,noDefaultCalls:true,strictQuery:true,sourceDay:1,latestSealedDay:3,scenarioVehicles:r.scenarioVehicles,scenarioCarLegs:r.scenarioCarLegs,comparisonStockStable:true,operableDay2:r.comparison.days[1].scenarioOperableVehicles,carLegsDay2:r.comparison.days[1].scenarioCarLegs,verifiedDistricts:296,stableRosterPersons:25000000,candidateOwnerModuleSha:sha(mobility),candidateOwnerModuleBytes:Buffer.byteLength(mobility),lazyModuleSha:sha(lazy),lazyModuleBytes:Buffer.byteLength(lazy),localReadyMs:readyMs,statisticsFarmDeferred:true,actualUiClick:true,existingTrendRetained:true,tamperRejected:true,privateFieldsFiltered:true,latencyMs:latency,formalWrites:0}));
}finally{await mf.dispose()}

