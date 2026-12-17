import assert from 'node:assert/strict';
import test from 'node:test';
import {homeMarketView} from '../site/city2d-home-market-view.js';
// Synthetic inbox only; these amounts and objects are not a game catalogue.
const actorScope='a'.repeat(64),layoutScope='b'.repeat(64),unit='road-7:1';
const context={actorScope,layoutScope,unit,worldTick:30,city:12,placeId:'test-counter'};
const quote={quoteId:'Q'.repeat(30),validUntil:31,title:'test offer',priceMinor:1234,currency:'test-unit',allowed:true};
const purchase={...quote,sku:'test-item',storeId:context.placeId,available:2,inventoryRevision:'test-revision',city:12};
const move={...quote,quoteId:'M'.repeat(32),destinationUnit:'road-8:1',serviceId:context.placeId,capacity:2,leaseRightVerified:true};
const inventory={assetId:'S'.repeat(24),title:'test owned item',state:'stored',allowed:true};
const data={actorScope,layoutScope,unit,storeOffers:[purchase],moveOffers:[move],ownedFurniture:[inventory]};
test('private official data must agree with the active actor/lease and room',()=>{
 for(const override of [{actorScope:'d'.repeat(64)},{layoutScope:'c'.repeat(64)},{unit:'road-1:1'}]){
  const view=homeMarketView({...data,...override},context);
  assert.equal(view.state,'unavailable');assert.deepEqual(view.inventory,[]);
 }
});
test('seller availability and location gate selection; only opaque references leave the UI',()=>{
 const view=homeMarketView(data,context);
 assert.equal(view.stores[0].priceMinor,1234);
 assert.deepEqual(view.stores[0].selection,{quoteId:quote.quoteId,layoutScope});
 assert.deepEqual(view.moves[0].selection,{quoteId:move.quoteId,layoutScope});
 assert.ok(view.inventory[0].canSelect);
 assert.equal(homeMarketView(data,{...context,placeId:'elsewhere'}).stores[0].canBuy,false);
 assert.equal(homeMarketView({...data,storeOffers:[{...purchase,available:0}]},context).stores[0].selection,null);
 assert.equal(homeMarketView({...data,moveOffers:[{...move,leaseRightVerified:false}]},context).moves[0].canMove,false);
});
test('expired or malformed offers, wrong city, and fake paper stock do not render actions',()=>{
 const late=homeMarketView(data,{...context,worldTick:31});
 assert.deepEqual(late.stores,[]);assert.deepEqual(late.moves,[]);
 const changed={...data,storeOffers:[{...purchase,priceMinor:null},{...purchase,city:11}],
  moveOffers:[{...move,destinationUnit:unit}],ownedFurniture:[{...inventory,state:'placed'}]};
 const view=homeMarketView(changed,context);
 assert.deepEqual(view.stores,[]);assert.deepEqual(view.moves,[]);assert.equal(view.inventory[0].canSelect,false);
});
