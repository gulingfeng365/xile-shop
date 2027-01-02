import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {territories} from '../../site/city2d-territories.js';
import {onlineSQL} from './world63-statistics-economy-sql.mjs';
import {regionalReceiptQuery,regionalManufacturingQuery,xl5RegionalBusinessSQL,periodBounds} from './world63-economy-regional-ledger-read.mjs';
import {buildRegionalEvidence,readRegionalEconomyEvidence,economicReceiptStatus,regionalEconomyAuthority} from './world63-economy-regional-evidence.mjs';
const n=new DatabaseSync(':memory:');
n.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
CREATE TABLE society_npc_economic_principals(principal_key TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,actor_revision INTEGER,created_world_ms INTEGER);
CREATE TABLE society_npc_economic_authorizations(principal_key TEXT,request_id TEXT,kind TEXT,delta INTEGER,world_version INTEGER,world_ms INTEGER,actor_revision INTEGER,firm_old TEXT,firm_next TEXT,actor_next TEXT);
CREATE TABLE bank_accounts(user_id TEXT,npc_principal_key TEXT);
CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,world_version INTEGER,city INTEGER,district TEXT,home_id TEXT);`);
const epoch=14400000,day=86400000,now=epoch+32*day,q={epochId:'national-initial-world.formal.v2',epochAt:epoch,worldVersion:10,worldMs:now,tick:Math.floor(now/14400000)};
const period=periodBounds(q),stamp=period.closedStart+day,city=territories.find(t=>t.tier==='city'),district=territories.find(t=>t.parentId===city.id&&t.tier==='district');
n.prepare('INSERT INTO society_world VALUES(1,?,?)').run(q.worldVersion,JSON.stringify({format:2,now,enterprises:{},development:{}}));
const receipt=(actor,id,cmd,delta,version,ms)=>n.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,id,typeof cmd==='string'?cmd:JSON.stringify(cmd),delta,version,ms);
receipt('',q.epochId,'initial-national-world',0,2,epoch);
receipt('u','farm',{type:'produce',op:'deliver',city:0,item:'作物',quantity:2,price:5},10,4,stamp);
receipt('u','fake',{type:'produce',op:'deliver',city:0,item:'作物',quantity:2,price:5},9,5,stamp);
receipt('u','housing',{type:'homeMarket',op:'rent',price:50},-50,6,stamp);
n.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?)').run('npc-economy:x',q.epochId,epoch,2,epoch);
n.prepare('INSERT INTO bank_accounts VALUES(NULL,?)').run('npc-economy:x');
n.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?,?,?)').run(q.epochId,epoch,3,0,district.id,'home-a');
const proof=n.prepare('INSERT INTO society_npc_economic_authorizations VALUES(?,?,?,?,?,?,?,?,?,?)');
receipt('npc-economy:x','rent','npc-rent',-20,7,stamp);
proof.run('npc-economy:x','rent','npc-rent',-20,6,stamp,0,JSON.stringify({city:0,cash:200}),JSON.stringify({city:0,cash:220}),JSON.stringify({lease:{home:'home-a'}}));
receipt('npc-economy:x','wage','npc-wage',30,8,stamp);
proof.run('npc-economy:x','wage','npc-wage',30,7,stamp,1,JSON.stringify({city:0,cash:220}),JSON.stringify({city:0,cash:190}),'{}');
const production={schema:'world63-formal-manufacturing-receipt-v1',formal:true,currency:'联邦币',operationId:'real-mfg',kind:'production',firmId:7,city:0,worldMs:stamp,publicFee:2,rawUsed:1,output:2,rawPurchase:30,wagePosted:10,wageEscrow:0,factoryCashDelta:-42};
n.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms','7',JSON.stringify({city:0,sector:7,name:'厂',ownership:'私营企业',manufacturingEvidence:[production,{...production,operationId:'bad-mfg',factoryCashDelta:-99}],pnl:{revenue:100,costs:20,wages:10,netProfit:70,period:Math.floor(now/14400000),periods:[{period:Math.floor(stamp/14400000),revenue:100,costs:20,wages:10,netProfit:70}],current:{revenue:0,wages:0,costs:0,netProfit:0},migrated:false}}),9);
const bsql=xl5RegionalBusinessSQL(onlineSQL.businessSQL);
assert.ok(bsql);
const business=n.prepare(bsql).get(q.epochId,q.epochAt,q.worldVersion,q.worldMs,q.tick,'{}','[]');
assert.equal(business.verified,1);
const query=(f,arg=q)=>{const x=f(arg);return n.prepare(x.sql).get(...x.params)};
const receipts=query(regionalReceiptQuery),manufacturing=query(regionalManufacturingQuery);
assert.equal(receipts.ready,1);assert.equal(manufacturing.verified,1);assert.equal(manufacturing.observed,2);
const report=buildRegionalEvidence(q,{business,receipts,manufacturing,limits:onlineSQL.limits,territories});
assert.equal(report.regions.length,372);assert.equal(report.gdpCents,null);assert.equal(report.formalMacroObservation,null);
const find=(id,metric)=>report.regions.find(x=>x.id===id).observations.find(x=>x.metric===metric);
assert.equal(find('YD','farm-buyback').amountCents,1000);
assert.equal(find(city.id,'farm-buyback').observedUnitPriceCents,500);
assert.equal(find(district.id,'farm-buyback'),undefined);
assert.equal(find('YD','player-housing-rent').amountCents,5000);
assert.equal(find(city.id,'player-housing-rent'),undefined);
assert.equal(find(district.id,'npc-rent').amountCents,2000);
assert.equal(find(city.id,'npc-rent').amountCents,2000);
assert.equal(find(city.id,'npc-wage').amountCents,3000);
assert.equal(find(city.id,'manufacturing-production').output,2);
assert.equal(find(city.id,'manufacturing-production').feeCents,200);
assert.equal(find(city.id,'business-closed-shift').profitCents,7000);
assert.equal(query(regionalReceiptQuery,{...q,worldVersion:9}).ready,0);
assert.equal(n.prepare(regionalReceiptQuery(q,1).sql).get(...regionalReceiptQuery(q,1).params).ready,0);
assert.equal(periodBounds({...q,worldMs:epoch+29*day}).closedStart,null);
assert.equal(economicReceiptStatus('request-1',{state:'settled',actionId:'request-1',version:9,worldMs:stamp,asOf:10},10,regionalEconomyAuthority).state,'settled');
assert.equal(economicReceiptStatus('request-1',{state:'settled',actionId:'request-1',version:9,worldMs:stamp,asOf:10},11,regionalEconomyAuthority).state,'pending');
assert.equal(economicReceiptStatus('request-1',{state:'pending'},10,regionalEconomyAuthority).state,'pending');
console.log('PASS: exact original PNL query plus geographic reconciliation, typed rent/wage, farm price, measured manufacturing, unresolved geography, no GDP, elapsed calendar separation and RT receipt status');


// Historical regression definitions (not official site acceptance).
const baseEvidence={business,receipts,manufacturing,limits:onlineSQL.limits,territories};
const parsedReceipts=JSON.parse(receipts.groups),parsedManufacturing=JSON.parse(manufacturing.groups);
for(const altered of [
 {receipts:{...receipts,groups:JSON.stringify([...parsedReceipts,parsedReceipts[0]])}},
 {manufacturing:{...manufacturing,groups:JSON.stringify([...parsedManufacturing,parsedManufacturing[0]])}},
 {receipts:{...receipts,groups:'[null]'}},
 {manufacturing:{...manufacturing,groups:'[null]'}},
 {territories:territories.map(t=>t.tier==='federal'?{...t,parentId:t.id}:t)},
]){
 assert.equal(buildRegionalEvidence(q,{...baseEvidence,...altered}),null);
}
const typedEvidence=buildRegionalEvidence(q,{...baseEvidence,receipts:{...receipts,groups:JSON.stringify(parsedReceipts.map(r=>({...r,feeCents:123456}))) }});
assert.equal(typedEvidence.elapsedClockVerified,false);
assert.equal(typedEvidence.basis,'recorded-world-ms-30-day-window');
assert.equal(typedEvidence.regions.find(r=>r.id==='YD').observations.find(o=>o.metric==='farm-buyback').feeCents,undefined);

const mutableHead={...q},mutableRegions=territories.map(t=>({...t})),mutableLimits={...onlineSQL.limits};
const adapter={prepare(sql){return {bind(...params){return {sql,params}}}},async batch(){
 mutableHead.worldVersion++;
 mutableRegions[0].parentId=mutableRegions[0].id;
 mutableLimits.firms=0;
 return [1,business,receipts,manufacturing,1].map(r=>({results:[r===1?{ok:1}:r]}));
}};
const pinned=await readRegionalEconomyEvidence(adapter,mutableHead,{businessSQL:onlineSQL.businessSQL,
 businessParams:[q.epochId,q.epochAt,q.worldVersion,q.worldMs,q.tick,'{}','[]'],limits:mutableLimits,territories:mutableRegions},regionalEconomyAuthority);
assert.equal(pinned.worldVersion,q.worldVersion);
assert.equal(pinned.regions.length,372);
