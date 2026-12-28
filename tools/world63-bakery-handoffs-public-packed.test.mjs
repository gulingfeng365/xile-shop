import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {offerFormalBatchFreight,chooseFormalBatchFreight,dispatchFormalBatchFreight,markFormalBatchArrival,markFormalBatchMaterialConsumed,viewFormalBatchFreight} from '../development/society/world63-formal-batch-freight.mjs';
import {reconcileBakeryStock} from '../development/commerce/bakery-stock-handoffs.mjs';
import {publicBakeryHandoffSummary,formatPublicBakeryHandoff} from '../development/commerce/bakery-public-handoff-summary.mjs';
import {bakeryPublicNotePlan,patchBakeryPublicNote,patchBakeryCache} from './world63-bakery-handoffs-public-packed.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const moduleSource=read('development/commerce/bakery-public-handoff-summary.mjs');
const sourceId=7,carrierId=8,buyerId=18,fixtureCid='fixture-cid',scope='a'.repeat(64);
function fixture(){
 const firms=[],source={city:0,sector:7,open:true,stock:0,cash:100,orders:0,staff:['fixture-manager']},
  carrier={city:0,sector:8,open:true,stock:1,cash:100},buyer={city:1,sector:6,open:true,stock:0,cash:100,contract:7};
 firms[sourceId]=source;firms[carrierId]=carrier;firms[buyerId]=buyer;
 source.formalManufacturingLots=[{
  id:'fixture-lot-flour',schema:'world63-formal-manufacturing-lot-v1',formal:true,firmId:sourceId,
  status:'passed',units:2,held:2,shipped:0,released:0,operator:{cid:'fixture-producer',generation:1},
  inspection:{scope:'formal-stock-source-consistency-v1',cid:'fixture-inspector',generation:1,role:2,verifiedHeld:2,siteSample:true}
 }];
 const state={firms,tick:10,now:100,people:{'fixture-manager':{cid:'fixture-manager-cid',generation:1,firm:7,role:4,work:{done:false,last:0,elapsed:100}}}};
 const spot={room:'district-0-7:1',x:120,y:80};
 assert.equal(offerFormalBatchFreight(state,'fixture-manager',sourceId,buyerId,'fixture-lot-flour','fixture-req',{spot,atWork:()=>true}).ok,true);
 assert.equal(dispatchFormalBatchFreight(state,chooseFormalBatchFreight(state,buyerId),carrierId,()=>{
  buyer.cash-=33;source.cash+=30;carrier.cash+=3;source.stock--;source.orders++;
  buyer.freight={source:sourceId,carrier:carrierId,due:state.tick+1,delayed:false};
 }).ok,true);
 return {state,source,carrier,buyer};
}
function arrival(f){
 const {state,buyer}=f;state.tick=buyer.freight.due;buyer.material=1;buyer.received=1;
 assert.equal(markFormalBatchArrival(state,buyerId,buyer.freight,0,0),true);
 delete buyer.freight;
}
function consume(f){f.buyer.material=0;assert.equal(markFormalBatchMaterialConsumed(f.state,buyerId,1),true);f.buyer.stock=2}
function project(f){
 const firms=f.state.firms.map(raw=>{
  const {city,sector,open,sealed,stock,material,received,freight}=raw;
  return {city,sector,open,sealed,stock,material,received,freight:structuredClone(freight),
   formalBatchFreight:viewFormalBatchFreight(raw)};
 });
 return {preview:false,readOnly:true,paused:false,trafficClock:{paused:false},worldVersion:2,tick:f.state.tick,
  visualReturnScope:scope,me:{cid:fixtureCid,generation:1},life:{generation:1},firms};
}
const summary=d=>publicBakeryHandoffSummary(d,1,buyerId);
test('actual canonical dispatcher, arrival and FIFO consume are only read by raw and public reconciler',()=>{
 const f=fixture(),cash=[f.source.cash,f.carrier.cash,f.buyer.cash],snap=structuredClone(f.state);
 let raw=reconcileBakeryStock(f.state,buyerId),p=summary(project(f));
 assert.equal(raw.inTransit.status,'in-transit');assert.equal(p.inTransit,'verified-timed-receipt');
 assert.equal(p.materialOnHand,null);assert.equal(p.finishedGoodsOnHand,0);assert.deepEqual(f.state,snap);
 arrival(f);let afterArrival=structuredClone(f.state);
 raw=reconcileBakeryStock(f.state,buyerId);p=summary(project(f));
 assert.deepEqual(raw.material,{sku:'city-commodity:7',onHand:1,taggedOnHand:1,attributionGap:0});
 assert.equal(raw.finishedGoods.onHand,0);assert.equal(p.confirmedWaiting,1);assert.equal(p.confirmedConsumed,0);
 assert.equal(p.finishedGoodsOnHand,0);assert.equal(p.unexplainedByVisibleMaterial,0);assert.deepEqual(f.state,afterArrival);
 consume(f);let afterConsume=structuredClone(f.state);
 raw=reconcileBakeryStock(f.state,buyerId);p=summary(project(f));
 assert.equal(raw.arrivals[0].status,'consumed');assert.equal(raw.finishedGoods.onHand,2);
 assert.equal(p.materialOnHand,0);assert.equal(p.finishedGoodsOnHand,2);assert.equal(p.confirmedConsumed,1);
 assert.equal(p.vehicleRouteVerified,false);assert.equal(p.finishedSaleBatchAttribution,false);
 assert.deepEqual(f.state,afterConsume);assert.deepEqual([f.source.cash,f.carrier.cash,f.buyer.cash],cash);
 assert.doesNotMatch(JSON.stringify(p),/fixture-cid|fixture-producer|fixture-inspector|fixture-manager|fixture-lot/);
});
test('raw checked-lot and pricing evidence disputes stay unknown and produce no stock write',()=>{
 const f=fixture();arrival(f);const l=f.source.formalManufacturingLots[0],old=structuredClone(l);
 for(const mutate of [l=>{l.inspection.cid=l.operator.cid},l=>{l.held++},l=>{l.freightTransfers[0].vehicleRouteVerified=true},l=>{l.freightTransfers[0].sourcePayment=31}]){
  const current=structuredClone(old);mutate(current);f.source.formalManufacturingLots=[current];
  const snap=structuredClone(f.state),q=reconcileBakeryStock(f.state,buyerId);
  assert.equal(q.rejectedClaims,1);assert.deepEqual(q.arrivals,[]);assert.deepEqual(f.state,snap);
 }
});
test('duplicate, wrong buyer, invalid dates, wrong stock or missing supplier never assert public attribution',()=>{
 const f=fixture();arrival(f);const good=project(f);
 for(const mutate of [d=>{const rows=d.firms[buyerId].formalBatchFreight.received;rows.push({...rows[0]})},
  d=>{d.firms[sourceId].formalBatchFreight.supplied[0].buyerFirmId=6},
  d=>{d.firms[sourceId].formalBatchFreight.supplied[0].dispatchTick=d.tick},
  d=>{d.firms[sourceId].formalBatchFreight.supplied[0].vehicleRouteVerified=true},
  d=>{d.firms[sourceId].formalBatchFreight.supplied=[]},
  d=>{d.firms[buyerId].material=0},
  d=>{d.firms[buyerId].received=0}]){
  const d=structuredClone(good);mutate(d);const before=structuredClone(d),q=summary(d);
  assert.ok(['partial','inconsistent'].includes(q.status));assert.equal(q.confirmedWaiting,null);
  assert.equal(q.unexplainedByVisibleMaterial,null);assert.deepEqual(d,before);
 }
});
test('old untagged, capped and unknown history stay explicitly incomplete; product count remains independent',()=>{
 const f=fixture(),d=project(f);delete d.firms[buyerId].freight.formalBatch;
 assert.equal(summary(d).inTransit,'unverified');
 delete d.firms[buyerId].formalBatchFreight;assert.equal(summary(d).status,'partial');
 assert.equal(summary(d).confirmedWaiting,null);
 arrival(f);const a=project(f);a.firms[sourceId].formalBatchFreight.supplied=Array.from({length:32},(_,i)=>i===0?a.firms[sourceId].formalBatchFreight.supplied[0]:{lotId:'unrelated-'+i,buyerFirmId:30});
 const q=summary(a);assert.equal(q.possibleTruncation,true);assert.equal(q.confirmedWaiting,1);assert.match(formatPublicBakeryHandoff(q),/可能截断/);
 a.firms[buyerId].stock=9;assert.equal(summary(a).finishedGoodsOnHand,9);assert.match(formatPublicBakeryHandoff(summary(a)),/不按批次归因成品销售/);
});
const oldNote=bakeryPublicNotePlan().old;
const old=Function(oldNote+';return districtSupplyNote')();
const patch=patchBakeryPublicNote(oldNote,moduleSource);
const next=Function(patch.source+';return districtSupplyNote')();
function context(data,now=1000){
 const previous={snapshot:data,scope,cid:fixtureCid,generation:1,city:1,crew:'crew1',scene:5,traffic:7,at:now-100};
 return {data,previous,scope,city:1,firm:buyerId,crew:'crew1',scene:5,traffic:7,now,towns:['旧城','新城']};
}
test('actual published old latest note is preserved; new bounded receipt aggregation only same authenticated snapshot',()=>{
 const f=fixture(),data=project(f),ctx=context(data);
 const previous=old(ctx),fresh=next(ctx);assert.match(previous,/本批已检面粉从旧城发出/);
 assert.match(fresh,/本批已检面粉从旧城发出/);assert.match(fresh,/当前库存/);assert.match(fresh,/已核在途1份/);
 const record={overview:ctx.previous,tick:data.tick,version:data.worldVersion,message:fresh};
 assert.equal(next({...ctx,now:ctx.previous.at+900}),null);
 assert.match(next({...ctx,now:ctx.previous.at+900,record}),/^第 10 班记录/);
 assert.equal(next({...ctx,now:ctx.previous.at+30001,record}),null);
 for(const bad of [{scope:'b'.repeat(64)},{city:0},{firm:6},{crew:'other'},{scene:6},{traffic:8},{data:structuredClone(data)}])assert.equal(next({...ctx,...bad}),null);
});
test('formal viewer state and valid receipt errors are fail closed, duplicate latest label not reused',()=>{
 const f=fixture();arrival(f);let d=project(f);
 assert.match(next(context(d)),/旧城的已检面粉于第 11 班到货/);
 d.firms[buyerId].formalBatchFreight.received.push({...d.firms[buyerId].formalBatchFreight.received[0]});
 const bad=next(context(d));assert.match(bad,/部分回执/);assert.doesNotMatch(bad,/旧城的已检面粉于/);
 for(const edit of [{preview:true},{readOnly:false},{paused:true},{synthetic:true},{simulationOnly:true},{formal:false}])assert.equal(next(context({...d,...edit})),null);
 assert.equal(next(context({...d,me:{cid:'another',generation:1}})),null);
 assert.equal(next(context({...d,me:{cid:fixtureCid,generation:2}})),null);
});
test('composer adds exactly one isolated note and two current cache suffixes, keeps original anchors and inverse',()=>{
 assert.equal(patch.old,oldNote);assert.equal(patch.source.replace(patch.next,patch.old),oldNote);
 const oldCity="import {connect} from './city2d-society.js?v=already-published';\nwater-farm-metro";
 const oldShell='<script src="/world63-assets/city2d.js?v=new-map"></script>';
 const p=patchBakeryCache(oldCity,oldShell);
 assert.match(p.city,/already-published-bakery-handoff-visible-v1/);
 assert.match(p.city,/water-farm-metro/);
 assert.equal(p.city.replace(p.cityChange.next,p.cityChange.old),oldCity);
 assert.equal(p.shell.replace(p.shellChange.next,p.shellChange.old),oldShell);
 assert.throws(()=>patchBakeryCache('no anchor',oldShell));
});
