// Independent QA-domain formal encounter write gate. The ordinary production
// gateway and all other QA mutation gates remain unchanged. Existing formal
// encounter owner repeats its auth, scope, clock, map and receipt checks.
const ORIGIN='https://qa2.xn--fjqs1p.shop',PATH='/api/world/world63/society/formal-encounter';
const FLAG='owner-approved-formal-encounter-v1',STATIC='owner-approved-static-motion-v2';
const U=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(q,fields)=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k));
const deny=(status=403)=>({handled:true,allowed:false,response:Response.json({error:'not-authorized',code:'qa-formal-encounter-scope-required'},{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}})});
const neutral=()=>({handled:false,allowed:false});
function scope(env){if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE!==FLAG||env.WORLD63_STATIC_MOTION_ACTIVE!==STATIC||env.WORLD63_REALTIME_ORIGIN!==ORIGIN||!S(env.XILE_OWNER_UID))return null;
 try{const a=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);return exact(a,['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'])&&S(a.approvalId)&&S(a.uid)&&a.uid!==env.XILE_OWNER_UID&&S(a.cid)&&N(a.generation)&&a.generation>0&&S(a.epochId)&&N(a.epochAt)&&a.epochAt>0&&Array.isArray(a.anchorPosition)&&a.anchorPosition.length===2&&a.anchorPosition.every(Number.isSafeInteger)&&H(a.topologyHash)&&N(a.targetOrdinal)&&a.targetOrdinal>=1&&a.targetOrdinal<=25000000?a:null}catch{return null}}
async function body(req){const length=req.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>2048))return null;let reader;try{reader=req.clone().body?.getReader();if(!reader)return null;const chunks=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){void reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength}return JSON.parse(new TextDecoder().decode(bytes))}catch{return null}}
function validAction(q,a){
 if(!U(q?.requestId))return false;
 if(q.op==='start')return exact(q,['op','requestId']);
 if(q.op==='step')return exact(q,['op','requestId','expectedSeq','direction'])&&N(q.expectedSeq)&&['north','south','east','west','hold'].includes(q.direction);
 return ['place-npc','greet'].includes(q.op)&&exact(q,['op','requestId','ordinal'])&&q.ordinal===a.targetOrdinal;
}
const roleSQL=`SELECT u.id uid,u.username,
 CASE WHEN EXISTS(SELECT 1 FROM shop_admins d WHERE d.uid=u.id) THEN 1 ELSE 0 END admin,
 json_extract(e.body,'$.cid') cid,json_type(e.body,'$.cid') cidType,json_extract(e.body,'$.generation') generation,json_type(e.body,'$.generation') generationType,
 json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.suspended') suspended,
 json_extract(e.body,'$.incident.stage') incident,json_extract(e.body,'$.armory.case.stage') legal,json_extract(e.body,'$.tram') tram,json_extract(e.body,'$.railJourney') rail,
 epoch.request_id epochId,epoch.world_ms epochAt,a.topology_hash topologyHash
 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 CROSS JOIN society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) epoch
 JOIN world63_formal_motion_static_revision_v1 a ON a.epoch_id=epoch.request_id AND a.epoch_at=epoch.world_ms AND a.revision=(SELECT MAX(z.revision) FROM world63_formal_motion_static_revision_v1 z WHERE z.epoch_id=a.epoch_id AND z.epoch_at=a.epoch_at)
 WHERE u.id=? AND w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2`;
export async function gateQAFormalEncounterWrite(req,env,authorize){
 const url=new URL(req.url);
 if(url.hostname!=='qa2.xn--fjqs1p.shop'||url.pathname!==PATH||req.method!=='POST')return neutral();
 if(url.origin!==ORIGIN||url.search||url.hash||req.headers.get('origin')!==ORIGIN||['cross-site','same-site'].includes(req.headers.get('sec-fetch-site'))||req.headers.get('content-type')!=='application/json'||req.headers.get('X-Xile-Map-Mode')!=='national-63')return deny();
 const a=scope(env);if(!a||typeof authorize!=='function'||!env.XILE_DB?.prepare)return deny();
 try{
  const uid=await authorize(req,env);if(uid instanceof Response)return {handled:true,allowed:false,response:uid};
  if(uid!==a.uid||uid===env.XILE_OWNER_UID)return deny();
  const p=await env.XILE_DB.prepare(roleSQL).bind(uid).first();
  if(p?.uid!==uid||p.username!=='xile_qa_02'||p.admin!==0||p.cid!==a.cid||p.cidType!=='text'||p.generation!==a.generation||p.generationType!=='integer'||p.epochId!==a.epochId||p.epochAt!==a.epochAt||p.topologyHash!==a.topologyHash||p.deceased===1||p.lifeStatus==='deceased'||p.suspended||['dead','driving','intercept'].includes(p.incident)||['custody','criminalHold','sentence'].includes(p.legal)||p.tram||p.rail)return deny();
  if(!validAction(await body(req),a))return deny();
  // Only this existing route is granted access to its original owner. No
  // operation occurs here and no caller-provided coordinates enter any owner.
  return {handled:true,allowed:true}
 }catch{return deny(503)}
}
export const qaFormalEncounterGateOrigin=ORIGIN;
