import test from 'node:test';import assert from 'node:assert/strict';
import {basketQuery} from './xl-choice-01-basket.mjs';
import {planSplitBasket,readSplitOrderProgress,choiceSplitBasketAuthority as A} from './xl-choice-01-split-basket.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtSites,developmentEntrance} from '../../site/city2d-development.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
const scope={epochId:'isolated',worldVersion:12,worldMs:100,regionId:'city-0',actorScope:'isolated-role'};
const apples={sku:'apple',specificationId:'four-pack',quantity:2},milk={sku:'milk',specificationId:'950ml',quantity:3};
async function fixture(mode='delivery'){
 const target=await basketQuery({fulfillment:mode,lines:[apples,milk]});
 const entry=async (id,seller,group,lines,prices,fees={},doorId=id)=>{
  const query=await basketQuery({fulfillment:mode,lines});
  return {query,inventoryGroup:group,inventoryGroupVerified:true,doorId,
   snapshot:{authorityVerified:true,scope,queryKey:query.queryKey,currency:'联邦币',version:'snapshot1',complete:true,
    offers:[{authorityVerified:true,scope,queryKey:query.queryKey,fulfillment:mode,offerId:id,sellerId:seller,sellerName:'合成商家 '+seller,
     version:'r1',updatedAt:90,expiresAt:130,open:true,fulfillmentVerified:true,linesComplete:true,
     lines:query.lines.map(l=>({sku:l.sku,specificationId:l.specificationId,name:l.sku,specificationLabel:l.specificationId,unitPrice:prices[l.sku],availableStock:10,quantityLimit:10})),
     deliveryFee:mode==='pickup'?0:2,taxCost:1,mandatoryFees:0,...fees}]}}
 };
 const source={authorityVerified:true,scope,queryKey:target.queryKey,completeCover:true,partialQuotes:[
  await entry('A','sellerA','stockA',[apples,milk],{apple:12,milk:9}),
  await entry('B','sellerB','stockB',[apples],{apple:7}),
  await entry('C','sellerC','stockC',[milk],{milk:6}),
  await entry('D','sellerD','stockB',[milk],{milk:1}), // shared with B; cannot count both
  await entry('E','sellerB','stockE',[milk],{milk:1}), // same seller; no independent duplicate
  await entry('wrong','sellerF','stockF',[{...milk,specificationId:'500ml'}],{milk:1})
 ]};
 return {target,source,entry,run:(extra={})=>planSplitBasket({scope,query:target,source,...extra},A)};
}
test('exact multi-seller monetary cover, no extrapolated quantity, duplicate seller/shared inventory or alternative package',async()=>{
 const f=await fixture(),r=await f.run();assert(r.ok);assert.equal(r.lowestQuotedTotalCost,38); // B 14+2+1; C 18+2+1
 assert.equal(r.proposals[0].totalCost,38);assert.deepEqual(r.proposals[0].orders.map(x=>x.id),['B','C']);
 assert(r.proposals.every(p=>p.orders.map(x=>x.id).join()!=='B,D'&&p.orders.map(x=>x.id).join()!=='B,E'));
 assert(r.proposals.every(p=>p.atomicMultiMerchantCheckout===false&&p.eachRequiresIndependentOriginalConfirmation&&p.authorizesOrder===false));
 const incomplete=await f.run({source:{...f.source,completeCover:false}});assert.equal(incomplete.lowestQuotedTotalCost,null);
 const unknown=await f.entry('F','sellerF','stockF',[milk],{milk:1},{deliveryFee:null});
 f.source.partialQuotes.push(unknown);const uncertain=await f.run();assert.equal(uncertain.lowestQuotedTotalCost,null);assert.equal(uncertain.unresolvedQuoteCount,1);
 const bounded=await f.run({maxNodes:1});assert.equal(bounded.searchLimited,true);assert.equal(bounded.lowestQuotedTotalCost,null);
});
test('pickup requires exact original route chain, not individual distance; unknown cheaper cannot prove minimum',async()=>{
 const f=await fixture('pickup');
 const bare=await f.run({originId:'origin'});assert.equal(bare.bestSuppliedCoverCost,34);assert.equal(bare.lowestQuotedTotalCost,null);assert.equal(bare.proposals[0].route.status,'unknown');
 const readRouteChain=async ({scope,originId,orders})=>{
  // Synthetic navigation-owner result contract (not real map).
  if(orders.length===2)return {authorityVerified:true,scope,originId,orderIds:orders.map(x=>x.orderId),status:'unreachable',completeSearch:true};
  return {authorityVerified:true,scope,originId,orderIds:orders.map(x=>x.orderId),status:'verified-current',physicalPathVerified:true,dynamicVerified:true,currentRouteScopeVerified:true,geometryRevision:'fixture-map',
   legs:[{fromId:originId,toId:orders[0].doorId,metres:11,pathVerified:true}]};
 };
 const r=await f.run({originId:'origin',readRouteChain});assert.equal(r.lowestQuotedTotalCost,52);assert.equal(r.unreachableRouteCount,1);assert.equal(r.proposals[0].orders[0].id,'A');
 const uncertain=await f.run({originId:'origin',readRouteChain:async q=>q.orders.length===2?null:readRouteChain(q)});
 assert.equal(uncertain.lowestQuotedTotalCost,null);assert.equal(uncertain.proposals[0].route.status,'unknown');
});
test('real original static map chain between actual two exterior approaches not dynamic pickup or door-to-door proof',async()=>{
 const f=await fixture('pickup'),map=expand(region(simulate(0)),0,()=>{});
 const ss=districtSites.filter(x=>x.city===0).slice(0,2),pts=ss.map(s=>{const d=developmentEntrance(s.id);assert.deepEqual(map.at(s.i*width,originY(s.j)).stops[s.id].slice(0,2),[d.x,d.y]);return [d.x,d.y+18]});
 const pass=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 const edge=(x,y,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));for(let j=0;j<=n;j++)if(!pass(x+(u-x)*j/n,y+(v-y)*j/n))return false;return true};
 const path=[pts[0],...findFootPath(...pts,{width:map.w,cell:12,maxNodes:3500,passable:pass,edgePassable:edge,costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)}),pts[1]];
 assert(path.slice(1).every((p,i)=>edge(...path[i],...p)));const metres=path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0)/24;assert(metres>0);
 const entries=[await f.entry('B','sellerB','stockB',[apples],{apple:7},{},ss[0].id),await f.entry('C','sellerC','stockC',[milk],{milk:6},{},ss[1].id)];
 const result=await f.run({source:{...f.source,partialQuotes:entries},originId:ss[0].id,readRouteChain:async ({scope,originId,orders})=>({
  authorityVerified:true,scope,originId,orderIds:['B','C'],status:'static-only',physicalPathVerified:true,dynamicVerified:false,geometryRevision:'fixture-exact-original-map',
  legs:[{fromId:originId,toId:ss[0].id,metres:0,pathVerified:true},{fromId:ss[0].id,toId:ss[1].id,metres,pathVerified:true}]
 })});
 assert.equal(result.proposals[0].route.status,'static-only');assert.equal(result.proposals[0].route.metres,metres);assert.equal(result.lowestQuotedTotalCost,null);assert.equal(result.proposals[0].route.verifiedFullTrip,false);
});
test('partially settled split only counts current original receipt lines, unknown remaining unsafe to auto-repurchase',async()=>{
 const f=await fixture(),r=await f.run(),proposal=r.proposals[0];
 const readOriginalReceipt=async ({scope,orderId,version,sellerId})=>{
  const o=proposal.orders.find(x=>x.id===orderId);return orderId==='B'?{authorityVerified:true,scope,orderId,version,sellerId,status:'committed',receipt:'r-B',total:o.metrics.totalCost,lines:o.orderLines}:{authorityVerified:true,scope,orderId,version,sellerId,status:'pending'};
 };
 const progress=await readSplitOrderProgress({scope,proposal,readOriginalReceipt},A);
 assert(progress.ok);assert.equal(progress.allCommitted,false);assert.equal(progress.unresolvedReceiptCount,1);
 assert.deepEqual(progress.remaining.map(x=>[x.sku,x.confirmed,x.notVerifiedCommitted]),[['apple',2,0],['milk',0,3]]);
 assert.equal(progress.authorizesRetry,false);assert.equal(progress.authorizesReplacement,false);
 const duplicate=await readSplitOrderProgress({scope,proposal,readOriginalReceipt:async ({scope,orderId,version,sellerId})=>{
  const o=proposal.orders.find(x=>x.id===orderId);return {authorityVerified:true,scope,orderId,version,sellerId,status:'committed',receipt:'same',total:o.metrics.totalCost,lines:o.orderLines};
 }},A);
 assert.equal(duplicate.unresolvedReceiptCount,2);assert.equal(duplicate.remaining[0].confirmed,0);
 const wrong=await readSplitOrderProgress({scope:{...scope,actorScope:'other'},proposal,readOriginalReceipt},A);assert.equal(wrong.ok,false);
});
