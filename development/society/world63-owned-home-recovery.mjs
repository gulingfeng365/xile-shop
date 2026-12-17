// Isolated domain action. No public command, D1 table, price or permission
// to enter a prior room is created. An eventual real adapter must derive
// identity/time, sold-item and former-lease proof from trusted ledgers.
const token=s=>typeof s==='string'&&/^[A-Za-z0-9:_-]{1,128}$/.test(s);
const scope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const flat=s=>typeof s==='string'&&/^road-\d+:1$/.test(s);
const num=n=>Number.isSafeInteger(n)&&n>=0;
const failure=reason=>({ok:false,reason});
const safeResult=(receipt,replay)=>({ok:true,receipt:{eventId:receipt.eventId,assetId:receipt.assetId,
  version:receipt.version,storage:'owner-storage',delta:0},replay});

// Atomic storage contract: transaction(fn) either commits all asset+receipt
// changes or throws and rolls back. All facts are read inside that transaction.
// A false CAS performs no write. Receipt keys are UNIQUE(owner,eventId).
export function recoverOwnedHomeItem({actor,world,request,registry}={}){
 if(!token(actor)||!token(world?.epoch)||!num(world?.tick)||
    !request||Object.keys(request).sort().join(',')!=='assetId,eventId'||
    !uuid(request.assetId)||!uuid(request.eventId))return failure('invalid-request');
 if(typeof registry?.transaction!=='function')return failure('asset-register-unavailable');
 const {assetId,eventId}=request;
 try{
  return registry.transaction(tx=>{
   const prior=tx.receipt(actor,eventId);
   if(prior){
    if(prior.owner!==actor||prior.epoch!==world.epoch||prior.eventId!==eventId||
       prior.assetId!==assetId||prior.delta!==0||prior.storage!=='owner-storage'||!num(prior.version))
     return failure('event-conflict');
    return safeResult(prior,true)
   }
   const asset=tx.ownedAsset(actor,assetId);
   if(!asset||asset.id!==assetId||asset.owner!==actor||asset.status!=='owned'||
      !token(asset.acquisition)||!num(asset.version)||!num(asset.version+1))return failure('no-owned-placed-item');
   const pos=asset.placement;
   if(!pos||pos.epoch!==world.epoch||!flat(pos.unit)||!scope(pos.leaseScope)||
      !token(pos.leaseReceiptId)||!token(pos.character)||!num(pos.generation)||pos.generation<1)
    return failure('no-owned-placed-item');
   const proof=tx.purchase(actor,asset.acquisition);
   if(!proof||proof.kind!=='formal-owned-furniture'||proof.committed!==true||proof.epoch!==world.epoch||
      proof.id!==asset.acquisition||proof.owner!==actor||proof.assetId!==assetId||
      !token(asset.sku)||proof.sku!==asset.sku)return failure('purchase-not-verifiable');
   const old=tx.formerLease(actor,pos.leaseReceiptId);
   if(!old||old.confirmed!==true||old.id!==pos.leaseReceiptId||old.owner!==actor||
      old.epoch!==pos.epoch||old.unit!==pos.unit||old.scope!==pos.leaseScope||
      old.character!==pos.character||old.generation!==pos.generation||!num(old.until))
    return failure('former-rental-not-verifiable');
   if(world.tick<old.until)return failure('former-rental-still-active');
   const next={...asset,version:asset.version+1,placement:null,storage:'owner-storage'};
   const receipt={owner:actor,epoch:world.epoch,eventId,assetId,version:next.version,storage:next.storage,delta:0};
   if(!tx.compareAndStore(asset,next))return failure('placement-changed');
   tx.record(receipt);
   return safeResult(receipt,false)
  })
 }catch{return failure('asset-register-unavailable')}
}
