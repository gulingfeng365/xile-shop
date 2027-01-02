import test from 'node:test';import assert from 'node:assert/strict';
import {createChoiceReader,choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const scope={epochId:'native-fixture',worldVersion:1,worldMs:100,regionId:'native-test-region',actorScope:'native-isolated-actor'},query='native-market-fixture';
const line={sku:'native-market:苹果',specificationId:'native-market-original-portion:苹果',name:'苹果',specificationLabel:'原单份',quantity:1,unitPrice:9,availableStock:null,stockAtLeastOne:true};
const base={id:'market:0:1',version:'native-fixture-v1',source:'original-native-market-single-portion-v1',label:'原市场单份',scope,updatedAt:100,expiresAt:200,availability:'available',fulfillment:'pickup',orderLines:[line],metrics:{goodsSubtotal:9,totalCost:9,deliveryFee:0,taxCost:0,mandatoryFees:0}};
async function read(o){const r=createChoiceReader({readSnapshot:async()=>({authorized:true,scope,query,complete:true,version:'v',options:[o]}),readCurrentOption:async()=>({authorized:true,option:o})},C);return r.search({domain:'shopping',scope,query},C)}
test('native one-portion stock lower bound cannot be promoted to exact stock, bulk, delivery, other source or wrong specification',async()=>{
 const a=await read(base);assert.equal(a.lowestTotalCost,9);assert.equal(a.options[0].orderLines[0].availableStock,null);assert.equal(a.options[0].confirmationPolicy,'review-only');
 for(const o of [{...base,source:'original-physical-fulfillment-quote'},{...base,fulfillment:'delivery'},{...base,orderLines:[{...line,quantity:2,availableStock:2}],metrics:{...base.metrics,goodsSubtotal:18,totalCost:18}},{...base,orderLines:[{...line,specificationId:'foreign'}]},{...base,orderLines:[{...line,stockAtLeastOne:false}]},{...base,metrics:{...base.metrics,taxCost:null}}]){
  const q=await read(o);assert(q.ok);assert.equal(q.options[0].availability,'unknown');assert.equal(q.lowestTotalCost,null);
 }
});
