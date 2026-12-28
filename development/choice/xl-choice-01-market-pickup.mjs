import {bazaars} from '../society/market.mjs';
import {address,towns} from '../../site/city2d-jobs.js';
import {counters,cartBay,cartIndex} from '../../site/city2d-market.js';
// Original produce market sells one portion at a time. Its public offer
// exposes price/available, not exact crate size. Never multiply into an
// atomic basket or reinterpret enterprise replenishment freight as to-home.
export const choiceMarketPickupAuthority=Symbol('original produce market/private current presence readers');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
export function projectMarketPickup({scope,state,city,index,item,quantity,fulfillment,ownerPresence,expiresAt}={},authority){
 if(authority!==choiceMarketPickupAuthority||!key(scope?.epochId)||!nat(scope.worldVersion)||!nat(scope.worldMs)||!key(scope.regionId)||state?.now!==scope.worldMs||
    !nat(city)||!towns[city]||!nat(index)||!counters[index]||!key(item)||!nat(quantity)||quantity<1||!['pickup','delivery'].includes(fulfillment)||
    !nat(expiresAt)||expiresAt<=scope.worldMs)return null;
 try{
  const row=bazaars(state,[city])[city]?.find(q=>q.index===index);
  if(!row||row.item!==item||!nat(row.price)||row.price<1)return null;
  const c=counters[index],bay=cartBay(city);
  const verified=ownerPresence?.authorityVerified===true&&same(ownerPresence.scope,scope)&&ownerPresence.vehicle===0&&
    [ownerPresence.x,ownerPresence.y].every(Number.isFinite);
  const atCounter=verified&&(ownerPresence.room===address(city,10).id+':1'&&Math.hypot(ownerPresence.x-c.x,ownerPresence.y-c.y)<=75||
    ownerPresence.room==='street'&&cartIndex(city,state.tick)===index&&Math.hypot(ownerPresence.x-bay.x,ownerPresence.y-bay.y)<=86);
  const onePickup=fulfillment==='pickup'&&quantity===1;
  return {id:'market:'+city+':'+index+':'+item+':'+fulfillment+':'+quantity,version:[scope.worldVersion,state.tick,row.price,row.available,!!atCounter].join(':'),
   source:'original-produce-market',label:row.label+'摊 · '+item+' · '+quantity+'份（原摊前单份交易）',scope,updatedAt:scope.worldMs,expiresAt,
   availability:onePickup&&row.available===true&&atCounter?'available':row.available===false?'unavailable':'unknown',
   reason:!onePickup?'no-original-bulk-or-consumer-delivery':atCounter?'original-single-market-pickup':'actual-market-counter-not-verified',
   metrics:{goodsSubtotal:onePickup?row.price:null,totalCost:onePickup?row.price:null,deliveryFee:onePickup?0:null,taxCost:onePickup?0:null,mandatoryFees:onePickup?0:null}};
 }catch{return null}
}
