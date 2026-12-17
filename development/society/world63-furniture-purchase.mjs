// Domain planner only; no live seller, inventory or price is implied.
// Trusted rows and identifiers come from server storage, never the request.
const token=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,100}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const deny=reason=>({ok:false,reason});
export function planFurniturePurchase({buyer,request,authority,seller,offer,stock,prior,now}) {
 if(!token(buyer)||!integer(now)||!request||Object.keys(request).length!==3||
    !token(request.eventId)||!token(request.offerId)||!integer(request.offerRevision))return deny('invalid-request');
 const requestId='world63-furniture:'+request.eventId;
 if(prior){
  const {actor,id,offerId,offerRevision,assetId}=prior;
  return actor===buyer&&id===requestId&&offerId===request.offerId&&offerRevision===request.offerRevision&&uuid(assetId)?
   {ok:true,replay:true,assetId}:deny('event-conflict')
 }
 if(authority?.scope!=='official-world63-furniture-v1'||authority.enabled!==true||
    !token(authority.approvalId)||authority.approvalId!==offer?.approvalId)return deny('no-approved-supply');
 if(!seller||seller.active!==true||!token(seller.id)||!token(seller.account)||seller.account===buyer||
    !offer||offer.sellerId!==seller.id||!token(offer.sku)||!token(offer.kind)||
    offer.id!==request.offerId||offer.revision!==request.offerRevision||
    !integer(offer.price)||offer.price===0||!integer(offer.validFrom)||!integer(offer.validUntil)||
    now<offer.validFrom||now>=offer.validUntil)return deny('offer-unavailable');
 if(!stock||!uuid(stock.assetId)||stock.state!=='available'||stock.sellerId!==seller.id||stock.sku!==offer.sku||
    stock.kind!==offer.kind||!integer(stock.revision)||!integer(stock.revision+1))return deny('out-of-stock');
 return {ok:true,replay:false,
  expected:{offerId:offer.id,offerRevision:offer.revision,stockAssetId:stock.assetId,stockRevision:stock.revision},
  stock:{state:'sold',revision:stock.revision+1,saleId:requestId,buyer},
  asset:{id:stock.assetId,owner:buyer,sku:stock.sku,kind:stock.kind,acquisition:requestId,placement:null},
  receipt:{actor:buyer,id:requestId,offerId:offer.id,offerRevision:offer.revision,assetId:stock.assetId},
  transfers:[{actor:buyer,delta:-offer.price},{actor:seller.account,delta:offer.price}]}
}
