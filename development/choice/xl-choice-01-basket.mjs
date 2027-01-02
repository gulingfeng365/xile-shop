import {exactBasketCommitProtocol} from './xl-choice-01-exact-basket.mjs';
// General exact-package/quantity/fulfillment projection. The source owner must
// supply a previously issued/read lawful quote and complete scope; no quote
// creation, stock reservation, ordering, courier, fee or financial ledger here.
export const choiceBasketAuthority=Symbol('authorized original product/fulfillment source');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const pos=x=>nat(x)&&x>0;
const same=(a,b)=>['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a?.[k]===b?.[k]);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const modes=new Set(['pickup','delivery','virtual-inventory']);
const deny=()=>({ok:false,complete:false,options:[],authorizesWrite:false});
const validScope=s=>key(s?.epochId)&&nat(s.worldVersion)&&nat(s.worldMs)&&key(s.regionId);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export async function basketQuery({fulfillment,lines}={}){
 if(!modes.has(fulfillment)||!Array.isArray(lines)||!lines.length||lines.length>20)return null;
 const joined=new Map();
 for(const x of lines){
  if(!key(x?.sku)||!key(x.specificationId)||!pos(x.quantity)||x.quantity>20)return null;
  const prior=joined.get(x.sku);
  if(prior&&prior.specificationId!==x.specificationId)return null;
  const quantity=(prior?.quantity??0)+x.quantity;if(quantity>20)return null;
  joined.set(x.sku,{sku:x.sku,specificationId:x.specificationId,quantity});
 }
 const ordered=[...joined.values()].sort((a,b)=>cmp(a.sku,b.sku));
 return {fulfillment,lines:ordered,queryKey:'basket:'+await digest([fulfillment,ordered])};
}
export async function officialPackageId(product){
 // Original API product ID + exact public packaging description. Do not
 // derive standard weights from marketing text or substitute a nearby name.
 if(!key(product?.id)||typeof product.description!=='string'||!product.description.trim()||product.description.length>500)return null;
 return 'official-package:'+await digest([product.id,product.description]);
}
const blank=(line)=>({...line,name:line.sku,specificationLabel:null,unitPrice:null,availableStock:null});
const aggregate=lines=>{
 let total=0;
 for(const l of lines){if(!nat(l.unitPrice))return null;const value=l.unitPrice*l.quantity;if(!nat(value)||!nat(total+value))return null;total+=value}
 return total;
};
const fee=x=>nat(x)?x:null;
const sumFees=(...x)=>x.every(nat)&&nat(x.reduce((a,b)=>a+b,0))?x.reduce((a,b)=>a+b,0):null;
export async function projectPhysicalBasketQuotes({scope,query,snapshot}={},authority){
 if(authority!==choiceBasketAuthority||!validScope(scope))return deny();
 try{
  const q=await basketQuery(query);
  if(!q||q.fulfillment==='virtual-inventory'||snapshot?.authorityVerified!==true||!same(snapshot.scope,scope)||
     snapshot.queryKey!==q.queryKey||snapshot.currency!=='联邦币'||!key(snapshot.version)||!Array.isArray(snapshot.offers)||snapshot.offers.length>4096)return deny();
  const out=[];
  for(const o of snapshot.offers){
   if(o?.authorityVerified!==true||!same(o.scope,scope)||o.fulfillment!==q.fulfillment||o.queryKey!==q.queryKey||
      !key(o.offerId)||!key(o.sellerId)||!key(o.sellerName)||!key(o.version)||!nat(o.updatedAt)||o.updatedAt>scope.worldMs||
      !(o.expiresAt===null||nat(o.expiresAt)&&o.expiresAt>o.updatedAt)||!Array.isArray(o.lines)||o.lines.length>20)return deny();
   const sourceLines=new Map();
   for(const line of o.lines){if(!key(line?.sku)||!key(line.specificationId)||sourceLines.has(line.sku)||
       !key(line.name)||typeof line.specificationLabel!=='string'||line.specificationLabel.length>500||
       !(line.unitPrice===null||pos(line.unitPrice))||!(line.availableStock===null||nat(line.availableStock))||
       !(line.quantityLimit===null||pos(line.quantityLimit)))return deny();
    sourceLines.set(line.sku,line)
   }
   let unknown=o.open!==true||o.fulfillmentVerified!==true,unavailable=o.open===false||o.fulfillmentVerified===false;
   const lines=q.lines.map(l=>{
    const x=sourceLines.get(l.sku);
    if(!x||x.specificationId!==l.specificationId){unknown||=o.linesComplete!==true;unavailable||=o.linesComplete===true;return blank(l)}
    if(x.availableStock===null||x.quantityLimit===null||x.unitPrice===null)unknown=true;
    if(nat(x.availableStock)&&x.availableStock<l.quantity||nat(x.quantityLimit)&&x.quantityLimit<l.quantity)unavailable=true;
    return {...l,name:x.name,specificationLabel:x.specificationLabel,unitPrice:x.unitPrice,availableStock:x.availableStock}
   });
   const goodsSubtotal=aggregate(lines),deliveryFee=fee(o.deliveryFee),taxCost=fee(o.taxCost),mandatoryFees=fee(o.mandatoryFees);
   if(q.fulfillment==='pickup'&&deliveryFee!==0)unknown=true; // explicit zero only for pickup
   const totalCost=q.fulfillment==='pickup'&&deliveryFee!==0?null:sumFees(goodsSubtotal,deliveryFee,taxCost,mandatoryFees);
   if(totalCost===null)unknown=true;
   const version=await digest([snapshot.version,o.version,o.offerId,q.queryKey,lines,deliveryFee,taxCost,mandatoryFees,o.open,o.fulfillmentVerified,o.expiresAt]);
   out.push({id:o.offerId,version,source:'original-physical-fulfillment-quote',label:o.sellerName,scope,updatedAt:o.updatedAt,expiresAt:o.expiresAt,
    availability:unavailable?'unavailable':unknown?'unknown':'available',reason:unavailable?'physical-stock-or-service-unavailable':unknown?'physical-fee-stock-or-fulfillment-unknown':'physical-quote-complete',
    fulfillment:q.fulfillment,orderLines:lines,metrics:{goodsSubtotal,totalCost,deliveryFee,taxCost,mandatoryFees,metres:q.fulfillment==='pickup'&&o.fulfillmentVerified===true&&typeof o.metres==='number'&&Number.isFinite(o.metres)&&o.metres>=0?o.metres:null,deliveryMs:q.fulfillment==='delivery'&&o.fulfillmentVerified===true?fee(o.deliveryMs):null}});
  }
  if(new Set(out.map(o=>o.id)).size!==out.length)return deny();
  return {ok:true,scope,query:q.queryKey,complete:snapshot.complete===true,options:out,authorizesWrite:false};
 }catch{return deny()}
}
// Original /api/store is a virtual catalogue with price and packaging text,
// NOT physical merchant inventory, operating hours, pickup or delivery.
export async function projectOfficialCatalogueBasket({scope,query,catalogue,ownerProof,expiresAt}={},authority){
 if(authority!==choiceBasketAuthority||!validScope(scope))return deny();
 try{
  const q=await basketQuery(query);
  if(!q||catalogue?.currency!=='联邦币'||!['residential','arena'].includes(catalogue.zone)||!Array.isArray(catalogue.products)||
     !(expiresAt===null||nat(expiresAt)&&expiresAt>scope.worldMs))return deny();
  const products=new Map();
  for(const p of catalogue.products){
   if(!key(p?.id)||!key(p.name)||!pos(p.price)||products.has(p.id))return deny();
   products.set(p.id,p);
  }
  const lines=await Promise.all(q.lines.map(async l=>{
   const p=products.get(l.sku);if(!p||await officialPackageId(p)!==l.specificationId)return blank(l);
   return {...l,name:p.name,specificationLabel:p.description,unitPrice:p.price,availableStock:null};
  }));
  const goodsSubtotal=aggregate(lines);
  // Existing website checkout delivers virtual goods to account inventory;
  // original API total is sum(price*quantity), no physical fees or quantity
  // stock record. Scope/role/zone must be independently authorized by original
  // checkout owner, never inferred from a public catalogue.
  const virtual=q.fulfillment==='virtual-inventory';
  const authorized=virtual&&ownerProof?.authorityVerified===true&&same(ownerProof.scope,scope)&&ownerProof.source==='original-virtual-checkout-session'&&
     ownerProof.zone===catalogue.zone&&ownerProof.checkoutAllowed===true&&ownerProof.exactLineCommitProtocol===exactBasketCommitProtocol&&ownerProof.atomicLineDigestVerified===true&&goodsSubtotal!==null&&goodsSubtotal>0&&goodsSubtotal<=100000;
  const version=await digest([catalogue.zone,catalogue.activePolicy??null,q.queryKey,lines,authorized]);
  return {ok:true,scope,query:q.queryKey,complete:authorized,options:[{
   id:'official-virtual-store:'+catalogue.zone+':'+q.fulfillment,version,source:'original-official-virtual-catalogue',
   label:(catalogue.zone==='arena'?'原分店':'原生活区总店')+' · '+(virtual?'虚拟商品到账':'目录价格（非实体履约报价）'),
   scope,updatedAt:scope.worldMs,expiresAt,availability:authorized?'available':'unknown',
   reason:virtual?authorized?'virtual-order-only-no-physical-stock':'virtual-owner-exact-lines-unavailable':'catalogue-no-stock-or-fulfillment',
   fulfillment:q.fulfillment,orderLines:lines,metrics:{goodsSubtotal,totalCost:virtual?goodsSubtotal:null,deliveryFee:null,taxCost:virtual?0:null,mandatoryFees:virtual?0:null}
  }],authorizesWrite:false};
 }catch{return deny()}
}
