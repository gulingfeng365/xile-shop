import {createHash} from 'node:crypto';
// Source-only R1248 original motion singleton private advisory attachment.
// No worker/main binding, route change, independent runtime, or deployment.
// Require exact reviewed original module and private source files.
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const originalMotionSha='cc510c9380202d7c427d90457927dede2185c70f4dbc49d3180b508525c40c1b';
export const candidateMotionSha='10e5c043155c4f70a73f2f8196cf06ede26e23775fd705df704f84a7f2ec6296';
export const originalDependencyPins=Object.freeze({'worker.js':'d7afe5c0677eda26a712cf7f3291b23ea5321ecd8bff1a62af6b5ed5e598da85','pop-formal-generated-runtime.mjs':'9e3d465bee577c852747a48f0b8fa8444d8ed6d6c2d12ec8ddacf020a9ae7352','pop-c38-formal-runtime.mjs':'134c8f38baa05e1607362fcf28170a64f4c176e65a1c44e855e528c3971dd8d3','pop-formal-local-scene-runtime.mjs':'568f2bc297ed72c471f320a2c0914d1baf818746b04bda90efb41f13267e414a'});
export const advisorSourceSha='be3c70ab89aa68d089576dd4c0593f85f2d6129cb70d93aef724abda50949bbe';
export const anchorStatusSourceSha='ac0b3be38a5835b416029fa1c58c997d0d08703c620e1af2357fa24194e5fb3c';
const from='export function createFormalMotionEncounterRuntime(pop,c38,sceneModule,{authorize,readAuthority}){';
const to='export function createFormalMotionEncounterRuntime(pop,c38,sceneModule,{authorize,readAuthority,bindPrivateExistingMaterializedPositionReadiness=null}){';
const routeTail='return {formalEncounterPath,createFormalEncounterGateway};\n})();';
const one=(s,m)=>{const i=s.indexOf(m);if(i<0||i!==s.lastIndexOf(m))throw Error('exact original source marker missing or ambiguous');return i};
function segment(s,a,b){const i=one(s,a),j=one(s,b);if(j<=i)throw Error('invalid exact source interval');return s.slice(i,j)}
function attach(advisor,status){
 // Extract only the original #2342 exact validation helpers and exact SQL.
 // In production reuse actual lexical original approvedScope/sameReadFrame,
 // same pop/c38/scene/motion instance and original session authority.
 const scopeFields=segment(status,'const scopeFields=','const frameFields=');
 const scopeSame=segment(status,'const scopeSame=','const frameValid=');
 const frameValid=segment(status,'const frameValid=','const frameSame=');
 const goodObserver=segment(status,'const goodObserver=','const observerSame=');
 const observerSame=segment(status,'const observerSame=','const identityOK=');
 const headSQL=segment(status,'export const existingFormalTargetHeadSQL=','export const originalTargetPointOverlapSQL=').replace('export const','const');
 const imports=advisor.match(/^import .*;$/gm);if(imports?.length!==4)throw Error('exact private advisor imports unavailable');
 const source=advisor.replace(/^import .*;\r?\n/gm,'').replace(/^export (const|function) /gm,'$1 ');
 if(/^export |^import /m.test(source))throw Error('unexpected advisory export/import');
 return `
 // Optional private host seam; original gateway output is intentionally
 // unchanged. This block does not run when the sole existing worker
 // singleton uses the existing parameters (default null).
 if(bindPrivateExistingMaterializedPositionReadiness!==null){
  if(typeof bindPrivateExistingMaterializedPositionReadiness!=='function')throw Error('invalid private materialized position composition');
  const {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority}=pop;
  const {readFormalC38Bridge,identityBridgeAuthority}=c38;
  if(typeof readUnifiedGeneratedAdmission!=='function'||typeof unifiedGeneratedAdmissionAuthority!=='symbol'||typeof readFormalC38Bridge!=='function'||typeof identityBridgeAuthority!=='symbol')throw Error('original private identity owners unavailable');
  ${scopeFields}
  const sameXY=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
  ${scopeSame}
  ${frameValid}
  ${goodObserver}
  ${observerSame}
  ${headSQL}
  const readOriginalScope=env=>env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE==='owner-approved-formal-encounter-v1'?approvedScope(env):null;
  const C=Object.freeze({readOriginalScope,scopeSame,frameValid,frameSame:sameReadFrame,goodObserver,observerSame});
  ${source}
  const privateOwner=createExistingMaterializedPositionReadiness({loadOriginalScene:()=>scene,loadOriginalEncounter:()=>motion,readAuthority,authorize});
  const privateRead=(request,env)=>privateOwner.read(request,env,npcExistingMaterializedPositionReadAuthority);
  // The private consumer must bind once and return true. It receives only
  // coarse non-authoritative read results; raw symbols are not exported.
  if(bindPrivateExistingMaterializedPositionReadiness(privateRead)!==true)throw Error('private materialized position consumer unavailable');
 }
 `;
}
export function composeR1248ExistingMaterializedPositionPrivateHost(original,advisor,status,dependencySources){
 if(!dependencySources||Object.entries(originalDependencyPins).some(([name,h])=>typeof dependencySources[name]!=='string'||sha(dependencySources[name])!==h))throw Error('exact actual R1248 original singleton dependencies required');
 if(!dependencySources['worker.js'].includes('M.createFormalMotionEncounterRuntime(P,C,S,{authorize:A2,readAuthority:y1})'))throw Error('original default-unbound singleton missing');
 if(typeof original!=='string'||sha(original)!==originalMotionSha||typeof advisor!=='string'||sha(advisor)!==advisorSourceSha||typeof status!=='string'||sha(status)!==anchorStatusSourceSha)throw Error('exact reviewed motion and private source required');
 const i=one(original,from),j=one(original,routeTail);if(j<i+from.length)throw Error('unexpected source intervals');
 const replacement=attach(advisor,status);
 const edits=[{start:i,end:i+from.length,before:from,after:to},{start:j,end:j,before:'',after:replacement}];
 let candidate=original;for(const e of edits.slice().reverse())candidate=candidate.slice(0,e.start)+e.after+candidate.slice(e.end);
 // The original gateway factory and all existing HTTP routing bytes remain
 // intact; only private factory signature and optional closure block change.
 const gate=segment(original,'function createFormalEncounterGateway','return {formalEncounterPath,createFormalEncounterGateway};');
 if(!candidate.includes(gate)||!candidate.includes(routeTail))throw Error('original route changed');
 if(sha(candidate)!==candidateMotionSha)throw Error('exact candidate motion digest mismatch');
 const restore=s=>{if(s!==candidate)throw Error('exact candidate required');const offset=to.length-from.length;const k=j+offset;if(s.slice(k,k+replacement.length)!==replacement)throw Error('private closure inverse mismatch');s=s.slice(0,k)+s.slice(k+replacement.length);if(s.slice(i,i+to.length)!==to)throw Error('private signature inverse mismatch');s=s.slice(0,i)+from+s.slice(i+to.length);if(s!==original)throw Error('original motion restore mismatch');return s};
 if(restore(candidate)!==original)throw Error('exact inverse mismatch');
 return Object.freeze({candidate,restore,edits:Object.freeze(edits),proof:Object.freeze({base:sha(original),candidate:sha(candidate),advisor:sha(advisor),anchorStatus:sha(status),sourceOnly:true,privateDefaultNull:true,originalRoutePreserved:true,workerBinding:false,originalDependencyPins,exactInverse:true,officialQa:false})});
}
