import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {apartment}=await import('../site/city2d-atlas.js');
const {generate,rect,delta}=await import('../site/city2d-build-model.js');
const {restore}=await import('../site/city2d-build-migrate.js');
const {homeInterior,freeHomeChange}=await import('../site/city2d-home-interior.js');
const {projectOwnedChair}=await import('../development/society/world63-owned-chair-projection.mjs');
const chairUUID='a371645b-7fb6-4a43-95bf-58bdc989ae2b';
const officialRoom=apartment(0).id+':1';
const ordinary={exit:[420,490,'出口','离开'],stairs:[630,450,'楼梯','上楼'],service:[420,250,'值班台','查看']};
const layoutScope='a'.repeat(64),uid='fixture-tenant',saleId='world63-furniture:fixture-purchase';
// Synthetic transaction rows only. Neither these names nor any quantity
// or price is a formal catalogue, nor can these fixtures reach a route.
function fixture(){
 const sku='fixture-durable-chair',sellerId='fixture-verified-seller',approvalId='fixture-archive-record',offerId='fixture-supply-request';
 return {
  user:uid,lease:{uid,unit:officialRoom,layoutScope,until:28},worldTick:17,ordinary,
  layout:{unit:officialRoom,city:0,layoutScope,revision:2,canEdit:true,plan:generate(officialRoom)},
  asset:{id:chairUUID,owner:uid,sku,kind:'chair',acquisition:saleId,placement:null},
  selection:{assetId:chairUUID,x:460,y:310,r:1},
  saleReceipt:{id:saleId,actor:uid,assetId:chairUUID,sku,source:'official-world63-furniture-v1',committed:true,sellerId,approvalId,offerId,offerRevision:3},
  seller:{id:sellerId,verifiedAtSale:true,approvalId},
  offer:{id:offerId,revision:3,sellerId,sku,kind:'chair',approvalId},
  stock:{assetId:chairUUID,sellerId,sku,kind:'chair',saleId,state:'sold',buyer:uid}
 }
}
test('verified same-UID bought instance reuses the existing chair art, collision and reachable sit interaction',()=>{
 const f=fixture(),result=projectOwnedChair(f);assert.equal(result.ok,true);
 assert.deepEqual(result.projection.plan.items.find(i=>i.id==='chair'),f.layout.plan.items.find(i=>i.id==='chair'));
 assert.deepEqual(result.placement,{assetId:chairUUID,unit:officialRoom,layoutScope,expectedRevision:2,x:460,y:310,r:1});
 const added=result.projection.plan.items.find(i=>i.id===chairUUID);
 assert.equal(added.kind,'chair');assert.equal(f.layout.plan.items.length,7);assert.equal(result.projection.plan.items.length,8);
 const calls=[];
 const canvas=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(o,k)=>o[k]??((...args)=>{calls.push([k,args])})});
 globalThis.document={createElement:()=>({getContext:()=>canvas})};
 const reopened=restore(officialRoom,delta(officialRoom,result.projection.plan),[{id:chairUUID,actor:uid,sold:0}],1);
 assert.deepEqual(reopened.items.find(i=>i.id===chairUUID),added);
 assert.throws(()=>restore(officialRoom,delta(officialRoom,result.projection.plan),[],1),/资产登记/);
 const view=homeInterior({...result.projection,plan:reopened},ordinary),target=view.stops['home-furn-'+chairUUID];
 assert.ok(calls.length>0,'existing art paints the layout');
 const [u,v]=target;assert.deepEqual(target.slice(2),['椅子','坐下',rect(added)]);
 assert.equal(view.canWalk(u,v),true);assert.equal(view.canWalk(463,316),false);
 assert.equal(view.use('home-furn-'+chairUUID,u,v),'坐下 · 移动可结束');
 assert.ok(view.stops['home-furn-chair'],'the floor-supplied chair is still here');
 assert.match(freeHomeChange(f.layout.plan,result.projection.plan,ordinary),/只可/,'existing free-formal route still cannot create this instance');
});
test('unverified supply, trial receipts, wrong owners and mismatched leases cannot produce an owned-chair projection',()=>{
 for(const [mutate,reason] of [
  [f=>{f.seller=null},'unverified-seller-or-stock'],[f=>{f.stock=null},'unverified-seller-or-stock'],
  [f=>{f.stock.saleId='not-the-purchase'},'unverified-seller-or-stock'],[f=>{f.offer.revision++},'unverified-seller-or-stock'],
  [f=>{f.saleReceipt.source='sandbox'},'no-official-purchase'],[f=>{f.saleReceipt.committed=false},'no-official-purchase'],
  [f=>{f.asset.owner='another-tenant'},'no-owned-chair'],[f=>{f.worldTick=f.lease.until},'active-lease-required'],
  [f=>{f.layout.layoutScope='b'.repeat(64)},'active-lease-required'],[f=>{f.asset.placement={unit:'elsewhere'}},'no-owned-chair'],
  [f=>{f.selection.assetId='chair'},'a-template-is-not-personal-stock'],[f=>{f.layout.plan.items=f.layout.plan.items.filter(i=>i.id!=='chair')},'duplicate-instance-or-missing-template']
 ]){
  const f=fixture();mutate(f);assert.deepEqual(projectOwnedChair(f),{ok:false,reason})
 }
});
test('placement cannot obstruct the official approach or duplicate an owned instance',()=>{
 const f=fixture();f.selection.x=620;f.selection.y=440;
 assert.match(projectOwnedChair(f).reason,/楼梯|通道/);
 const a=fixture(),first=projectOwnedChair(a);
 assert.equal(projectOwnedChair({...a,layout:first.projection}).ok,false);
 const router=readFileSync(new URL('../development/society/world63-cutover-router.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(router,/world63-owned-chair-projection/);
});
