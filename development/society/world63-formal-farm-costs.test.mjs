import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {farmCostAuthority as owner,farmCostQuery,reconcileFarmCosts,readFarmCosts} from './world63-formal-farm-costs.mjs';
const source=fs.readFileSync(new URL('./world63-formal-farm-original.fixture.txt',import.meta.url),'utf8');
assert.equal(createHash('sha256').update(source).digest('hex'),'406b32e21aad463cd6d90fbff07df794a9f9221bab3393dc84d9fab4ac61ac67');
const original=new Function(source+';return _farm63;')();
const db=new DatabaseSync(':memory:'),epochAt=1802479753842,start=epochAt+30*86400000,worldMs=start+86400000;
const h={epochId:'national-initial-world.formal.v2',epochAt,worldVersion:100,worldMs};
db.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,request_id TEXT,version INTEGER,world_ms INTEGER,delta INTEGER,command TEXT,PRIMARY KEY(actor,request_id));');
db.prepare("INSERT INTO society_world VALUES(1,?,?)").run(h.worldVersion,JSON.stringify({now:worldMs,format:2}));
db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2',2,?,0,'initial-national-world')").run(epochAt);
const scope='a'.repeat(64),otherScope='b'.repeat(64),spot={room:'district-0-10:1',x:420,y:250,vehicle:0},state={now:0,firms:Array.from({length:11},()=>null)};
state.firms[10]={city:0,sector:10,open:true,sealed:false,cash:1000,stock:5,farmSeeds:0,farmProduce:{}};
const player={basket:{'小白菜':2},farmBeds:{},farmRevision:0};let playerCash=100,version=3;
const receipt=(actor,a,when,d)=>db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,a.request,version++,when,d,JSON.stringify(a));
function doFarm(op,extra,when,request){
 state.now=when;const a={type:'produce',op,city:0,item:'小白菜',revision:player.farmRevision,scope,request,...extra},f=state.firms[10],before=f.cash;
 const [delta]=original.farmTrade(state,player,a,spot,(ok,msg)=>{if(!ok)throw Error(msg)});assert.equal(f.cash+delta,before);
 playerCash+=delta;assert.equal(f.cash+playerCash,1100);
 receipt('fixture-person',a,when,delta);return a;
}
// First purchased seed belongs to prior period; harvest to current.
// Opening basket already held two units not from this batch.
const plant1=doFarm('plant',{slot:0,source:'farm',price:4},start-13*60000,'plant1');
assert.equal(player.basket['小白菜'],2);
doFarm('reap',{slot:0,batch:plant1.revision+1},start+60000,'reap1');assert.equal(player.basket['小白菜'],5);
doFarm('deliver',{quantity:2,expected:5,price:2},start+2*60000,'sale1');assert.equal(player.basket['小白菜'],3);
const retained=doFarm('plant',{slot:0,source:'basket',price:0,expected:3},start+3*60000,'retained');
const paid=doFarm('plant',{slot:1,source:'farm',price:4},start+4*60000,'plant2');
doFarm('reap',{slot:0,batch:retained.revision+1},start+16*60000,'reap2');
doFarm('reap',{slot:1,batch:paid.revision+1},start+17*60000,'reap3');
assert.equal(player.basket['小白菜'],8);
doFarm('deliver',{quantity:5,expected:8,price:2},start+18*60000,'sale2');assert.equal(player.basket['小白菜'],3);
// Actual owner refuses a bad bid without mutating any stock or balance.
const beforeBad=JSON.stringify({state,player});assert.throws(()=>original.farmTrade(state,player,{type:'produce',op:'deliver',city:0,item:'小白菜',revision:player.farmRevision,quantity:1,expected:3,price:99},spot,(ok,msg)=>{if(!ok)throw Error(msg)}));
assert.equal(JSON.stringify({state,player}),beforeBad);
assert.equal(state.firms[10].cash,994);assert.equal(playerCash,106);
assert.equal(state.firms[10].farmProduce['小白菜'],6);
// Disputed, malformed historical rows inserted solely for negative reader tests.
const forged=(actor,op,extra,when,d,request)=>receipt(actor,{type:'produce',op,city:0,item:'小白菜',scope,revision:0,request,...extra},when,d);
function genuineOtherPlant(actor,request){
 const ownState={now:start+100000,firms:Array.from({length:11},()=>null)},ownPlayer={basket:{},farmBeds:{},farmRevision:0};
 ownState.firms[10]={city:0,sector:10,open:true,sealed:false,cash:100,stock:1,farmSeeds:0,farmProduce:{}};
 const a={type:'produce',op:'plant',city:0,item:'小白菜',scope,revision:0,request,slot:0,source:'farm',price:4};
 const [delta]=original.farmTrade(ownState,ownPlayer,a,spot,(ok,msg)=>{if(!ok)throw Error(msg)});
 assert.equal(delta,-4);assert.equal(ownState.firms[10].cash,104);receipt(actor,a,ownState.now,delta);
}
genuineOtherPlant('early','early-plant');
forged('early','reap',{slot:0,batch:1,revision:1},start+100001,0,'early-reap');
genuineOtherPlant('scope','scope-plant');
forged('scope','reap',{slot:0,batch:1,revision:1,scope:otherScope},start+100000+15*60000,0,'scope-reap');
forged('duplicate','deliver',{quantity:1,expected:1,price:2},start+200000,2,'dup1');
forged('duplicate','deliver',{quantity:1,expected:1,price:2},start+300000,2,'dup2');
forged('wrongprice','deliver',{quantity:1,expected:1,price:99},start+200000,99,'wrong-price');
forged('expected','deliver',{quantity:2,expected:1,price:2},start+200000,4,'wrong-expected');
forged('wrongcity','reap',{slot:0,batch:1,revision:1,city:1},start+100000+15*60000,0,'wrong-city');
const wrapper={prepare(sql){return {bind(...args){return {sql,args}}}},async batch(q){return q.map(({sql,args})=>({results:db.prepare(sql).all(...args)}))}};
const changes=()=>db.prepare('SELECT total_changes() c').get().c;
const before=changes(),r=await readFarmCosts(wrapper,h,owner);assert.equal(changes(),before);
assert.ok(r);assert.deepEqual(r.coverage,{scannedReceipts:18,seedObserved:4,seedVerified:4,buybackObserved:6,buybackVerified:2,harvestObserved:6,harvestVerified:3});
const cur=r.groups.find(x=>x.window==='current'&&x.city===0&&x.product==='小白菜'),prior=r.groups.find(x=>x.window==='closed');
assert.equal(cur.counterIndex,10);assert.equal(cur.seedSales.entries,3);assert.equal(cur.seedSales.cashIn,12); // includes two valid seed purchases with no verified harvest
assert.equal(cur.buyback.cashOut,14);assert.equal(cur.buyback.acquiredUnits,7);assert.equal(cur.harvest.batches,3);assert.equal(cur.harvest.catalogYieldUnits,9);
assert.equal(cur.harvest.purchasedSeedBatches,2);assert.equal(cur.harvest.retainedSeedBatches,1);assert.equal(cur.harvest.matchedPurchasedSeedCashPaid,8);
assert.equal(cur.harvest.retainedSeedCostBasis,null);assert.equal(cur.harvest.totalProductionCost,null);assert.equal(cur.harvest.realizedBatchSales,null);
assert.equal(prior.seedSales.cashIn,4);assert.equal(prior.harvest,null);
assert.equal(r.actualFirmProfit,null);assert.equal(r.costOfGoodsSold,null);assert.equal(r.gdp,null);
assert(!JSON.stringify(r).includes('fixture-person'));
assert.equal(await readFarmCosts(wrapper,h,Symbol()),null);
assert.equal(await readFarmCosts(wrapper,{...h,epochAt:epochAt+1},owner),null);
assert.equal(await readFarmCosts(wrapper,{...h,worldVersion:99},owner),null);
const q=farmCostQuery(h),raw=db.prepare(q.sql).get(...q.params),groups=JSON.parse(raw.groups);
groups.find(x=>x.window==='current').matchedSeedCashPaid++;
assert.equal(reconcileFarmCosts({...raw,groups:JSON.stringify(groups)},h,owner),null);
const old=db.prepare('SELECT total_changes() c').get().c;assert.equal(old,before);
db.exec("DELETE FROM society_receipts WHERE actor<>''");
const empty=await readFarmCosts(wrapper,h,owner);assert.equal(empty.groups.length,0);assert.equal(empty.actualFirmProfit,null);
console.log(JSON.stringify({originalOwnerSha:'406b32e21aad463cd6d90fbff07df794a9f9221bab3393dc84d9fab4ac61ac67',originalFarmOperations:10,originalFirmCash:994,originalPlayerCash:106,originalInventoryUnits:6,seedVerified:4,buybackVerified:2,harvestVerified:3,harvestPaidSeedCash:8,retainedSeedBasisUnknown:true,pooledSaleUnassigned:true,priorPeriodSeedSeparate:true,wrongPriceOriginalRejected:true,negativeRowsExcluded:true,staleWrongEpochDenied:true,tamperDenied:true,ownerOnly:true,aggregateNoWrites:true,fullProfitUnknown:true}));
