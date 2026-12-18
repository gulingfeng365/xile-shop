import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {apartment} from '../site/city2d-atlas.js';
import {generate,rect,walk} from '../site/city2d-build-model.js';
import {planFurnitureCheckout,confirmedPrivateFurniture,previewPrivateFurniturePlacement} from '../development/society/world63-furniture-contract.mjs';
const ids={request:'6b5ef7e1-36b5-42f4-9af4-bf356ddeeae9',item:'a371645b-7fb6-4a43-95bf-58bdc989ae2b'};
const empty=JSON.parse(readFileSync(new URL('../design/building/formal-furniture-integration.example.json',import.meta.url),'utf8'));
const valid={approved:true,effective:0,until:90};
const fixture=()=>({authority:{actor:'preview-buyer',tick:42,worldVersion:9,paused:false},
 request:{eventId:ids.request,offerId:'fixture-offer',revision:1,shownAmount:137},
 registry:{...empty,skus:[{...valid,id:'fixture-sku',kind:'chair',approvalId:'sku-review'}],
  sellers:[{...valid,id:'fixture-shop',open:true,licenceId:'reviewed-cabinet'}],
  licences:[{...valid,id:'reviewed-cabinet',sellerId:'fixture-shop',kind:'furniture-retail'}],
  offers:[{...valid,id:'fixture-offer',sellerId:'fixture-shop',licenceId:'reviewed-cabinet',sku:'fixture-sku',revision:1,amount:137}],
  stock:[{id:ids.item,kind:'chair',sellerId:'fixture-shop',sku:'fixture-sku',revision:3,offerRevision:1,owner:null,state:'available'}]}});
test('no default product: empty form and each independently missing or inappropriate authority rejects',()=>{
 const f=fixture();assert.equal(planFurnitureCheckout({...f,registry:empty}).ok,false);
 for(const [list,reason] of [['skus','approved-sku-required'],['sellers','approved-open-seller-required'],
  ['licences','approved-furniture-licence-required'],['offers','approved-current-quote-required'],['stock','verified-single-instance-stock-required']]){
  assert.equal(planFurnitureCheckout({...f,registry:{...f.registry,[list]:[]}}).reason,reason);
 }
 f.registry.licences[0].kind='short-stay';
 assert.equal(planFurnitureCheckout(f).reason,'approved-furniture-licence-required');
});
test('retail approval does not authorize an unconfirmed price or different stock revision',()=>{
 const f=fixture(),plan=planFurnitureCheckout(f);
 assert.equal(plan.ok,true);assert.equal(plan.transaction.amount,137);
 assert.deepEqual(plan.precondition,{worldVersion:9,stockRevision:3,offerRevision:1});
 assert.equal(planFurnitureCheckout({...f,request:{...f.request,shownAmount:80}}).ok,false);
 assert.equal(planFurnitureCheckout({...f,request:{...f.request,actor:'other'}}).ok,false);
 f.registry.stock[0].offerRevision++;
 assert.equal(planFurnitureCheckout(f).ok,false);
});
test('only committed and already-private matching instance can preview safely alongside unchanged room-provided furniture',()=>{
 const f=fixture(),t=planFurnitureCheckout(f).transaction,asset={instanceId:ids.item,owner:t.actor,sku:t.sku,kind:t.kind,custody:t.custody,acquisition:t.requestId};
 const worldVersion=10,receipt={state:'committed',version:10,delta:-t.amount,transaction:t};
 const home=apartment(0),unit=home.id+':1',layoutScope='c'.repeat(64),plan=generate(unit);
 const ordinary={exit:[420,490],service:[420,250],stairs:[630,450]};
 const ctx={authority:{...f.authority,worldVersion},receipt,asset,ordinary,
  layout:{unit,revision:2,layoutScope,plan,canEdit:true},lease:{actor:t.actor,until:77,unit,layoutScope},
  selection:{id:ids.item,revision:2,x:460,y:310,r:1}};
 assert.equal(confirmedPrivateFurniture({actor:'another-buyer',worldVersion,receipt,asset}).ok,false);
 assert.equal(confirmedPrivateFurniture({actor:t.actor,worldVersion:9,receipt,asset}).ok,false);
 assert.equal(confirmedPrivateFurniture({actor:t.actor,worldVersion,receipt:{...receipt,state:'pending'},asset}).ok,false);
 const result=previewPrivateFurniturePlacement(ctx);assert.equal(result.ok,true);
 assert.deepEqual(result.plan.items.slice(0,plan.items.length),plan.items);
 assert.equal(walk(result.plan,465,315),false);
 assert.deepEqual(rect(result.plan.items.at(-1)),[460,310,20,20]);
 assert.equal(previewPrivateFurniturePlacement({...ctx,selection:{...ctx.selection,x:410,y:480}}).ok,false);
 assert.equal(previewPrivateFurniturePlacement({...ctx,selection:{...ctx.selection,id:'chair'}}).ok,false);
 assert.equal(previewPrivateFurniturePlacement({...ctx,authority:{...ctx.authority,tick:77}}).ok,false);
});
