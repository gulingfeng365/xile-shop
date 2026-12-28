import test from 'node:test';
import assert from 'node:assert/strict';
import {mountFormalPopulationPanel} from '../../site/city2d-formal-population-panel.js';
import {attachPublicAdultGate,openingOccupationSlot,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';

const epoch={epochId:'national-initial-world.formal.v2',epochAt:1800000000000};
function payload(ordinal=1){
 return {...epoch,worldVersion:7,definition:'world63-pop-index-v1',readOnly:true,
  identityBasis:'generated-frozen-baseline-not-registered-cid',
  resident:resolveGeneratedPopulation(ordinal,epoch),openingOccupation:openingOccupationSlot(ordinal)};
}
// Exercise the actual lookup form without a server, session, or browser.
class Element{
 constructor(tag,ownerDocument){
  Object.assign(this,{tag,ownerDocument,children:[],dataset:{},style:{},isConnected:true,label:''});
 }
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;this.label=''}
 setAttribute(){}
 set textContent(text){this.label=text;this.children=[]}
 get textContent(){return [this.label,...this.children.map(c=>c.textContent)].join(' ')}
}
async function lookup(result){
 const doc={createElement:tag=>new Element(tag,doc)};
 const detail=mountFormalPopulationPanel(new Element('main',doc),{fetcher:async(url,init)=>{
  assert.equal(init.method,'GET');
  assert.match(url,/feed=occupation-population-index&resident=/);
  return Response.json({populationIndex:result});
 }});
 detail.open=true;
 const form=detail.children.find(c=>c.tag==='form');
 form.children[0].value=String(result.resident.ordinal);
 await form.onsubmit({preventDefault(){}});
 assert.match(detail.textContent,/稳定身份引用/);
 return detail.textContent;
}
const hidden=/初始模型职业|开局模型单位|岗位任务/;
test('title and duties require the same original position and age evidence',async()=>{
 const p=payload();
 assert.match(await lookup(attachPublicAdultGate(p)),/初始模型职业.*开局模型单位.*岗位任务/);
 for(const history of [{qualification:{adultAgeGateSatisfied:false}},{ageConflict:true}]){
  const r=payload();
  r.resident.historicalC38Identity=history;
  const response=attachPublicAdultGate(r);
  assert.equal(response.openingOccupation,null);
  assert.doesNotMatch(await lookup(response),hidden);
  assert.doesNotMatch(await lookup(r),hidden);
 }
 assert.doesNotMatch(await lookup({...p,openingOccupation:null}),hidden);
 assert.doesNotMatch(await lookup({...p,openingOccupation:{...p.openingOccupation,post:0}}),hidden);
 const unclassified=payload(10000);
 assert.equal(unclassified.resident.initialOccupation.status,'unclassified');
 assert.match(await lookup(unclassified),/开局模型未分类，不能据此判定失业/);
});

test('a sparse append response does not imply unemployment or disclose private employment data',async()=>{
 for(const revoked of [false,true]){
  const r=payload();
  r.unifiedGeneratedAdmission={baselinePopulation:25000000,firstRangeAdmitted:600000,
   appendRangeAdmitted:24400000,registeredRangeTotal:25000000,activeRangeTotal:revoked?600000:25000000,
   retainedRangeTotal:25000000,outsideRegisteredRange:0,firstRangeMaterializedRows:0,appendMaterializedRows:1,
   rawGeneratedMaterializedRows:1,unclassifiedGeneratedMaterializedRows:0,actualDuty:null,appendRevoked:revoked,
   appendMaterializationOpen:!revoked,addedPopulation:0,writes:0,scopeHash:'a'.repeat(64),bitmapRoot:'b'.repeat(64),
   resident:{ordinal:r.resident.ordinal,admissionSource:'append-only-tranche-v1',registeredRangeAdmitted:true,
    registeredGeneration:1,materialized:true,materializationOpen:!revoked,formalRangeAdmitted:true,addedPopulation:0,
    registeredCid:'npc-cid-'+'c'.repeat(64),current:{age:31,lifeState:'active',reason:'verified-sparse-state-projection'}}};
  const text=await lookup(attachPublicAdultGate(r));
  assert.match(text,/已有正式状态记录.*未提供实际岗位与出勤明细.*不能据此判定失业或缺勤/);
  assert.doesNotMatch(text,hidden);
  r.unifiedGeneratedAdmission.resident.current.occupation={roleKey:'unverified-private-role'};
  assert.doesNotMatch(await lookup(r),/unverified-private-role/);
  r.unifiedGeneratedAdmission.scopeHash='invalid';
  assert.doesNotMatch(await lookup(r),/已有正式状态记录|初始模型职业|开局模型单位|npc-cid-/);
 }
});
