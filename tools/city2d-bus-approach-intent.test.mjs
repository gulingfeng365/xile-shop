import assert from 'node:assert/strict';
import {test} from 'node:test';
import {busApproachDraftStorage,prepareBusApproachPreview,busApproachPreviewNotice} from '../site/city2d-bus-approach-intent.js';

const scope='a'.repeat(64),changedScope='b'.repeat(64);
const good={scope,feet:[120,240],revision:1,safeStreet:true,hidden:false,hasJourney:false,paymentPending:false};
const focal={id:'official-library-frontage',name:'图书馆',point:[432,654]};
const selection={destinationId:focal.id,modes:['公交','地铁'],seat:'old',ticket:'old',start:[1,1],route:'old',consent:true};
const first={phase:'approach',boardingIndex:0,paymentPending:false};
function sample(){
 let clock=1000;
 const map=new Map(),storage=()=>({getItem:k=>map.get(k),removeItem:k=>map.delete(k),setItem:(k,v)=>map.set(k,v)});
 return {drafts:busApproachDraftStorage({storage,now:()=>clock}),map,tick:dt=>{clock+=dt}};
}
function assertSave(h){
 assert.equal(h.drafts.save(scope,selection,first),true);
}

test('first approach saves only canonical destination id and preferences, never prior ride or permission',()=>{
 const h=sample();assertSave(h);
 const [row]=[...h.map.values()].map(JSON.parse);
 assert.deepEqual(Object.keys(row).sort(),['destinationId','modes','scope','timestamp','version']);
 assert.deepEqual(row.modes,['公交','地铁']);
 assert.equal(h.drafts.save(scope,selection,{...first,boardingIndex:1}),false);
 assert.equal(h.drafts.save(scope,selection,{...first,phase:'wait'}),false);
 assert.equal(h.drafts.save(scope,selection,{...first,paymentPending:true}),false);
 assert.equal(h.drafts.save(scope,{...selection,modes:['公交','普铁']},first),false);
 assert.equal(h.drafts.save(scope,{...selection,modes:['地铁']},first),false);
});

test('safe-point restore is a fresh offer, one shot, canonical resolver supplies point',async()=>{
 const h=sample();assertSave(h);let resolutions=0;
 const args={drafts:h.drafts,readContext:()=>good,
  resolveDestination:id=>{assert.equal(id,focal.id);resolutions++;return focal}};
 const preview=await prepareBusApproachPreview(args);
 assert.deepEqual(preview.origin,[120,240]);assert.deepEqual(preview.destination,focal);
 assert.deepEqual(preview.modes,['公交','地铁']);
 assert.equal(await prepareBusApproachPreview(args),null);assert.equal(resolutions,1);
 assert.equal(busApproachPreviewNotice(preview,{kind:'bus'}).kind,'bus-offer');
 assert.equal(busApproachPreviewNotice(preview,{kind:'bus'},{pending:true}).kind,'pending');
 assert.deepEqual(busApproachPreviewNotice(preview,{kind:'walk'}),
  {kind:'walk-only',text:'当前只核对到全程步行路线。若要步行，请另行确认。'});
 assert.equal(busApproachPreviewNotice(preview,{kind:'metro2'}).kind,'unavailable');
});

test('role, scene, location, or preview revision changes cannot resolve or publish a stale preview',async()=>{
 for(const override of [{scope:changedScope},{feet:[120,241]},{revision:2},{safeStreet:false},{paymentPending:true},{hasJourney:true}]){
  const h=sample();assertSave(h);let context=good,finish;
  const start=prepareBusApproachPreview({drafts:h.drafts,readContext:()=>context,
   resolveDestination:()=>new Promise(resolve=>{finish=resolve})});
  context={...good,...override};finish(focal);
  assert.equal(await start,null);
 }
 const h=sample();assertSave(h);let ctx=good;
 const offer=await prepareBusApproachPreview({drafts:h.drafts,readContext:()=>ctx,resolveDestination:()=>focal});
 ctx={...good,revision:2};
 assert.equal(busApproachPreviewNotice(offer,{kind:'bus'}).kind,'stale');
});

test('invalid launch state, expired, unmatched or missing destination cannot yield a preview',async()=>{
 for(const override of [{hidden:true},{hasJourney:true},{paymentPending:true},{safeStreet:false},{revision:undefined},{feet:[]}]) {
  const h=sample();assertSave(h);
  assert.equal(await prepareBusApproachPreview({drafts:h.drafts,readContext:()=>({...good,...override}),
   resolveDestination:()=>{throw Error('must not resolve')}}),null);
 }
 for(const resolved of [null,{...focal,id:'another-place'},{...focal,point:[Infinity,0]}]){
  const h=sample();assertSave(h);
  assert.equal(await prepareBusApproachPreview({drafts:h.drafts,readContext:()=>good,resolveDestination:()=>resolved}),null);
 }
 const h=sample();assertSave(h);h.tick(900001);assert.equal(h.drafts.take(scope),null);
});
