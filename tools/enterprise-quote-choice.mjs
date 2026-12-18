// Isolated trial only: bind send to one existing authenticated local Worker
// session. This module is not imported by the site and has no default endpoint.
// A buyer's choice is not a new order, demand metric, complaint, or ledger row.
export function trialEnterpriseQuoteChoice(send,door){
 if(typeof send!=='function'||typeof door!=='string'||!door)throw new TypeError('trial session and door required');
 const offers=new WeakSet();
 function current(reply){
  const data=reply?.body,shop=data?.enterprises?.[door];
  if(reply?.status!==200||data.preview!==true||data.paused!==false||!data.me||
     data.development?.[door]?.phase!=='open'||data.development[door].kind!==1||
     shop?.kind!==1||shop.open!==true||typeof shop.number!=='string'||!shop.number||
     !Number.isSafeInteger(shop.stock)||shop.stock<1||!Number.isSafeInteger(shop.price)||shop.price<1)return null;
  return {door,licence:shop.number,price:shop.price}
 }
 async function readOffer(){
  const q=current(await send());
  if(!q)return null;
  const offer=Object.freeze(q);offers.add(offer);return offer
 }
 async function choose(offer,decision){
  if(!['buy','decline'].includes(decision)||!offers.delete(offer))return {state:'no-active-offer'};
  if(decision==='decline')return {state:'declined'};
  const fresh=current(await send());
  if(!fresh||fresh.licence!==offer.licence||fresh.price!==offer.price)return {state:'review-current-offer'};
  const request='trial-retail-choice-'+crypto.randomUUID();
  const reply=await send({type:'enterprise',id:door,op:'buy',price:offer.price,request});
  if(reply.status===200&&reply.body?.me)return {state:'bought',request};
  if(reply.status===409)return {state:'rejected',error:reply.body?.error};
  return {state:'unknown',request}
 }
 return Object.freeze({readOffer,choose})
}
