// Temporary candidate-only editor adapter; deliberately not a Worker route.
// The original owner verifier remains in the injected object store. This
// handler cannot activate, migrate, change a formal database or resolve
// private addresses.
const isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const isId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const json=(status,value,more={})=>new Response(JSON.stringify(value),{status,headers:{
  'content-type':'application/json; charset=utf-8','cache-control':'private, no-store',
  'vary':'Authorization','x-content-type-options':'nosniff',...more}});
const error=(status,code,more)=>json(status,{error:code,activationEligible:false},more);
const exactKeys=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join('|')===[...keys].sort().join('|');
const phaseByPath=new Map([
 ['/shadow-object/plan','plan'],['/shadow-object/validate','validate'],['/shadow-object/stage','stage'],
 ['/shadow-object/object','read-object'],['/shadow-object/district','read-district'],
 ['/shadow-object/rollback-reference','rollback-reference'],['/shadow-object/archive','archive']
]);
async function readBoundedJson(request,maxBodyBytes){
 if(request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return {error:415};
 const wanted=request.headers.get('content-length');
 if(wanted!==null&&(!/^\d+$/.test(wanted)||Number(wanted)>maxBodyBytes))return {error:413};
 const reader=request.body?.getReader();if(!reader)return {error:400};
 const chunks=[];let size=0;
 try{
   for(;;){const {value,done}=await reader.read();if(done)break;
     size+=value.byteLength;if(size>maxBodyBytes){await reader.cancel();return {error:413};}chunks.push(value);}
   const bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.byteLength;}
   return {value:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))};
 }catch{return {error:400};}finally{reader.releaseLock();}
}
function writeQuery(action,body) {
 const common=['requestId','expectedBaseDigest','operations','declaredDistricts'];
 const keys=action==='plan'?common:action==='validate'?[...common,'expectedPlanId']:[...common,'expectedPlanId','expectedValidationDigest'];
 if(!exactKeys(body,keys)||!isId(body.requestId)||!isSha(body.expectedBaseDigest)||
   !Array.isArray(body.operations)||!body.operations.length||!Array.isArray(body.declaredDistricts)||
   !body.declaredDistricts.length||body.declaredDistricts.some(id=>!isId(id))||new Set(body.declaredDistricts).size!==body.declaredDistricts.length||
   action!=='plan'&&!isSha(body.expectedPlanId)||action==='stage'&&!isSha(body.expectedValidationDigest))return null;
 return body;
}
function readQuery(action,url){
 const keys=action==='read-object'?['snapshotDigest','id']:action==='read-district'?['snapshotDigest','districtId']:['stageId'];
 if([...url.searchParams.keys()].some(k=>!keys.includes(k)||url.searchParams.getAll(k).length!==1))return null;
 const query=Object.fromEntries(url.searchParams);
 if(!exactKeys(query,keys)||action.startsWith('read-')&&!isSha(query.snapshotDigest)||
   action==='read-object'&&!isId(query.id)||action==='read-district'&&!isId(query.districtId)||
   !action.startsWith('read-')&&!isSha(query.stageId))return null;
 return query;
}
function failure(e){
 const message=String(e?.message??'');
 if(/stale|mismatch|conflict|existing|Repeated/i.test(message))return error(409,'candidate-conflict');
 if(/budget|capacity/i.test(message))return error(413,'candidate-capacity');
 return error(422,'candidate-evidence-unverified');
}
export function createShadowObjectEditor({store,authorize,readCurrentCandidateBase,maxBodyBytes=2*1024*1024}={}){
 if(typeof authorize!=='function'||typeof readCurrentCandidateBase!=='function'||
   !store||['planObjectDelta','validateObjectDelta','stageObjectDelta','readObject','readDistrict','rollbackReference','archive','readStageReceipt'].some(k=>typeof store[k]!=='function')||
   !Number.isSafeInteger(maxBodyBytes)||maxBodyBytes<1)throw Error('Explicit owner store and candidate editor authorization required');
 const permitted=async(request,scope)=>{try{return await authorize(request,{scope:'candidate-object-overlay-only',...scope})===true;}catch{return false}};
 // Identity/scope callback must return the current *candidate* base
 // synchronously. Final pin check and store stage run without any await:
 // no other request can interleave a local pointer update during commit.
 const currentMatches=digest=>{try{return readCurrentCandidateBase()===digest}catch{return false}};
 return async request=>{
   if(!(request instanceof Request))return error(400,'invalid-request');
   const url=new URL(request.url),action=phaseByPath.get(url.pathname);
   if(!action)return error(404,'not-found');
   const writing=['plan','validate','stage'].includes(action);
   if(request.method!==(writing?'POST':'GET'))return error(405,'method-not-allowed',{allow:writing?'POST':'GET'});
   if(writing){
     // Initial editor permission before parsing or looking up any candidate
     // object. Scope authorization is repeated after the bounded request parse.
     if(!await permitted(request,{action,phase:'before-read'}))return error(403,'forbidden');
     if(url.search)return error(400,'invalid-query');
     const parsed=await readBoundedJson(request,maxBodyBytes);
     if(parsed.error)return error(parsed.error,parsed.error===413?'candidate-body-too-large':'invalid-candidate-body');
     const q=writeQuery(action,parsed.value);
     if(!q)return error(400,'invalid-candidate-body');
     const scope={action,requestId:q.requestId,baseDigest:q.expectedBaseDigest,declaredDistricts:[...q.declaredDistricts]};
     if(!await permitted(request,{...scope,phase:'candidate-scope'}))return error(403,'forbidden');
     if(!currentMatches(q.expectedBaseDigest))return error(409,'stale-candidate-base');
     try{
       if(action==='plan')return json(200,store.planObjectDelta(q));
       if(action==='validate')return json(200,store.validateObjectDelta(q));
       const validation=store.validateObjectDelta(q);
       if(validation.validationDigest!==q.expectedValidationDigest)return error(409,'candidate-validation-conflict');
       if(!await permitted(request,{...scope,phase:'before-stage',planId:validation.planId}))return error(403,'forbidden');
       if(!currentMatches(q.expectedBaseDigest))return error(409,'stale-candidate-base');
       return json(200,store.stageObjectDelta(q));
     }catch(e){return failure(e);}
   }
   const query=readQuery(action,url);
   // Old candidate snapshots may still be read with their exact digest after
   // the observed candidate head changes. Every read repeats authority.
   if(!await permitted(request,{action,phase:'before-read',...query}))return error(403,'forbidden');
   if(!query)return error(400,'invalid-query');
   try{
     let value;
     if(action==='read-object')value=store.readObject(query);
     if(action==='read-district')value=store.readDistrict(query);
     if(action==='rollback-reference')value=store.rollbackReference(query.stageId);
     if(action==='archive')value=store.archive(query.stageId);
     if(value===null||value===undefined)return error(404,'candidate-not-found');
     // For archive/rollback the authorized caller must allow the stage scope;
     // no archive bytes/digest are disclosed in the case of denial.
     const districts=action==='read-object'?value.dependencies?.map(d=>d.districtId):action==='read-district'?[query.districtId]:store.readStageReceipt(query.stageId)?.changes.map(c=>c.districtId);
     if(!Array.isArray(districts)||!districts.length)return error(422,'candidate-evidence-unverified');
     if(!await permitted(request,{action,phase:'after-read',...query,declaredDistricts:districts}))return error(403,'forbidden');
     if(action==='archive')return new Response(value,{status:200,headers:{'content-type':'application/json; charset=utf-8',
       'cache-control':'private, no-store','vary':'Authorization','x-content-type-options':'nosniff'}});
     if(action==='rollback-reference')return json(200,{rollbackSnapshotDigest:value,activationEligible:false});
     return json(200,{scope:'candidate-object-overlay-only',activationEligible:false,value});
   }catch{return error(422,'candidate-evidence-unverified')}
 };
}
