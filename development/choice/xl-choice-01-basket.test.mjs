import test from 'node:test';import assert from 'node:assert/strict';
import {choiceBasketAuthority as A,basketQuery,projectPhysicalBasketQuotes,projectOfficialCatalogueBasket,officialPackageId} from './xl-choice-01-basket.mjs';
import {exactBasketCommitProtocol} from './xl-choice-01-exact-basket.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
const scope={epochId:'fixture',worldVersion:12,worldMs:100,regionId:'fixture-city'};
const apple={sku:'apples',specificationId:'box-four',quantity:2},milk={sku:'milk',specificationId:'bottle-950ml',quantity:3};
const line=(q,price,stock=20)=>({sku:q.sku,specificationId:q.specificationId,name:q.sku,specificationLabel:q.specificationId,unitPrice:price,availableStock:stock,quantityLimit:20});
async function fixture(mode='delivery'){
 const query=await basketQuery({fulfillment:mode,lines:[apple,milk]});
 const quote=(id,prices,extras={})=>({authorityVerified:true,scope,queryKey:query.queryKey,fulfillment:mode,offerId:id,sellerId:'seller-'+id,sellerName:'合成商家 '+id,
  version:'rev1',updatedAt:90,expiresAt:120,open:true,fulfillmentVerified:true,linesComplete:true,lines:[line(apple,prices[0]),line(milk,prices[1])],
  deliveryFee:mode==='delivery'?5:0,taxCost:2,mandatoryFees:1,deliveryMs:6000,metres:150,...extras});
 const snapshot={authorityVerified:true,scope,queryKey:query.queryKey,currency:'联邦币',version:'snapshot1',complete:true,
  offers:[quote('A',[10,8]),quote('B',[8,7],{deliveryFee:20}),quote('C',[2,1],{deliveryFee:null}),quote('D',[1,1],{lines:[line(apple,1,1),line(milk,1)]})]};
 const reader=createChoiceReader({readSnapshot:async()=>{const p=await projectPhysicalBasketQuotes({scope,query,snapshot},A);return {authorized:p.ok,scope,query:query.queryKey,complete:p.complete,version:snapshot.version,options:p.options}},readCurrentOption:async()=>null},choiceReadAuthority);
 return {query,quote,snapshot,search:()=>reader.search({domain:'shopping',scope,query:query.queryKey},choiceReadAuthority)};
}
test('same exact multi-SKU quantities, total fee arithmetic, incomplete cheap offer blocks minimum, stock shortage excluded',async()=>{
 const f=await fixture(),r=await f.search();
 const a=r.options.find(x=>x.id==='A'),b=r.options.find(x=>x.id==='B'),c=r.options.find(x=>x.id==='C'),d=r.options.find(x=>x.id==='D');
 assert.equal(a.metrics.goodsSubtotal,44);assert.equal(a.metrics.totalCost,52);assert.equal(b.metrics.goodsSubtotal,37);assert.equal(b.metrics.totalCost,60);
 assert.equal(c.metrics.totalCost,null);assert.equal(c.availability,'unknown');assert.equal(d.availability,'unavailable');
 assert.equal(r.lowestTotalCost,null);assert.equal(a.orderLines[0].quantity,2);assert.equal(a.orderLines[1].quantity,3);assert.equal(a.fulfillment,'delivery');assert.equal(a.metrics.metres,null);
 // Known exact complete coverage and only available complete-price offers:
 // lower shelf subtotal B is not the lowest delivered total.
 f.snapshot.offers.splice(2,1);
 const exact=await f.search();assert.equal(exact.lowestTotalCost,52);assert.equal(exact.options[0].id,'A');
 f.snapshot.complete=false;assert.equal((await f.search()).lowestTotalCost,null);
});
test('different package, insufficient quantity, unknown fees or closed pickup cannot pose as exact lowest price',async()=>{
 const f=await fixture('pickup');f.snapshot.offers=[
 f.quote('A',[10,8]),f.quote('cheap-other-pack',[1,1],{lines:[{...line(apple,1),specificationId:'single-apple'},line(milk,1)]}),
 f.quote('closed',[1,1],{open:false}),f.quote('missing-fee',[1,1],{mandatoryFees:null}),
 f.quote('missing-hours',[1,1],{open:null}),f.quote('unverified-route',[1,1],{fulfillmentVerified:null})];
 let r=await f.search();assert.equal(r.lowestTotalCost,null);
 assert.equal(r.options.find(x=>x.id==='cheap-other-pack').availability,'unavailable');
 assert.equal(r.options.find(x=>x.id==='closed').availability,'unavailable');
 assert.equal(r.options.find(x=>x.id==='unverified-route').metrics.metres,null);
 f.snapshot.offers=f.snapshot.offers.slice(0,3);r=await f.search();assert.equal(r.lowestTotalCost,47);
 assert.equal((await projectPhysicalBasketQuotes({scope,query:f.query,snapshot:{...f.snapshot,queryKey:'wrong'}},A)).ok,false);
 assert.equal(await basketQuery({fulfillment:'pickup',lines:[apple,{...apple,specificationId:'single'}]}),null);
 const combined=await basketQuery({fulfillment:'pickup',lines:[apple,{...apple,quantity:3}]});assert.equal(combined.lines[0].quantity,5);
 assert.equal(await basketQuery({fulfillment:'pickup',lines:[{...apple,quantity:21}]}),null);
});
test('public official catalogue price never claims physical stock or delivery; virtual quantity requires original checkout proof',async()=>{
 const catalogue={zone:'residential',currency:'联邦币',products:[{id:'red-fuji-apples',name:'红富士苹果',price:15,description:'一袋四枚'},{id:'milk',name:'鲜奶',price:18,description:'950毫升'}]};
 const lines=await Promise.all(catalogue.products.map(async p=>({sku:p.id,specificationId:await officialPackageId(p),quantity:2})));
 const ownerProof={authorityVerified:true,source:'original-virtual-checkout-session',scope,zone:'residential',checkoutAllowed:true,exactLineCommitProtocol:exactBasketCommitProtocol,atomicLineDigestVerified:true};
 const input={scope,catalogue,ownerProof,expiresAt:120};
 const physical=await projectOfficialCatalogueBasket({...input,query:{fulfillment:'delivery',lines}},A);assert.equal(physical.options[0].metrics.goodsSubtotal,66);assert.equal(physical.options[0].metrics.totalCost,null);assert.equal(physical.options[0].availability,'unknown');assert.equal(physical.options[0].orderLines[0].availableStock,null);
 const virtual=await projectOfficialCatalogueBasket({...input,query:{fulfillment:'virtual-inventory',lines}},A);assert.equal(virtual.options[0].metrics.totalCost,66);assert.equal(virtual.options[0].availability,'available');assert(virtual.options[0].orderLines.every(x=>x.availableStock===null));
 const noAtomic=await projectOfficialCatalogueBasket({...input,ownerProof:{...ownerProof,atomicLineDigestVerified:false},query:{fulfillment:'virtual-inventory',lines}},A);assert.equal(noAtomic.options[0].availability,'unknown');
 const noAuth=await projectOfficialCatalogueBasket({...input,ownerProof:null,query:{fulfillment:'virtual-inventory',lines}},A);assert.equal(noAuth.options[0].availability,'unknown');
 assert.equal((await projectOfficialCatalogueBasket({...input,query:{fulfillment:'virtual-inventory',lines:[{...lines[0],specificationId:'wrong-pack'}]}},A)).options[0].metrics.totalCost,null);
});
