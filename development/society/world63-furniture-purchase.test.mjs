import test from 'node:test';
import assert from 'node:assert/strict';
import {planFurniturePurchase as plan,currentFurnitureCommitMatches as matches} from './world63-furniture-purchase.mjs';
const data=()=>({buyer:'U-buyer',request:{eventId:'request-1',offerId:'offer-1',offerRevision:4},now:200,
 authority:{scope:'official-world63-furniture-v1',enabled:true,approvalId:'fixture-approval'},
 seller:{id:'seller',account:'U-seller',active:true},
 offer:{id:'offer-1',sku:'sku-lamp',kind:'lamp',sellerId:'seller',approvalId:'fixture-approval',revision:4,price:80,validFrom:100,validUntil:300},
 stock:{assetId:'956787d5-6093-470d-a61b-49310cc3c5e2',kind:'lamp',sku:'sku-lamp',sellerId:'seller',revision:12,state:'available'}});
test('without approved supply no purchase or asset',()=>{const d=data();delete d.authority;assert.deepEqual(plan(d),{ok:false,reason:'no-approved-supply'})});
test('server price and unique existing stock identity; zero-sum transfer',()=>{const d=data(),p=plan(d);assert.equal(p.asset.id,d.stock.assetId);assert.equal(p.asset.placement,null);assert.equal(p.asset.owner,d.buyer);assert.equal(p.expected.stockRevision,12);assert.equal(p.stock.revision,13);assert.deepEqual(p.transfers,[{actor:'U-buyer',delta:-80},{actor:'U-seller',delta:80}]);assert.equal(d.stock.state,'available')});
test('no client quote, old quote, expired offer, wrong seller, or unstocked model',()=>{const cases=[[d=>d.request.price=1,'invalid-request'],[d=>d.request.offerRevision=3,'offer-unavailable'],[d=>d.now=300,'offer-unavailable'],[d=>d.stock.sellerId='other','out-of-stock'],[d=>d.stock.kind='bed','out-of-stock'],[d=>d.stock.state='sold','out-of-stock']];for(const [mutate,reason] of cases){const d=data();mutate(d);assert.deepEqual(plan(d),{ok:false,reason})}});
test('repeat committed receipt without transfer; event cannot change quote or buyer',()=>{const d=data(),first=plan(d);d.prior=first.receipt;d.stock.state='sold';d.now=500;assert.deepEqual(plan(d),{ok:true,replay:true,assetId:first.asset.id});d.request.offerRevision++;assert.equal(plan(d).reason,'event-conflict');d.request.offerRevision--;d.buyer='other';assert.equal(plan(d).reason,'event-conflict')});

test('fresh commit guard rejects same-version price/seller changes and resources changed after quote',()=>{
 const d=data(),{expected}=plan(d);
 assert.equal(matches(expected,d,200),true);
 assert.equal(matches(expected,d,300),false);
 for(const change of [r=>r.offer.price++,r=>r.seller.account='U-else',r=>r.authority.enabled=false,
   r=>r.offer.revision++,r=>r.stock.revision++,r=>r.stock.state='sold',r=>r.stock.assetId='4ccb2b2c-2d4e-4291-ab5b-96ab48fb2df1']){
  const latest=data();change(latest);assert.equal(matches(expected,latest,200),false)
 }
});
