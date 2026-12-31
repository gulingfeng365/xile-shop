import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {composePinnedSceneCondition,recoveryAnchor,restoreG10Main} from './world63-g10-scene-condition-composer.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';

const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
                   x=>x.toString(16).padStart(2,'0')).join('');
// A fixture of the exact observed minified branch and its lexical variables.
// This executes that branch, not a whole production module or HTTP request.
const source='const j1=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;'+
 'globalThis.project=function(e,t,m){const r=e.health,d=e.generation??1,A=null,u=false,h=e.sceneHazard,g=h?.rescue;'+
 'let w=m===true&&e.lifeStatus!=="deceased"&&r===1&&typeof e.cid==="string"&&e.cid.length>0&&j1(d,1,Number.MAX_SAFE_INTEGER)'+
 '&&h?.cid===e.cid&&h.generation===d&&g?.kind==="water"&&g.stage==="assisted-return"&&g.cid===e.cid&&g.generation===d&&j1(t,0,Number.MAX_SAFE_INTEGER)'+
 recoveryAnchor+',...w?{waterRescue:w}:{}}};\n// untouched suffix é';
const peer='export const neighboringModule = "ordinary unchanged";';
async function snap(main=source){
 const pin={deploymentId:'fixture-deployment',versionId:'fixture-version',workerSha:await sha(main),moduleCount:2};
 const base={deploymentId:pin.deploymentId,activeVersionId:pin.versionId,latestVersionId:pin.versionId,trafficPercent:100,
  modules:new Map([['worker.js',main],['peer.mjs',peer]])};
 return {base,pin};
}
function view(code){const c={};runInNewContext(code,c);return c.project}
const receipt={schema:'world63-formal-clinic-receipt-v1',formal:true,cid:'synthetic',generation:2,
 worldMs:200,healthBefore:1,healthAfter:36,hospitalPresenceVerified:true,
 careKind:'existing-hospital-care',settlement:'existing-society-receipt'};
const baseActor={cid:'synthetic',generation:2,health:1,
 sceneHazard:{cid:'synthetic',generation:2,rescue:{kind:'water',stage:'assisted-return',cid:'synthetic',generation:2,at:100}}};

test('only one known span changes, other modules and suffix are byte-preserved, exact restore',async()=>{
 const {base,pin}=await snap();
 const result=await composePinnedSceneCondition(base,pin);
 assert.equal(result.modules.size,2);
 assert.equal(result.modules.get('peer.mjs'),peer);
 assert.equal(base.modules.get('worker.js'),source);
 const target=result.modules.get('worker.js'),{offset,beforeLength,afterLength}=result.scope;
 assert.equal(target.slice(0,offset),source.slice(0,offset));
 assert.equal(target.slice(offset+afterLength),source.slice(offset+beforeLength));
 assert.equal(await sha(target),result.afterSha);
 assert.equal(await restoreG10Main(target,result),source);
 await assert.rejects(()=>restoreG10Main(target+' ',result),/drifted/);
});
test('existing canary reproduces the stale read, fixed minified span matches source candidate',async()=>{
 const {base,pin}=await snap(),changed=(await composePinnedSceneCondition(base,pin)).modules.get('worker.js');
 const oldView=view(source),patched=view(changed);
 const actor={...baseActor,formalClinicReceipts:[receipt]};
 assert.equal(oldView(actor,250,true).waterRescue,'assisted-return');
 assert.equal(patched(actor,250,true).waterRescue,undefined);
 const hostile=[{...receipt,cid:'other'},{...receipt,generation:1},{...receipt,worldMs:99},
  {...receipt,worldMs:300},{...receipt,worldMs:100},{...receipt,healthAfter:1},{...receipt,healthAfter:'99'},
  {...receipt,formal:false},{...receipt,settlement:'preview'},{...receipt,careKind:'simulated'},
  {...receipt,hospitalPresenceVerified:false}];
 const pathCases=[actor,baseActor,...hostile.map(r=>({...baseActor,formalClinicReceipts:[r]})),
  {...baseActor,sceneHazard:{...baseActor.sceneHazard,rescue:{...baseActor.sceneHazard.rescue,at:220}},
   formalClinicReceipts:[receipt]},
  {...actor,health:100},{...actor,lifeStatus:'deceased'},
  {...actor,generation:3}, {...actor,formalClinicReceipts:[...Array(12)].map((_,i)=>({...receipt,worldMs:99-i})).concat(receipt)},
  {...actor,formalClinicReceipts:[...Array(12)].map(()=>({...receipt,cid:'other'})).concat(receipt)}];
 for(const candidate of pathCases){
  for(const own of [true,false]){
   const projected=patched(candidate,250,own);
   assert.equal(projected.waterRescue,sceneCondition(candidate,250,own).waterRescue);
   assert.equal(projected.health.value,candidate.health);
   assert.equal(Object.hasOwn(projected,'formalClinicReceipts'),false);
  }
 }
});
test('reject different version, deployment, split traffic, extra module, drift and anchor ambiguity',async()=>{
 const {base,pin}=await snap();
 for(const change of [{latestVersionId:'other'},{activeVersionId:'other'},{deploymentId:'other'},{trafficPercent:99},
  {modules:new Map([...base.modules,['other.js','unchanged']])}]){
  await assert.rejects(()=>composePinnedSceneCondition({...base,...change},pin),/Unpinned active\/latest/);
 }
 const changed=new Map(base.modules);changed.set('worker.js',source+' ');
 await assert.rejects(()=>composePinnedSceneCondition({...base,modules:changed},pin),/main contents/);
 for(const edit of [source+recoveryAnchor,source.replace(recoveryAnchor,'')]){
  const r=await snap(edit);
  await assert.rejects(()=>composePinnedSceneCondition(r.base,r.pin),/anchor/);
 }
});
