import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const schema=JSON.parse(await readFile(new URL('./world63-swim-predeploy.schema.json',import.meta.url),'utf8'));
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
 [null,Object.prototype].includes(Object.getPrototypeOf(v));
const fixture=id=>typeof id==='string'&&(/(?:^|[._:-])(?:isolated|sandbox|fixture|qa|demo|test)(?:[._:-]|$)/i.test(id)||
 id==='lake-practice-switches'||id.startsWith('practice-account-')||id.startsWith('practice-CID-'));
const safeTime=v=>Number.isSafeInteger(v)&&v>=0;
function checkShape(rule,value,p='$'){
 if(Object.hasOwn(rule,'const'))return value===rule.const?[]:[p+': pinned value mismatch'];
 if(rule.enum)return rule.enum.includes(value)?[]:[p+': unsupported value'];
 if(rule.anyOf)return rule.anyOf.some(next=>checkShape(next,value,p).length===0)?[]:[p+': does not match either allowed shape'];
 if(rule.type==='null')return value===null?[]:[p+': null required'];
 if(rule.type==='object'){
  if(!plain(value))return [p+': plain object required'];
  const known=new Set(Object.keys(rule.properties)),errors=[];
  if(Object.keys(value).some(k=>!known.has(k)))errors.push(p+': undeclared field');
  for(const k of rule.required){
   if(!Object.hasOwn(value,k))errors.push(p+'.'+k+': required');
   else errors.push(...checkShape(rule.properties[k],value[k],p+'.'+k));
  }
  return errors;
 }
 if(rule.type==='string')return typeof value==='string'&&new RegExp(rule.pattern).test(value)?[]:[p+': invalid identifier form'];
 if(rule.type==='integer')return Number.isSafeInteger(value)&&value>=rule.minimum&&value<=rule.maximum?[]:[p+': outside integer range'];
 return [p+': unsupported validator schema rule'];
}
function independentlyBound(manifest){
 const c=manifest.gameCourse,g=manifest.issuerGrant,s=manifest.privateSourceProofs;
 return [c?.courseId,c?.stageId,c?.venueId,c?.lakeId,c?.courseRegistryRef,c?.approvalRef,
  g?.issuerId,g?.authorityRecordRef,...Object.values(s??{})].some(fixture)?false:
  !c||!g||c.approvalRef===g.approvalRef&&g.notBeforeWorldMs<g.expiresAtWorldMs;
}
export function validatePredeployShape(manifest){
 const errors=checkShape(schema,manifest);
 if(!errors.length&&!independentlyBound(manifest))errors.push('$: fixture or conflicting issuer approval/validity');
 return Object.freeze({valid:errors.length===0,errors:Object.freeze(errors)});
}
const result=(valid,disposition,reasons)=>Object.freeze({valid,disposition,activationAuthorized:false,
 websiteChanged:false,mayIssue:false,reasons:Object.freeze(reasons)});

export async function reviewSwimPredeployManifest(manifest,{reviewWorldMs,verifyReviewedEvidence}={}){
 const schemaResult=validatePredeployShape(manifest);
 if(!schemaResult.valid)return result(false,'HOLD',schemaResult.errors);
 const {gameCourse,issuerGrant,privateSourceProofs,reviewIntent}=manifest,reasons=[];
 if(reviewIntent==='HOLD')reasons.push('review-intent-hold');
 if(!gameCourse)reasons.push('no-registered-course');
 if(!issuerGrant)reasons.push('no-approved-receipt-issuer');
 if(!privateSourceProofs)reasons.push('no-reviewed-private-runtime-sources');
 if(reasons.length)return result(true,'HOLD',reasons);
 if(!safeTime(reviewWorldMs)||reviewWorldMs<issuerGrant.notBeforeWorldMs||reviewWorldMs>=issuerGrant.expiresAtWorldMs)
  return result(true,'HOLD',['trusted-approval-time-unavailable-or-outside-validity']);
 // The CLI has NO external verifier or approval route. An independent
 // developer workflow can later supply a private verifier; typed IDs do not
 // serve as verification. Even a reviewed plan never authorizes activation.
 if(typeof verifyReviewedEvidence!=='function')return result(true,'HOLD',['independent-approval-review-missing']);
 try{
  const audit=await verifyReviewedEvidence(structuredClone(manifest),reviewWorldMs);
  if(audit?.courseVerified===true&&audit?.sameOwnerApprovalVerified===true&&audit?.issuerGrantVerified===true&&
     audit?.currentShoreSourceVerified===true&&audit?.roleSessionScopeVerified===true&&
     audit?.atomicReceiptRevisionVerified===true&&audit?.rollbackVerified===true&&audit?.privateQualificationReadVerified===true)
   return result(true,'REVIEW_READY',['candidate-evidence-confirmed-for-developer-review']);
  return result(true,'HOLD',['independent-approval-review-incomplete']);
 }catch{return result(true,'HOLD',['independent-approval-review-unavailable'])}
}
function requireValid(manifest){
 const shape=validatePredeployShape(manifest);
 if(!shape.valid)throw Error('invalid predeploy manifest');
}
export function closeSwimPredeployDraft(manifest){
 requireValid(manifest);
 const draft=structuredClone(manifest);
 draft.reviewIntent='HOLD';
 draft.issuerGrant=null;draft.privateSourceProofs=null;
 return draft;
}
export function rollbackSwimPredeployDraft(manifest){
 requireValid(manifest);
 return Object.freeze({action:'restore-artifact-only-plan',willExecute:false,websiteChanged:false,
  first:'withdraw-private-course-registration',requiresAuthorizedReleaseOwner:true,
  recheckLiveVersionAndQueue:true,preservePlayerRecords:true,restore:structuredClone(manifest.rollbackTarget)});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,file,...extra]=process.argv.slice(2);
 try{
  if(extra.length||!file||!['--check','--close','--rollback-plan'].includes(command))
   throw Error('usage: <validator> --check|--close|--rollback-plan <predeploy.json>');
  const raw=await readFile(file,'utf8');
  if(raw.length>32768)throw Error('manifest too large');
  const cfg=JSON.parse(raw);
  const out=command==='--close'?closeSwimPredeployDraft(cfg):command==='--rollback-plan'?rollbackSwimPredeployDraft(cfg):
   await reviewSwimPredeployManifest(cfg);
  console.log(JSON.stringify(out,null,2));if(out.valid===false)process.exitCode=1;
 }catch(error){console.error(error instanceof SyntaxError?'invalid manifest JSON':error.message);process.exitCode=1}
}
