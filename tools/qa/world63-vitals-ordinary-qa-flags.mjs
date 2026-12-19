// Local evidence projection for an already observed, authorized normal GET.
// Do not add network/DevTools/session/storage access. Pass the response in
// memory, never on the shell command line. Save only JSON.stringify(result).
// It reports field validity, not UI↔GET equality or a deployment verdict.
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
