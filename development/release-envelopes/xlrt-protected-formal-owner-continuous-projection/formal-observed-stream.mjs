// XL-RT-01, actual formal receipt-backed observation. This is a read-only
// supplement to the original channel, not authority to move, collide or buy.
// Never elevate its partial scope to complete crowd coverage.
import {VERSION,MAX_DOWN,label,positive,natural} from './protocol.mjs';
import {regionKey} from './access.mjs';
import {bounds} from './world63.mjs';
import {formalCurrentOrPriorVisualSQL} from './formal-prior-visual-pair.mjs';
import {readProtectedFormalOwnerScope,protectedFormalEpochInput,privateRosterJSON} from './protected-formal-owner-scope.mjs';
export const observedPath='/api/world/world63/realtime/observed';
const path=observedPath;
const rolling='owner-reviewed-observed-stream-v1';
const age=2000,ttl=500,maxPeers=24,maxSessions=128,maxRect=1500;
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]),hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const safe=n=>Number.isSafeInteger(n),nowms=Date.now;
const enc=new TextEncoder(), sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))).map(b=>b.toString(16).padStart(2,'0')).join('');
const C=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
const staticEqual=(a,b)=>JSON.stringify(a?.staticMotionFence??null)===JSON.stringify(b?.staticMotionFence??null);
const ctxSame=(a,b)=>same(a,b,C)&&staticEqual(a,b)&&a.clockRunning===true&&b.clockRunning===true&&safe(a.nowMs)&&safe(b.nowMs)&&a.nowMs<=b.nowMs;
const position=(x,y)=>safe(x)&&safe(y);
const near=(a,p)=>position(a.x,a.y)&&Math.hypot(a.x-p.x,a.y-p.y)<=maxRect;
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const viewSame=(a,b)=>a&&b&&a.alias===b.alias&&a.x===b.x&&a.y===b.y&&a.vehicle===b.vehicle&&a.kind===b.kind&&a.seq===b.seq;
const roleKeys=['actorKey','sessionKey','roleKey','epoch','life','alias','world','room'];
const proper=p=>p&&p.active===true&&p.allowed===true&&p.room==='street'&&p.vehicle===false&&hex(p.actorKey)&&hex(p.sessionKey)&&hex(p.roleKey)&&hex(p.epoch)&&label(p.alias)&&positive(p.life)&&positive(p.version)&&position(p.x,p.y)&&safe(p.expires);
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const common=`h.epoch_id=? AND h.epoch_at=? AND h.topology_hash=? AND h.world_version<=? AND h.x BETWEEN ? AND ? AND h.y BETWEEN ? AND ? AND h.real_ms BETWEEN ? AND ?`;
const index='world63_formal_motion_scene_index';
const joins=`JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key
 AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash`;
const rows=`h.subject_key,h.cid,h.generation,h.seq,h.x,h.y,h.last_request,h.real_ms,r.kind,r.payload_hash`;
export const observedPlayerSQL=`SELECT ${rows},p.alias,p.seen FROM world63_formal_motion_heads h INDEXED BY ${index} ${joins}
 JOIN society_entities e ON e.kind='people' AND e.entity_id=h.subject_key AND json_extract(e.body,'$.cid')=h.cid AND json_extract(e.body,'$.generation')=h.generation
 JOIN society_presence p ON p.actor=h.subject_key AND p.room='street' AND p.vehicle=0 AND ${formalCurrentOrPriorVisualSQL}
 WHERE h.subject_kind='player' AND ${common} AND p.seen BETWEEN ? AND ? AND EXISTS(SELECT 1 FROM sessions live WHERE live.user_id=h.subject_key AND live.expires_at>?)
 AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND json_extract(e.body,'$.armory.case') IS NULL AND json_extract(e.body,'$.tram') IS NULL AND json_extract(e.body,'$.railJourney') IS NULL
 ORDER BY h.subject_key LIMIT 25`;
const rosterMatch="EXISTS(SELECT 1 FROM json_each(?) z WHERE json_extract(z.value,'$[0]')=h.subject_key AND json_extract(z.value,'$[1]')=h.cid AND json_extract(z.value,'$[2]')=h.generation)";
const protectedPlayerSQL=observedPlayerSQL.replace(formalCurrentOrPriorVisualSQL,'('+formalCurrentOrPriorVisualSQL+' OR (h.subject_key=? AND h.cid=? AND h.generation=?))').replace('p.seen BETWEEN ? AND ?','(p.seen BETWEEN ? AND ? OR (h.subject_key=? AND h.cid=? AND h.generation=? AND p.seen>0 AND p.seen<=?))').replace(' ORDER BY h.subject_key LIMIT 25',' AND '+rosterMatch+' ORDER BY h.subject_key LIMIT 25');
const ordinaryExcludedPlayerSQL=observedPlayerSQL.replace(' ORDER BY h.subject_key LIMIT 25',' AND NOT '+rosterMatch+' ORDER BY h.subject_key LIMIT 25');
export const observedNpcSQL=`SELECT ${rows} FROM world63_formal_motion_heads h INDEXED BY ${index} ${joins}
 WHERE h.subject_kind='generated-npc' AND ${common} ORDER BY h.subject_key LIMIT 25`;
const observedQaNpcSQL=observedNpcSQL.replace(' ORDER BY h.subject_key LIMIT 25',' AND h.subject_key=? ORDER BY h.subject_key LIMIT 2');
const read=async(db,sql,...a)=>(await db.prepare(sql).bind(...a).all()).results;
const validReceipt=(r,p,at)=>r&&near(r,p)&&positive(r.generation)&&natural(r.seq)&&hex(r.payload_hash)&&safe(r.real_ms)&&r.real_ms<=at&&at-r.real_ms<age;
const view=(a,kind,alias)=>Object.freeze({alias,kind,x:a.x,y:a.y,vehicle:false,seq:a.seq});
function no(status){return new Response(null,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}
function response(value){const body=JSON.stringify(value);return enc.encode(body).length>MAX_DOWN?no(503):new Response(body,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}
export function createFormalObservedStream({ownerReader,readContext,readVerifiedObserver,readNearbyFormalNpcs,privateAlias,wall=nowms,makeGeneration=()=>crypto.randomUUID(),scopeMode=rolling,qaOrdinal=null}={}){
 if(typeof ownerReader?.read!=='function'||typeof ownerReader?.revokeProof!=='function'||[readContext,readVerifiedObserver,readNearbyFormalNpcs,privateAlias,wall,makeGeneration].some(f=>typeof f!=='function'))throw Error('original owner required');
 const qa=scopeMode==='owner-reviewed-observed-qa-v1';if(qa?!positive(qaOrdinal)||qaOrdinal>25000000:scopeMode!==rolling||qaOrdinal!==null)throw Error('invalid private QA scope');
 const sessions=new Map(),running=new Set(),stats={reads:0,full:0,delta:0,invalidate:0,overload:0,rows:0,bytes:0,worstReadMs:0};
 const clean=()=>{const at=wall();for(const [k,v] of sessions)if(v.until<=at)sessions.delete(k);while(sessions.size>maxSessions){sessions.delete(sessions.keys().next().value)}};
 const shape=q=>q&&typeof q==='object'&&Object.keys(q).length===3&&q.version===VERSION&&natural(q.last)&&((q.last===0&&q.generation===null)||(positive(q.last)&&label(q.generation)));
 async function source(env,p,q){
  const at=wall(),db=env.XILE_DB;
  if(!proper(p)||p.expires<=at||!ctxSame(q,q)||q.uid==null||q.actorGeneration!==p.life||await sha(JSON.stringify(['xlrt-owner-actor-v1',q.uid]))!==p.actorKey)return null;
  const scope=readProtectedFormalOwnerScope(env,q,wall);if(scope.kind==='denied'||await sha(JSON.stringify(protectedFormalEpochInput(q,scope)))!==p.epoch)return null;
  const [o,w]=await Promise.all([readVerifiedObserver(db,q.uid,q),db.prepare(worldSQL).first()]);
  if(!o||o.source!=='server-owned-motion-receipt'||o.uid!==q.uid||o.actorCid!==q.actorCid||o.actorGeneration!==q.actorGeneration||
    o.receiptRevision!==p.version||o.position?.[0]!==p.x||o.position?.[1]!==p.y||!same(o,q,['epochId','epochAt','worldVersion','topologyHash'])||
    !same(w,q,['epochId','epochAt','worldVersion','processedMs'])||q.resolveCity?.([p.x,p.y])==null)return null;
  const args=[q.epochId,q.epochAt,q.topologyHash,q.worldVersion,p.x-maxRect,p.x+maxRect,p.y-maxRect,p.y+maxRect,at-age+1,at];
  const readPlayers=()=>scope.kind==='protected'?read(db,protectedPlayerSQL,scope.owner.uid,scope.owner.cid,scope.owner.generation,...args,at-7000,at,scope.owner.uid,scope.owner.cid,scope.owner.generation,at,new Date(at).toISOString(),privateRosterJSON(scope)):qa?Promise.resolve([]):scope.excluded?read(db,ordinaryExcludedPlayerSQL,...args,at-7000,at,new Date(at).toISOString(),JSON.stringify(scope.excluded.map(r=>[r.uid,r.cid,r.generation,r.kind]))):read(db,observedPlayerSQL,...args,at-7000,at,new Date(at).toISOString());
  const readNpcs=()=>scope.kind==='protected'?Promise.resolve([]):qa?read(db,observedQaNpcSQL,...args,String(qaOrdinal)):read(db,observedNpcSQL,...args);
  const [players,npcs,allLegalNpcs]=await Promise.all([readPlayers(),readNpcs(),scope.kind==='protected'?Promise.resolve([]):readNearbyFormalNpcs(db,q.uid,q)]);
  const legalNpcs=qa&&Array.isArray(allLegalNpcs)?allLegalNpcs.filter(n=>n.ordinal===qaOrdinal):allLegalNpcs;
  if(!Array.isArray(players)||!Array.isArray(npcs)||!Array.isArray(legalNpcs))return null;
  stats.rows+=players.length+npcs.length;
  if(players.length>maxPeers||npcs.length>maxPeers||legalNpcs.length>12)return null; 
  const self=view({x:p.x,y:p.y,seq:p.version},'player',p.alias),out=new Map(),expire=[p.expires],identities=new Set();
  for(const r of players){
   if(r.subject_key===q.uid)continue;
   if(!validReceipt(r,p,at)||Math.abs(r.y-p.y)>1200||!label(r.alias)||r.alias===p.alias||q.resolveCity?.([r.x,r.y])!==q.resolveCity([p.x,p.y]))continue;
   if(out.has(r.alias))return null;
   out.set(r.alias,view(r,'player',r.alias));expire.push(r.real_ms+age);identities.add(r.cid+'|'+r.generation);
  }
  for(const n of legalNpcs){
   if(n?.source!=='formal-motion-owner'||n.formalPresence!==true||!positive(n.ordinal)||!positive(n.generation)||!position(n.position?.[0],n.position?.[1]))continue;
   const r=npcs.find(r=>r.subject_key===String(n.ordinal)&&r.cid===n.cid&&r.generation===n.generation&&r.x===n.position[0]&&r.y===n.position[1]);
   if(!validReceipt(r,p,at)||q.resolveCity?.([r.x,r.y])!==q.resolveCity([p.x,p.y]))continue;
   const alias=await privateAlias(q.epochId,q.epochAt,r.cid,r.generation);
   if(!label(alias)||alias===p.alias||out.has(alias)||identities.has(r.cid+'|'+r.generation))return null;
   out.set(alias,view(r,'npc',alias));expire.push(r.real_ms+age);identities.add(r.cid+'|'+r.generation)
  }
  if(out.size>maxPeers||wall()-at>ttl)return null;
  // Compare the entire bounded receipt join and real view after asynchronous
  // owner legal checks. A changed pose, identity, frame or clock is not cached.
  const [againP,againN,againW]=await Promise.all([readPlayers(),readNpcs(),db.prepare(worldSQL).first()]);
  if(!exact(players,againP)||!exact(npcs,againN)||!exact(w,againW))return null;
  const until=Math.min(at+ttl,...expire);
  if(until<=wall())return null;
  return {self,views:out,until,at,scopeDigest:await sha(JSON.stringify([q.epochId,q.epochAt,q.topologyHash,q.topologyRevision,q.staticMotionFence??null,q.resolveCity([p.x,p.y]),regionKey(p,bounds)]))}
 }
 async function handle(request,env){
  let sessionKey,ownsLock=false;
  try{
   const u=new URL(request.url),origin=env?.WORLD63_REALTIME_ORIGIN;
   if(env?.WORLD63_REALTIME_OBSERVED_READ!==scopeMode||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||u.pathname!==path||u.origin!==origin||u.protocol!=='https:'||u.search||request.method!=='POST'||request.headers.get('Origin')!==origin||['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site'))||request.headers.get('Content-Type')!=='application/json')return no(403);
   const r=request.body?.getReader();if(!r)return no(400);
   let bytes=0,text='',d=new TextDecoder();for(;;){const a=await r.read();if(a.done)break;bytes+=a.value.byteLength;if(bytes>256){void r.cancel();return no(413)}text+=d.decode(a.value,{stream:true})}text+=d.decode();
   const input=JSON.parse(text);if(!shape(input))return no(400);
   const session=await ownerReader.revokeProof(request,env);if(!hex(session?.actorKey)||!hex(session?.sessionKey))return no(403);
   clean();sessionKey=session.sessionKey;if(running.has(sessionKey)||running.size>=16){stats.overload++;return no(429)}running.add(sessionKey);ownsLock=true;
   const start=wall(),old=sessions.get(sessionKey);
   if(old&&old.nextRead>start)return no(429);
   const p=await ownerReader.read(request,env);if(!proper(p)||p.expires<=wall()||p.sessionKey!==sessionKey||p.actorKey!==session.actorKey){sessions.delete(sessionKey);return no(403)}
   const q=await readContext(env,request),f=q?await source(env,p,q):null;
   const p2=await ownerReader.read(request,env),q2=await readContext(env,request);
   stats.reads++;stats.worstReadMs=Math.max(stats.worstReadMs,wall()-start);
   if(!f||!proper(p2)||!same(p,p2,[...roleKeys,'version','x','y','expires'])||!ctxSame(q,q2)||f.until<=wall()){sessions.delete(sessionKey);stats.invalidate++;return no(409)}
   // The scope follows verified pose, not a caller viewport. Any changed
   // world/role/room/region or missing cursor state starts a full baseline.
   const previous=old&&same(old.proof,p,roleKeys)&&old.scopeDigest===f.scopeDigest&&old.generation===input.generation&&old.number===input.last&&old.until>start?old:null;
   const generation=previous?.generation??makeGeneration();if(!label(generation))return no(503);
   const up=[],remove=[];
   for(const [a,v] of f.views)if(!previous||!viewSame(previous.views.get(a),v))up.push(v);
   if(previous)for(const k of previous.views.keys())if(!f.views.has(k))remove.push(k);
   const number=(previous?.number??0)+1,frame={type:previous?'delta':'full',version:VERSION,generation,epoch:p.epoch,base:previous?.number??0,number,at:f.at,ack:0,self:f.self,up,remove,source:'formal-positive-only',complete:false,displayAuthority:false,until:f.until};
   const next=response(frame);if(next.status!==200)return next;
   sessions.delete(sessionKey);sessions.set(sessionKey,{proof:p,scopeDigest:f.scopeDigest,generation,number,views:f.views,until:f.until,nextRead:start+150});clean();
   stats[frame.type]++;stats.bytes+=enc.encode(JSON.stringify(frame)).length;return next
  }catch{if(sessionKey)sessions.delete(sessionKey);stats.invalidate++;return no(503)}
  finally{if(ownsLock)running.delete(sessionKey)}
 }
 async function prepareObservation(request,env,proof){
  try{
   if(!proper(proof)||proof.expires<=wall())return null;
   const q=await readContext(env,request),f=q?await source(env,proof,q):null;
   const after=await ownerReader.read(request,env),q2=await readContext(env,request);
   if(!f||!proper(after)||!same(proof,after,[...roleKeys,'version','x','y','expires'])||!ctxSame(q,q2)||f.until<=wall())return null;
   return {source:'formal-positive-only',complete:false,displayAuthority:false,self:f.self,views:[...f.views.values()],at:f.at,until:f.until,scopeDigest:f.scopeDigest}
  }catch{return null}
 }
 return {handle,prepareObservation,stats,path};
}
