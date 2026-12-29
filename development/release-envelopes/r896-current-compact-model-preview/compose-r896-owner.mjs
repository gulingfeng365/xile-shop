// Offline exact-version composer. No network, no deployment, no bindings or
// scope creation. A new explicitly scoped owner read mode remains OFF until
// a separate authorized activation in the existing inspection binding.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const SHA=x=>createHash('sha256').update(x).digest('hex');
export const R896=Object.freeze({
 main:'3544d0f03cf2b0ac4893cd3374ddc04e44084584cced3dcd25bb2fac9155a4db',
 review:'2762b0daa21857ddf988cb50697d4b63ffc04cf110886ec22bb8f926d83fb3ad',
 activity:'5e68ea8e48e57e2651d411a2dfcb413a1dfaafb5fb1bf822d80ff7ddc96e2c6e',
 projection:'c13bbe6ad56d518835d96c4d5eb1026e3c5d255c68ddfc0dbb635602ac1d1c3c'
});
export const originalFactory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
export const amendedFactory=originalFactory.replace('populationIndexInfo:XileFormalPop657.populationIndexInfo','populationIndexInfo:XileFormalPop657.populationIndexInfo,readCurrentIntentProjection:async(e,refs)=>(await import("./pop-formal-national-activity-owner-runtime.mjs")).createR896CurrentCompactIntentProjection({c38:C,readProcessedClock:async x=>(await XileFormalWorldCatchup()).inspect(x)})(e,refs)');
const replaceOnce=(s,a,b)=>{if(s.split(a).length!==2)throw Error('exact anchor mismatch');return s.replace(a,b)};
const mode='owner-inspection-pop-current-intent-v1';
const receiptLookup=`SELECT r.receipt_id receiptId FROM world63_pop_compact_identity_review_v1 r
 JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.source_identity_root=? AND r.allocation_hash=? AND r.base_range_plan_hash=? AND r.append_tranche_id=?
 AND r.origin_district=? AND r.first_ordinal=? AND r.last_ordinal=? AND r.reviewed_count=? LIMIT 2`;
const proofFields=['scopePartitions','asOfWorldMs','clockLagMs','currentToAuthorityClock','initializedPeopleInScope','eligibleModelPeople','excludedModelPeople','excludedUnresolvedPartitions','excludedActiveOwnerPartitions','canonicalOverlayExcluded','cohortCount'];
const countFields=['rest','self_care','learning','livelihood_planning','provisioning_planning','social','leisure'];
// Runs only after original authenticated handler's exact host/path/Origin,
// national-63 mode, JSON length and owner UID checks. No user-provided receipt
// or ordinal; resolve the preapproved DB-backed exact samples only.
const helper=`
const __r896CurrentIntentSQL=${JSON.stringify(receiptLookup)};
async function __r896CurrentIntentQuery(env,cfg,populationIndexInfo,readCurrentIntentProjection){
 try{
  if(typeof readCurrentIntentProjection!=='function'||!env?.XILE_DB?.batch)return null;
  const info=populationIndexInfo(),ds=new Map(info.districts.map(d=>[d.district,d]));
  if(cfg.samples.some(s=>{const d=ds.get(s.originDistrict);return !d||d.city!==s.city||s.firstOrdinal<d.ordinalFirst||s.firstOrdinal+s.count-1>d.ordinalLast}))return null;
  const scope=Object.fromEntries(immutable.map(k=>[k,cfg[k]]));
  const rs=await env.XILE_DB.batch(cfg.samples.map(s=>env.XILE_DB.prepare(__r896CurrentIntentSQL).bind(...immutable.map(k=>cfg[k]),s.originDistrict,s.firstOrdinal,s.firstOrdinal+s.count-1,s.count)));
  if(!Array.isArray(rs)||rs.length!==cfg.samples.length||rs.some(x=>x?.results?.length!==1||!H(x.results[0].receiptId)))return null;
  const refs=rs.map(x=>({...scope,receiptId:x.results[0].receiptId}));
  if(new Set(refs.map(r=>r.receiptId)).size!==refs.length)return null;
  const v=await readCurrentIntentProjection(env,refs),fields=${JSON.stringify(proofFields)},names=${JSON.stringify(countFields)};
  if(v?.ok!==true||v.source!=='current-compact-model-intent-preview-v1'||v.scopePartitions!==refs.length||v.simulationOnly!==true||v.projectionOnly!==true||v.formalPresence!==false||v.rightsAuthority!==false||v.currentContinuousSimulationProven!==false||v.currentActivityPersisted!==false||v.historicalWindowComputed!==false||v.writes!==0||typeof v.currentToAuthorityClock!=='boolean'||!fields.filter(k=>k!=='currentToAuthorityClock').every(k=>N(v[k]))||!v.modelIntentCounts||!keys(v.modelIntentCounts,names)||!names.every(k=>N(v.modelIntentCounts[k])))return null;
  if(v.eligibleModelPeople+v.excludedModelPeople+v.canonicalOverlayExcluded!==v.initializedPeopleInScope||v.initializedPeopleInScope>cfg.samples.reduce((a,s)=>a+s.count,0)||names.reduce((a,k)=>a+v.modelIntentCounts[k],0)!==v.eligibleModelPeople||v.excludedActiveOwnerPartitions+v.excludedUnresolvedPartitions>refs.length)return null;
  return {ok:true,contract:'formal-population-current-intent-inspection-v1',source:v.source,...Object.fromEntries(fields.map(k=>[k,v[k]])),modelIntentCounts:Object.fromEntries(names.map(k=>[k,v.modelIntentCounts[k]])),simulationOnly:true,projectionOnly:true,formalPresence:false,rightsAuthority:false,currentContinuousSimulationProven:false,currentActivityPersisted:false,historicalWindowComputed:false,writes:0,actualAttendanceAdded:0,actualEmploymentAdded:0,actualResidentsAdded:0,actualTravelAdded:0,actualPurchasesAdded:0,assetWrites:0,worldClockWrites:0};
 }catch{return null}
}
`;
const branch=`
  if(cfg.mode===${JSON.stringify(mode)}){
   if(!keys(body,['op'])||body.op!=='current-intent-preview'||!['same-origin','none',''].includes(request.headers.get('Sec-Fetch-Site')??''))return bad('invalid-current-intent-request',400);
   const raw=env.WORLD63_POP_REVIEW_INSPECTION,configKey=JSON.stringify(cfg);
   if(JSON.stringify(parsePopulationReviewInspection(raw,now()))!==configKey)return bad('not-open',404);
   if(activeConfig!==configKey){if(busy)return bad('review-busy',409);cache.clear();parallelAttempted=false;currentAttempted=false;activeConfig=configKey}
   if(busy)return bad('review-busy',409);
   if(currentAttempted)return bad('already-reviewed',409);
   if(typeof readCurrentIntentProjection!=='function')return bad('current-intent-unavailable',503);
   currentAttempted=true;busy=true;
   const job=(async()=>{
    const current=await __r896CurrentIntentQuery(env,cfg,populationIndexInfo,readCurrentIntentProjection);
    if(raw!==env.WORLD63_POP_REVIEW_INSPECTION||JSON.stringify(parsePopulationReviewInspection(raw,now()))!==configKey||activeConfig!==configKey)return bad('not-open',404);
    return current?Response.json({ok:true,currentModelIntentPreview:current},{headers}):bad('current-intent-unverified',409);
   })().catch(()=>bad('current-intent-unavailable',503)).finally(()=>{busy=false});
   let timer;try{return await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(bad('review-timeout',504)),timeoutMs)})])}finally{clearTimeout(timer)}
  }
`;
export function composeR896Review(original){
 if(SHA(original)!==R896.review)throw Error('R896 review SHA mismatch');
 let out=replaceOnce(original,"['owner-inspection-pop-batch-v1','owner-inspection-pop-batch-parallel-v2'].includes(x.mode)","['owner-inspection-pop-batch-v1','owner-inspection-pop-batch-parallel-v2',"+JSON.stringify(mode)+"].includes(x.mode)");
 const factory='export function createFormalPopulationReviewInspection({authorize,readClock,c38,populationIndexInfo,now=()=>Date.now(),timeoutMs=20000}={}){';
 out=replaceOnce(out,factory,helper+factory.replace('timeoutMs=20000','timeoutMs=20000,readCurrentIntentProjection=null'));
 out=replaceOnce(out,'let activeConfig=null,busy=false,parallelAttempted=false;const cache=new Set();','let activeConfig=null,busy=false,parallelAttempted=false,currentAttempted=false;const cache=new Set();');
 out=replaceOnce(out,'   return controlPage(cfg)','   if(cfg.mode==='+JSON.stringify(mode)+')return bad(\'not-open\',404);\n   return controlPage(cfg)');
 out=replaceOnce(out,"  const parallel=cfg.mode==='owner-inspection-pop-batch-parallel-v2';",branch+"  const parallel=cfg.mode==='owner-inspection-pop-batch-parallel-v2';");
 out=replaceOnce(out,'cache.clear();parallelAttempted=false;activeConfig=configKey}','cache.clear();parallelAttempted=false;currentAttempted=false;activeConfig=configKey}');
 return out;
}
export function composeR896Activity(original,projection=readFileSync(new URL('./current-model-projection.mjs',import.meta.url),'utf8')){
 if(SHA(original)!==R896.activity||SHA(projection)!==R896.projection)throw Error('R896 activity or #1625 projection SHA mismatch');
 const anchor='createSelectedCompactSceneActivityReader({loadC38,createState:b1,stateAuthority:a2,createScheduler:M3,activityAuthority:W2,modelDailyActivity:F1';
 if(original.split(anchor).length!==2||original.split('var a2=Symbol("independently approved synthetic population state owner")').length!==2||!original.includes('z2=["rest","self_care","learning","livelihood_planning","provisioning_planning","social","leisure"]'))throw Error('R896 exact original reader/strategy alias mismatch');
 const source=projection.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
 if(/^(?:import|export) /m.test(source))throw Error('unresolved standalone import/export');
 const add='\nconst __r896CurrentModelIntent=(()=>{const formalPopulationStateAuthority=a2,modelDailyActivity=F1,activityNames=Object.freeze(z2.slice());\n'+source+'\nreturn {createCurrentCompactModelProjection,currentProjectionAuthority};})();\nexport function createR896CurrentCompactIntentProjection({c38,readProcessedClock,now=Date.now}={}){const stateInitializer=b1({c38,readApprovedInitializationScope:async()=>null});const x=__r896CurrentModelIntent;const read=x.createCurrentCompactModelProjection({stateInitializer,readProcessedClock,now});return (env,refs)=>read(env,refs,x.currentProjectionAuthority)}\n';
 const out=original+add;if(out.slice(0,original.length)!==original)throw Error('unrelated activity mutation');
 return out;
}
export function composeR896Main(original){
 if(SHA(original)!==R896.main)throw Error('R896 main SHA mismatch');
 if(!original.includes('readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e)'))throw Error('no existing committed clock inspector');
 const out=replaceOnce(original,originalFactory,amendedFactory);
 if(replaceOnce(out,amendedFactory,originalFactory)!==original)throw Error('unrelated main mutation');
 return out;
}
