import {generate} from '../../site/city2d-build-model.js';
import {usableHome} from '../../site/city2d-home-interior.js';

const opaque=s=>typeof s==='string'&&/^[A-Za-z0-9:_-]{1,128}$/.test(s);
const scopeKey=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const instanceId=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const room=s=>typeof s==='string'&&/^road-\d+:1$/.test(s);
const deny=reason=>({ok:false,reason});

// Isolated wire-up only. user, lease, layout and all provenance rows must
// be joined from authoritative storage; this is not a route or authorization
// for treating a client payload as any of these records. The only proposed
// interaction inputs are the selected INSTANCE id and placement coordinates.
export function projectOwnedChair({
 user,lease,layout,asset,stock,seller,offer,saleReceipt,selection,ordinary,worldTick
}={}){
 if(!opaque(user)||lease?.uid!==user||!room(lease.unit)||!scopeKey(lease.layoutScope)||
    !Number.isSafeInteger(worldTick)||worldTick<0||!Number.isSafeInteger(lease.until)||worldTick>=lease.until||
    layout?.unit!==lease.unit||layout.layoutScope!==lease.layoutScope||layout.canEdit!==true||
    !Number.isSafeInteger(layout.revision)||layout.revision<0)return deny('active-lease-required');
 if(!instanceId(selection?.assetId))return deny('a-template-is-not-personal-stock');
 if(!asset||asset.id!==selection.assetId||asset.owner!==user||asset.kind!=='chair'||asset.placement!==null||
    !opaque(asset.sku))return deny('no-owned-chair');
 if(!saleReceipt||saleReceipt.source!=='official-world63-furniture-v1'||saleReceipt.committed!==true||
    saleReceipt.actor!==user||saleReceipt.assetId!==asset.id||saleReceipt.sku!==asset.sku||
    !opaque(saleReceipt.id)||!saleReceipt.id.startsWith('world63-furniture:')||asset.acquisition!==saleReceipt.id)
  return deny('no-official-purchase');
 // These must be the archived, verified checkout rows for this one item;
 // retirement of a formerly legitimate merchant need not remove ownership.
 if(seller?.verifiedAtSale!==true||!opaque(seller.id)||seller.id!==saleReceipt.sellerId||
    !opaque(seller.approvalId)||seller.approvalId!==saleReceipt.approvalId||
    !offer||offer.approvalId!==seller.approvalId||offer.sellerId!==seller.id||
    offer.id!==saleReceipt.offerId||!Number.isSafeInteger(offer.revision)||offer.revision<0||
    offer.revision!==saleReceipt.offerRevision||offer.sku!==asset.sku||offer.kind!==asset.kind||
    !stock||stock.assetId!==asset.id||stock.sku!==asset.sku||stock.kind!==asset.kind||
    stock.sellerId!==seller.id||stock.saleId!==saleReceipt.id||stock.state!=='sold'||stock.buyer!==user)
  return deny('unverified-seller-or-stock');
 const {x,y,r}=selection,plan=layout.plan,template=generate(lease.unit);
 if(!Array.isArray(plan?.items)||plan.items.some(i=>!i||typeof i.id!=='string')||
    !['exit','stairs','service'].every(k=>Array.isArray(ordinary?.[k])&&ordinary[k].slice(0,2).length===2&&
      ordinary[k].slice(0,2).every(Number.isFinite)))return deny('invalid-formal-home');
 const ids=new Map(plan.items.map(i=>[i.id,i.kind]));
 if(ids.has(asset.id)||template.items.some(i=>ids.get(i.id)!==i.kind))return deny('duplicate-instance-or-missing-template');
 const placed={id:asset.id,kind:'chair',x,y,r,stored:false};
 const next={...plan,items:[...plan.items,placed]};
 const access=usableHome(next,ordinary);
 if(access.error)return deny(access.error);
 // No actual deposit or asset mutation. To wire later, update ownership
 // placement and the home revision together with the matching database CAS.
 return {ok:true,projection:{...layout,plan:next},placement:{assetId:asset.id,unit:lease.unit,
  layoutScope:lease.layoutScope,expectedRevision:layout.revision,x,y,r}}
}
