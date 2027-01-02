// Explicitly synthetic preview quotes, no real merchants, inventory, orders,
// delivery or receipts. Production must inject original owners.
import {basketQuery} from './xl-choice-01-basket.mjs';
import {planSplitBasket,choiceSplitBasketAuthority} from './xl-choice-01-split-basket.mjs';
export const splitPreviewQuery={fulfillment:'delivery',lines:[{sku:'apple',specificationId:'four-pack',quantity:2},{sku:'milk',specificationId:'950ml',quantity:3}]};
export async function readSplitPreview({query}={}){
 const scope={epochId:'explicit-split-preview',regionId:'isolated-preview',actorScope:'isolated-preview-role',worldVersion:1,worldMs:100},target=await basketQuery(query);
 if(!target||target.queryKey!==(await basketQuery(splitPreviewQuery)).queryKey)return {ok:false,authorizesOrder:false};
 const partialQuotes=[];
 for(const [id,idx,prices] of [['A',[0,1],[12,9]],['B',[0],[7]],['C',[1],[6]]]){
  const q=await basketQuery({fulfillment:'delivery',lines:idx.map(i=>splitPreviewQuery.lines[i])});
  partialQuotes.push({query:q,inventoryGroup:'fixture-'+id,inventoryGroupVerified:true,snapshot:{authorityVerified:true,scope,queryKey:q.queryKey,currency:'联邦币',version:'fixture-1',complete:true,offers:[{
   authorityVerified:true,scope,queryKey:q.queryKey,fulfillment:'delivery',offerId:id,sellerId:'fixture-'+id,sellerName:'合成商家 '+id,version:'fixture-1',updatedAt:90,expiresAt:120,open:true,fulfillmentVerified:true,linesComplete:true,
   lines:q.lines.map((l,i)=>({...l,name:l.sku,specificationLabel:l.specificationId,unitPrice:prices[i],availableStock:10,quantityLimit:20})),deliveryFee:2,taxCost:1,mandatoryFees:0
  }]}})
 }
 return planSplitBasket({scope,query,source:{authorityVerified:true,scope,queryKey:target.queryKey,completeCover:true,partialQuotes}},choiceSplitBasketAuthority);
}
