import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {Readable} from 'node:stream';
import {manifest,base,owner,stage,before,visual,declared} from './xl-map-02-a-object-delta-fixture.mjs';
import {createShadowObjectStore,objectArchivePin,restoreShadowObjectStore} from './xl-map-02-a-object-delta.mjs';
import {createShadowObjectEditor} from './xl-map-02-a-object-editor.mjs';
async function withServer(handler,run){
 const server=http.createServer(async(req,res)=>{
  try{
   const init={method:req.method,headers:req.headers};
   if(!['GET','HEAD'].includes(req.method)){init.body=Readable.toWeb(req);init.duplex='half';}
   const response=await handler(new Request('http://127.0.0.1'+req.url,init));
   res.writeHead(response.status,Object.fromEntries(response.headers));
   res.end(response.body?Buffer.from(await response.arrayBuffer()):undefined);
  }catch{res.writeHead(500);res.end('test adapter failure');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{return await run('http://127.0.0.1:'+server.address().port)}
 finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
}
test('real HTTP editor plans, validates, stages once under concurrent same-ID retry and reads exact rollback/archive',async()=>{
 const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
 let current=base.snapshotDigest,allowed=true,stagePermission=true,flipBeforeStage=false,readsAllowed=true,archiveScopeAllowed=true;
 const handler=createShadowObjectEditor({store,readCurrentCandidateBase:()=>current,authorize:(request,scope)=>{
   if(request.headers.get('authorization')!=='Bearer editor-fixture'||!allowed)return false;
   if(scope.phase==='before-stage'&&flipBeforeStage){current='f'.repeat(64);return true;}
   if(scope.phase==='before-stage')return stagePermission;
   if(scope.action.startsWith('read-'))return readsAllowed;
   if(scope.action==='archive'&&scope.phase==='after-read')return archiveScopeAllowed&&scope.declaredDistricts.length===2;
   return true;
 }});
 await withServer(handler,async origin=>{
   const headers={'authorization':'Bearer editor-fixture','content-type':'application/json'};
   const post=(path,data,h=headers)=>fetch(origin+'/shadow-object/'+path,{method:'POST',headers:h,body:JSON.stringify(data)});
   const get=path=>fetch(origin+'/shadow-object/'+path,{headers});
   assert.equal((await post('plan',stage,{'content-type':'application/json'})).status,403);
   assert.equal((await post('plan',{...stage,activate:true})).status,400);
   assert.equal(store.stats().stages,0);
   const pr=await post('plan',stage);assert.equal(pr.status,200);
   const plan=await pr.json();assert.equal(plan.activationEligible,false);assert.equal(plan.changes.length,2);assert.equal(store.stats().stages,0);
   const validationInput={...stage,expectedPlanId:plan.planId};
   assert.equal((await post('validate',{...validationInput,expectedPlanId:'0'.repeat(64)})).status,409);
   const vr=await post('validate',validationInput);assert.equal(vr.status,200);
   const validation=await vr.json();assert.equal(validation.formalValidationComplete,false);assert.equal(store.stats().stages,0);
   const stageInput={...validationInput,expectedValidationDigest:validation.validationDigest};
   assert.equal((await post('stage',{...stageInput,expectedValidationDigest:'0'.repeat(64)})).status,409);
   stagePermission=false;
   assert.equal((await post('stage',stageInput)).status,403);assert.equal(store.stats().stages,0);
   stagePermission=true;flipBeforeStage=true;
   assert.equal((await post('stage',stageInput)).status,409);assert.equal(store.stats().stages,0);
   flipBeforeStage=false;current=base.snapshotDigest;
   const replies=await Promise.all([post('stage',stageInput),post('stage',stageInput)]);
   assert.deepEqual(replies.map(x=>x.status),[200,200]);
   const [result,retry]=await Promise.all(replies.map(x=>x.json()));assert.deepEqual(result,retry);assert.equal(store.stats().stages,1);
   assert.equal(result.activationEligible,false);
   const obj=await get('object?snapshotDigest='+result.candidateSnapshotDigest+'&id='+encodeURIComponent(visual.id));
   assert.equal(obj.status,200);assert.equal((await obj.json()).value.id,visual.id);
   assert.equal((await get('object?snapshotDigest='+result.rollbackSnapshotDigest+'&id='+encodeURIComponent(visual.id))).status,404);
   for(const districtId of declared){
     const r=await get('district?snapshotDigest='+result.candidateSnapshotDigest+'&districtId='+districtId);
     assert.equal(r.status,200);assert.equal((await r.json()).value.districtId,districtId);
   }
   const old=await get('rollback-reference?stageId='+result.stageId);assert.deepEqual(await old.json(),{rollbackSnapshotDigest:base.snapshotDigest,activationEligible:false});
   const archive=await get('archive?stageId='+result.stageId);assert.equal(archive.status,200);
   const bytes=await archive.text(),restored=restoreShadowObjectStore(bytes,{expectedArchiveDigest:objectArchivePin(bytes),manifest,baseSnapshot:base,verifyOwnerRecord:owner});
   assert.deepEqual(restored.receipt,result);
   archiveScopeAllowed=false;assert.equal((await get('archive?stageId='+result.stageId)).status,403);archiveScopeAllowed=true;
   current='e'.repeat(64);
   assert.equal((await post('stage',stageInput)).status,409);assert.equal(store.stats().stages,1);
   // Changed observed base does not discard the old exact read reference.
   const oldObject=await get('object?snapshotDigest='+base.snapshotDigest+'&id='+before.id);
   assert.equal(oldObject.status,200);assert.equal((await oldObject.json()).value.id,before.id);
   readsAllowed=false;
   assert.equal((await get('object?snapshotDigest='+base.snapshotDigest+'&id='+before.id)).status,403);
   assert.equal((await post('activate',stageInput)).status,404);
   allowed=false;
   assert.equal((await get('archive?stageId='+result.stageId)).status,403);
 });
});
test('bounded editor body, malformed scope and same request distinct validated plan reject without stage',async()=>{
 const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
 const handler=createShadowObjectEditor({store,readCurrentCandidateBase:()=>base.snapshotDigest,maxBodyBytes:4096,authorize:()=>true});
 await withServer(handler,async origin=>{
   const headers={'content-type':'application/json'};
   const post=(path,value)=>fetch(origin+'/shadow-object/'+path,{method:'POST',headers,body:JSON.stringify(value)});
   assert.equal((await post('plan',{padding:'x'.repeat(5000)})).status,413);
   assert.equal((await post('plan',{...stage,declaredDistricts:[declared[0]]})).status,422);
   const p1=await (await post('plan',stage)).json(),q1={...stage,expectedPlanId:p1.planId};
   const v1=await (await post('validate',q1)).json();
   assert.equal((await post('stage',{...q1,expectedValidationDigest:v1.validationDigest})).status,200);
   const different={...stage,operations:[stage.operations[1]],declaredDistricts:[visual.districtIds[0]]};
   const p2=await (await post('plan',different)).json(),q2={...different,expectedPlanId:p2.planId};
   const v2=await (await post('validate',q2)).json();
   assert.equal((await post('stage',{...q2,expectedValidationDigest:v2.validationDigest})).status,409);
   assert.equal(store.stats().stages,1);
 });
});
