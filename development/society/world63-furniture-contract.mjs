// Staged contract only, never a route. Registry, stock, clock, authenticated
// actor, and existing home must be joined by a trusted store adapter. Neither
// this module nor the empty config form issues an item or performs a write.
import {catalog,generate} from '../../site/city2d-build-model.js';
import {usableHome} from '../../site/city2d-home-interior.js';

export const furnitureContractSchema='world63-furniture-v1';
const opaque=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,111}$/.test(v);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const scope=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const int=v=>Number.isSafeInteger(v)&&v>=0;
const present=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const reject=reason=>({ok:false,reason});
const active=(row,at)=>!!row&&int(row.effective)&&int(row.until)&&row.effective<=at&&at<row.until;
const find=(rows,key,value)=>{
 if(!Array.isArray(rows))return null;
 const exact=rows.filter(row=>row?.[key]===value);
 return exact.length===1?exact[0]:null;
};
const legalKind=v=>typeof v==='string'&&Object.hasOwn(catalog,v);

export function planFurnitureCheckout({authority,registry,request}={}){
 if(!opaque(authority?.actor)||!int(authority.tick)||!int(authority.worldVersion)||authority.paused!==false)
  return reject('authenticated-clock-required');
 if(registry?.schema!==furnitureContractSchema)return reject('approved-registry-required');
 if(!present(request)||!Object.keys(request).every(k=>['eventId','offerId','revision','shownAmount'].includes(k))||
    !uuid(request.eventId)||!opaque(request.offerId)||!int(request.revision)||!int(request.shownAmount)||request.shownAmount===0)
  return reject('quote-confirmation-required');
 const at=authority.tick,offer=find(registry.offers,'id',request.offerId);
 if(!offer||offer.approved!==true||!active(offer,at)||offer.revision!==request.revision||
    !int(offer.amount)||offer.amount===0||offer.amount!==request.shownAmount)
  return reject('approved-current-quote-required');
 const sku=find(registry.skus,'id',offer.sku);
 if(!opaque(sku?.id)||sku.approved!==true||!opaque(sku.approvalId)||!legalKind(sku.kind)||!active(sku,at))
  return reject('approved-sku-required');
 const seller=find(registry.sellers,'id',offer.sellerId);
 if(!opaque(seller?.id)||seller.approved!==true||seller.open!==true||!active(seller,at))
  return reject('approved-open-seller-required');
 const licence=find(registry.licences,'id',seller.licenceId);
 if(!opaque(licence?.id)||licence.sellerId!==seller.id||licence.id!==offer.licenceId||
    licence.kind!=='furniture-retail'||licence.approved!==true||!active(licence,at))
  return reject('approved-furniture-licence-required');
 const matching=Array.isArray(registry.stock)
  ?registry.stock.filter(row=>row?.sellerId===seller.id&&row.sku===sku.id&&row.state==='available'):[];
 const stock=matching.find(row=>uuid(row.id)&&int(row.revision)&&row.kind===sku.kind&&row.offerRevision===offer.revision&&
  row.owner===null&&find(registry.stock,'id',row.id)===row);
 if(!stock)return reject('verified-single-instance-stock-required');
 // The later adapter must atomically compare these authoritative revisions,
 // debit, credit the seller, transfer exactly this unit, and persist a
 // receipt. This return does NOT project an owned or placeable item.
 return {ok:true,precondition:{worldVersion:authority.worldVersion,stockRevision:stock.revision,
  offerRevision:offer.revision},transaction:{actor:authority.actor,requestId:'world63-furniture:'+request.eventId,
  sku:sku.id,kind:sku.kind,skuApprovalId:sku.approvalId,sellerId:seller.id,licenceId:licence.id,offerId:offer.id,
  amount:offer.amount,instanceId:stock.id,custody:'private-stock'}};
}

export function confirmedPrivateFurniture({actor,worldVersion,receipt,asset}={}){
 const t=receipt?.transaction;
 if(!opaque(actor)||!int(worldVersion)||receipt?.state!=='committed'||!int(receipt.version)||receipt.version>worldVersion||
    t?.actor!==actor||!opaque(t.sku)||!opaque(t.skuApprovalId)||!opaque(t.sellerId)||!opaque(t.licenceId)||
    !opaque(t.offerId)||!legalKind(t.kind)||!int(t.amount)||t.amount===0||t.custody!=='private-stock'||
    typeof t.requestId!=='string'||!t.requestId.startsWith('world63-furniture:')||
    !uuid(t.requestId.slice('world63-furniture:'.length))||
    receipt.delta!==-t.amount||!uuid(t.instanceId)||asset?.instanceId!==t.instanceId||
    asset.owner!==actor||asset.custody!=='private-stock'||asset.acquisition!==t.requestId||
    asset.sku!==t.sku||asset.kind!==t.kind)return reject('committed-private-stock-required');
 // No active-seller/price check for a paid instance: closing the store
 // after the sale cannot invalidate an archived ownership receipt.
 return {ok:true,instance:{id:t.instanceId,kind:t.kind,sku:t.sku}};
}

export function previewPrivateFurniturePlacement({authority,lease,layout,receipt,asset,selection,ordinary}={}){
 const owned=confirmedPrivateFurniture({actor:authority?.actor,worldVersion:authority?.worldVersion,receipt,asset});
 if(!owned.ok)return owned;
 if(!int(authority.tick)||authority.paused!==false||
    lease?.actor!==authority.actor||!/^road-\d+:1$/.test(lease.unit)||!scope(lease.layoutScope)||!int(lease.until)||authority.tick>=lease.until||
    layout?.unit!==lease.unit||layout.layoutScope!==lease.layoutScope||layout.canEdit!==true||
    !int(layout.revision)||layout.revision!==selection?.revision||selection.id!==owned.instance.id)
  return reject('current-housing-and-layout-required');
 if(!['exit','stairs','service'].every(k=>Array.isArray(ordinary?.[k])&&ordinary[k].slice(0,2).length===2&&
  ordinary[k].slice(0,2).every(Number.isFinite))||!Array.isArray(layout.plan?.items))
  return reject('known-room-geometry-required');
 const template=generate(lease.unit),ids=new Map(layout.plan.items.map(item=>[item?.id,item?.kind]));
 if(ids.has(owned.instance.id)||template.items.some(o=>ids.get(o.id)!==o.kind))
  return reject('template-or-duplicate-instance');
 const {x,y,r}=selection,{id,kind}=owned.instance;
 const plan=structuredClone(layout.plan);plan.items.push({id,kind,x,y,r,stored:false});
 const safety=usableHome(plan,ordinary);
 if(safety.error)return reject(safety.error);
 return {ok:true,plan,instanceId:id,expectedRevision:layout.revision,layoutScope:lease.layoutScope};
}
