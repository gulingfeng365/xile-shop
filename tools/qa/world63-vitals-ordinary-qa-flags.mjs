// Local evidence projection for an already observed, authorized normal GET.
// Do not add network/DevTools/session/storage access. Pass the response in
// memory, never on the shell command line. Save only JSON.stringify(result).
// It reports booleans only. For the optional browser sample, capture the two
// loaded pathname+query strings and visible meter readings from the same tab
// and same observed response, not a DOM script href or a previous snapshot.
export function vitalsQaFlags(status,packet){
 const me=packet?.me,actorPresent=me!==null&&typeof me==='object'&&!Array.isArray(me);
 const cid=actorPresent?me.cid:null;
 const nativeCid=actorPresent&&typeof cid==='string'&&cid.length>0&&cid.length<=128&&cid.trim()===cid;
 const legacyCid=actorPresent&&(!Object.hasOwn(me,'cid')||cid===null);
 const generation=actorPresent?(me.generation===undefined?1:me.generation):null;
 const readable=(row,limit)=>Number.isSafeInteger(row?.max)&&row.max>0&&row.max<=limit&&
  Number.isSafeInteger(row?.value)&&row.value>=0&&row.value<=row.max;
 return {
  http200:status===200,accessRejected:status===401||status===403,actorPresent,
  readOnly:packet?.readOnly===true,
  scope64:typeof packet?.visualReturnScope==='string'&&/^[a-f0-9]{64}$/.test(packet.visualReturnScope),
  nativeCid,legacyCid,validGeneration:Number.isSafeInteger(generation)&&generation>=1,
  validWorldVersion:Number.isSafeInteger(packet?.worldVersion)&&packet.worldVersion>=0,
  healthPresent:readable(me?.sceneCondition?.health,100),shieldPresent:readable(me?.sceneCondition?.shield,140)
 }
}

const EXPECTED_ROOT='/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98-swim-evidence-a5a4920-vitals-read-gate-r139';
const EXPECTED_SOCIETY='/world63-assets/city2d-society.js?v=w63owner2-bridge-walk-1b54df3-federal-market-card-db0e20e-vitals-read-gate-r139';

export function vitalsReadCandidateFlags(status,packet,browser){
 const base=vitalsQaFlags(status,packet);
 const responseEligible=base.http200&&base.actorPresent&&base.readOnly&&base.scope64&&
  (base.nativeCid||base.legacyCid)&&base.validGeneration&&base.validWorldVersion;
 const renderableVitals=base.healthPresent&&base.shieldPresent;
 const candidateRootLoaded=browser?.rootResource===EXPECTED_ROOT;
 const candidateSocietyLoaded=browser?.societyResource===EXPECTED_SOCIETY;
 const mirrors=(projected,visible)=>visible?.visible===true&&projected.value===visible.value&&projected.max===visible.max;
 const sameResponseVitalsMatch=Boolean(responseEligible&&renderableVitals&&candidateRootLoaded&&candidateSocietyLoaded&&
  mirrors(packet.me.sceneCondition.health,browser?.health)&&mirrors(packet.me.sceneCondition.shield,browser?.shield));
 return {...base,responseEligible,renderableVitals,candidateRootLoaded,candidateSocietyLoaded,sameResponseVitalsMatch};
}
