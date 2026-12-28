// Isolated workload: all rows in Miniflare D1 and only test origin.
const national=true,sessionCookie='__Host-xile_session=',reply=(error,status)=>Response.json({error},{status}),unavailable=()=>reply('unavailable',503),authorityError=()=>reply('clock',503);
export async function hash(token){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}

export async function authorizeWorld63(request,env){
 if(!national||env?.SOCIETY!=='enabled'||!env.XILE_DB?.prepare)
  return unavailable();
 if(!env.WORLD_CLOCK?.fetch)return authorityError('clock-unavailable');
 const token=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(sessionCookie))?.slice(sessionCookie.length);
 if(!token)return reply('请先登录官网账号。',401);
 const row=await env.XILE_DB.prepare(`SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>?`).bind(await hash(token),new Date().toISOString()).first();
 return row?.user_id??reply('请先登录官网账号。',401)
}

const checkStaticMotionFence=async()=>true,blocker=()=>false,pedestrianRoadPlace=()=>null;
const originalMotion=(()=>{const formalMotionEncounterAuthority=Symbol('verified formal server motion and encounter owner');
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s,H=s=>/^[0-9a-f]{64}$/.test(s),xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger),no=code=>({ok:false,code});
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),run=(db,s,...a)=>db.prepare(s).bind(...a).run();
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1";
const headSql="SELECT h.* FROM world63_formal_motion_heads h WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=?";
const receiptSql="SELECT * FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? AND request_id=?";
const encSql="SELECT * FROM world63_formal_encounter_receipts WHERE epoch_id=? AND epoch_at=? AND request_id=?";
const insertMotion="INSERT INTO world63_formal_motion_receipts(epoch_id,epoch_at,subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,topology_hash,x0,y0,x,y,source_receipt,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
const getHead=(db,q,kind,id)=>get(db,headSql,q.epochId,q.epochAt,kind,id);
const exactRequest=(q,allowed)=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).every(k=>allowed.includes(k));
function scopeOk(q){return q&&S(q.epochId)&&N(q.epochAt)&&q.epochAt>0&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&q.worldMs>=q.epochAt&&N(q.processedMs)&&q.processedMs>=q.epochAt&&q.processedMs<=q.worldMs&&N(q.nowMs)&&H(q.topologyHash)&&q.map?.at&&q.clockRunning===true}
function sameScope(q,h){return h?.epoch_id===q.epochId&&h.epoch_at===q.epochAt&&h.topology_hash===q.topologyHash}
function legalPoint(map,p){if(!xy(p))return false;const t=map.at(...p);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)!=='road'}
function legalSegment(map,a,b){if(!legalPoint(map,a)||!legalPoint(map,b))return false;const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let i=1;i<n;i++){const p=[Math.round(a[0]+(b[0]-a[0])*i/n),Math.round(a[1]+(b[1]-a[1])*i/n)];if(!legalPoint(map,p))return false}return true}
async function livePlayer(db,uid,q,monotonicWorld=false){if(!S(uid)||!scopeOk(q)||!await checkStaticMotionFence(db,q))return null;const p=await get(db,`SELECT u.id uid,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation,json_extract(e.body,'$.armory.case.stage') legal,json_extract(e.body,'$.incident.stage') incident,json_extract(e.body,'$.tram') tram,json_extract(e.body,'$.railJourney') rail,json_extract(e.body,'$.suspended') suspended,json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.lifeStatus') life,w.version,json_extract(w.body,'$.now') processedMs,ep.request_id epochId,ep.world_ms epochAt FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id CROSS JOIN society_world w CROSS JOIN (${epochSQL}) ep WHERE u.id=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2`,uid);return p&&S(p.cid)&&N(p.generation)&&p.generation>0&&(monotonicWorld?p.version>=q.worldVersion&&p.processedMs>=q.processedMs:p.version===q.worldVersion&&p.processedMs===q.processedMs)&&p.epochId===q.epochId&&p.epochAt===q.epochAt&&!p.suspended&&!p.deceased&&p.life!=='deceased'&&!['dead','driving','intercept'].includes(p.incident)&&!['custody','criminalHold','sentence'].includes(p.legal)&&!p.tram&&!p.rail?p:null}

async function readNearbyFormalNpcPositions(db,uid,q,authority){
 if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||!await livePlayer(db,uid,q))return [];
 const h=await getHead(db,q,'player',uid);if(!sameScope(q,h))return [];
 const {results}=await db.prepare("SELECT subject_key,cid,generation,x,y,last_request FROM world63_formal_motion_heads INDEXED BY world63_formal_motion_scene_index WHERE epoch_id=? AND epoch_at=? AND subject_kind='generated-npc' AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND topology_hash=? ORDER BY subject_key LIMIT 12").bind(q.epochId,q.epochAt,h.x-1500,h.x+1500,h.y-1500,h.y+1500,q.topologyHash).all();
 return results.filter(x=>Math.hypot(x.x-h.x,x.y-h.y)<=1500&&legalPoint(q.map,[x.x,x.y])).map(x=>({ordinal:Number(x.subject_key),cid:x.cid,generation:x.generation,position:[x.x,x.y],source:'formal-motion-owner',formalPresence:true}));
}

async function readVerifiedFormalObserver(db,uid,q,authority,previewOnly=false){
 if(authority!==formalMotionEncounterAuthority||!scopeOk(q)||typeof q.resolveCity!=='function')return null;
 const p=await livePlayer(db,uid,q),h=await getHead(db,q,'player',uid);if(!p||!sameScope(q,h)||h.cid!==p.cid||h.generation!==p.generation||q.nowMs<h.real_ms||(!previewOnly&&q.nowMs-h.real_ms>2000)||!legalPoint(q.map,[h.x,h.y]))return null;
 const position=[h.x,h.y],city=q.resolveCity(position);if(!N(city)||city>=63)return null;
 const receipt=await get(db,receiptSql,q.epochId,q.epochAt,'player',uid,h.last_request);if(!receipt||receipt.cid!==p.cid||receipt.generation!==p.generation||receipt.expected_seq+1!==h.seq||receipt.x!==h.x||receipt.y!==h.y||receipt.topology_hash!==q.topologyHash)return null;
 return {source:previewOnly?'server-owned-motion-preview':'server-owned-motion-receipt',uid,actorCid:p.cid,actorGeneration:p.generation,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,topologyHash:q.topologyHash,room:'street',position,city,receiptRevision:h.seq,receiptId:h.last_request,...(q.staticMotionFence?{staticMotionFence:q.staticMotionFence}:{})};
}



return {formalMotionEncounterAuthority,readNearbyFormalNpcPositions,readVerifiedFormalObserver};})();
export const {formalMotionEncounterAuthority,readNearbyFormalNpcPositions,readVerifiedFormalObserver}=originalMotion;
export async function readContext(env,uid){const db=env.XILE_DB,r=await db.prepare("SELECT json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') gen,w.version,json_extract(w.body,'$.now') processed FROM society_entities e CROSS JOIN society_world w WHERE e.kind='people' AND e.entity_id=? AND w.singleton=1").bind(uid).first();if(!r)return null;return {source:'formal-motion-context-v1',uid,actorCid:r.cid,actorGeneration:r.gen,epochId:'national-initial-world.formal.v1',epochAt:1000,worldVersion:r.version,processedMs:r.processed,worldMs:r.processed,nowMs:Date.now(),clockRunning:true,topologyHash:'a'.repeat(64),topologyRevision:1,map:{at:()=>({})},resolveCity:()=>0};}

export function legalObserverPoint(q,p){const t=q.map.at(...p),city=q.resolveCity(p);return Number.isSafeInteger(city)&&city>=0&&city<63&&!!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...p,q.map,true)&&pedestrianRoadPlace(t,...p)!=='road'}