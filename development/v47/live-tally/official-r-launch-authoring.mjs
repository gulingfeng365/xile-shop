// Owner-only authoring for a NEW national referendum. Does not open a poll,
// approve policy, publish to the joint directory, sign a vote or enqueue work.
// Only mount behind the released legacy GET exclusion + POST rejection. The
// pinned deployment verifier must cover every live reader and rollback target.
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
const origin='https://xn--fjqs1p.shop';
export const nationalDraftRoute='/api/admin/governance/referendums/drafts';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const eq=(x,y)=>{if(!H(x)||!H(y))return false;let d=0;for(let i=0;i<64;i++)d|=x.charCodeAt(i)^y.charCodeAt(i);return d===0;};
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=o=>new TextEncoder().encode(JSON.stringify(o));
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const need=(x,m)=>{if(!x)throw Error('private-draft:'+m);};
const instant=x=>Number.isSafeInteger(x)&&x>=0&&x<=253402271999999;
const iso=x=>typeof x==='string'&&x.length===24&&instant(Date.parse(x))&&new Date(x).toISOString()===x;
const titleOk=x=>typeof x==='string'&&x.length>0&&x.length<=150&&x===x.trim()&&x===x.normalize('NFC')
 &&!/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(x);
const reply=(status,data)=>Response.json(data,{status,headers:{'cache-control':'private,no-store','vary':'Cookie','x-content-type-options':'nosniff'}});
const fail=(n,error)=>reply(n,{error});
const down=()=>fail(503,'private-draft-unavailable');
const forbidden=()=>fail(403,'owner-session-required');
const lookup=`SELECT d.*,e.title,e.kind,e.opens_at,e.closes_at,
 (SELECT json_group_array(user_id) FROM
   (SELECT user_id FROM civic_roll WHERE election_id=e.id ORDER BY user_id LIMIT 1001)) AS roster,
 (SELECT count(*) FROM civic_options WHERE election_id=e.id) AS n,
 (SELECT label FROM civic_options WHERE election_id=e.id AND id='yes' AND position=1) AS y,
 (SELECT label FROM civic_options WHERE election_id=e.id AND id='no' AND position=2) AS z
 FROM xile_ref_national_drafts d JOIN civic_elections e ON d.election_id=e.id
 JOIN civic_publications p ON p.election_id=e.id WHERE e.id=?
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked v WHERE v.contest_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id)`;
function timePins(c,opensAt,closesAt){
 need(c?.source==='xile_world_now'&&c.rate===50&&Number.isSafeInteger(c.revision)&&c.revision>0&&
  [c.worldMs,c.serverMs,c.anchorWorldMs,c.anchorServerMs].every(instant)&&c.serverMs>=c.anchorServerMs&&
  c.worldMs===c.anchorWorldMs+50*(c.serverMs-c.anchorServerMs),'clock');
 const toGame=t=>c.anchorWorldMs+50*(Date.parse(t)-c.anchorServerMs);
 const a=toGame(opensAt),b=toGame(closesAt);
 if(!instant(a)||!instant(b)||a<=c.worldMs||b<=a)return null;
 return [c.revision,c.anchorServerMs,c.anchorWorldMs,a,b];
}
async function readSmall(r){
 const reader=r.body?.getReader();
 if(!reader)return null;
 const buf=new Uint8Array(4096);let n=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   if(n+value.length>buf.length){reader.cancel().catch(()=>{});return null;}
   buf.set(value,n);n+=value.length;
  }
  const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
  return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')==='closesAt,opensAt,requestId,sessionTag,title'
   &&uuid(x.requestId)&&H(x.sessionTag)&&titleOk(x.title)&&iso(x.opensAt)&&iso(x.closesAt)&&x.opensAt<x.closesAt?x:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export function createNationalDraftService({env,playerRollKey,currentUser,readQuarantine,workerSha256}={}){
 const db=env?.XILE_ELECTION_DB,accounts=env?.XILE_DB,world=env?.XILE_WORLD_DB,owner=env?.XILE_OWNER_UID;
 need([db,accounts,world].every(x=>typeof x?.prepare==='function')&&new Set([db,accounts,world]).size===3&&
  typeof db.batch==='function'&&typeof currentUser==='function'&&uuid(owner)&&typeof readQuarantine==='function'&&H(workerSha256)&&
  playerRollKey?.type==='secret'&&playerRollKey.extractable===false&&playerRollKey.algorithm.name==='HMAC'&&
  playerRollKey.algorithm.hash?.name==='SHA-256'&&playerRollKey.algorithm.length>=256&&playerRollKey.usages.includes('sign'),'configuration');
 const clock=newCanonicalPublicationClock(world);
 const draftAuth=async(id,title,opensAt,closesAt,pins,ids)=>hex(await crypto.subtle.sign('HMAC',playerRollKey,
  bytes(['xile-private-national-draft/1',owner,id,title,opensAt,closesAt,pins,ids])));
 async function quarantine(){
  const p=await readQuarantine();
  need(p?.verified===true&&p.environment==='production'&&p.origin===origin&&p.workerSha256===workerSha256&&
   p.isolatedPrefix==='c38-ref-'&&p.legacyListExcludesReserved===true&&p.legacyCastRejectsReserved===true&&
   p.rollbackSafe===true&&instant(p.expiresAtUtcMs)&&p.expiresAtUtcMs>Date.now(),'legacy-quarantine');
 }
 async function checkOwner(r,tag){
  if(env.XILE_OWNER_UID!==owner)return false;
  const a=await currentUser(r,{XILE_DB:primary(accounts)});
  if(a?.error||a?.user?.id!==owner||!H(a.tokenHash))return false;
  return eq(tag,hex(await crypto.subtle.digest('SHA-256',bytes(['civic-session-v1',owner,a.tokenHash]))));
 }
 async function readBoundDraft(id){
  need(typeof id==='string'&&id.startsWith('c38-ref-')&&uuid(id.slice(8))&&owner===env.XILE_OWNER_UID,'namespace');
  await quarantine();
  const x=await primary(db).prepare(lookup).bind(id).first();
  if(!x)return null;
  const [basis,c]=await Promise.all([freezePlayerCivicBasis({db,playerRollKey},id),clock()]);
  const pins=timePins(c,x.opens_at,x.closes_at),ids=JSON.parse(x.roster);
  need(x.election_id===id&&x.kind==='referendum'&&titleOk(x.title)&&x.n===2&&x.y==='赞成'&&x.z==='反对'&&
   basis.kind===x.kind&&basis.opensAt===x.opens_at&&basis.closesAt===x.closes_at&&x.registered===basis.playerRoll&&
   Array.isArray(ids)&&ids.length===x.registered&&ids.every(uuid)&&new Set(ids).size===ids.length&&
   pins&&pins.every((v,i)=>v===[x.clock_revision,x.utc_at_anchor,x.world_at_anchor,x.opens_at_game_ms,x.closes_at_game_ms][i])&&
   eq(x.draft_auth,await draftAuth(id,x.title,x.opens_at,x.closes_at,pins,ids)),'invalidated-draft');
  return Object.freeze({id,kind:x.kind,title:x.title,civicRevision:basis.civicRevision,playerRollRoot:basis.playerRollRoot,
   playerRoll:basis.playerRoll,opensAt:basis.opensAt,closesAt:basis.closesAt,clockRevision:x.clock_revision,
   opensAtGameMs:x.opens_at_game_ms,closesAtGameMs:x.closes_at_game_ms});
 }
 async function handle(r){
  const u=new URL(r.url);
  if(u.pathname!==nationalDraftRoute)return null;
  if(u.origin!==origin||u.search||u.hash)return fail(404,'not-found');
  if(r.method!=='POST')return fail(405,'post-only');
  const site=r.headers.get('sec-fetch-site');
  if(r.headers.get('origin')!==origin||(site!==null&&site!=='same-origin'))return forbidden();
  if(!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')??''))return fail(415,'json-required');
  if(Number(r.headers.get('content-length'))>4096)return fail(413,'too-large');
  try{
   const body=await readSmall(r);
   if(!body)return fail(400,'invalid-private-draft');
   const {requestId,title,opensAt,closesAt,sessionTag}=body;
   if(!await checkOwner(r,sessionTag))return forbidden();
   const id='c38-ref-'+requestId;
   async function result(d,replayed){
    if(!d)return down();
    if(d.title!==title||d.opensAt!==opensAt||d.closesAt!==closesAt)return fail(409,'draft-id-conflict');
    return reply(replayed?200:201,{id,status:'draft',published:false,replayed,title,opensAt,closesAt,
      opensAtGameMs:d.opensAtGameMs,closesAtGameMs:d.closesAtGameMs,clockRevision:d.clockRevision,
      registeredPlayers:d.playerRoll,options:['赞成','反对']});
   }
   const existing=await readBoundDraft(id);
   if(existing)return await result(existing,true);
   const pins=timePins(await clock(),opensAt,closesAt);
   if(!pins)return fail(409,'invalid-future-world-window');
   // Existing national civic franchise: one registered account, not a CID,
   // per vote. Never borrow assembly-specific eligibility or silently truncate.
   const q=await primary(accounts).prepare('SELECT id FROM users ORDER BY id LIMIT 1001').all();
   if(q?.success!==true||!Array.isArray(q.results)||!q.results.length)return down();
   if(q.results.length>1000)return fail(409,'player-proof-cap-exceeded');
   const ids=q.results.map(x=>x.id);
   if(!ids.every((x,i)=>uuid(x)&&(!i||x>ids[i-1]))||!ids.includes(owner))return down();
   const auth=await draftAuth(id,title,opensAt,closesAt,pins,ids);
   const batch=[
    db.prepare("INSERT INTO civic_elections(id,title,kind,opens_at,closes_at) VALUES(?,?,'referendum',?,?)").bind(id,title,opensAt,closesAt),
    db.prepare("INSERT INTO civic_options(election_id,id,label,position) VALUES(?,'yes','赞成',1),(?,'no','反对',2)").bind(id,id),
    db.prepare('INSERT INTO civic_roll(election_id,user_id) SELECT ?,value FROM json_each(?)').bind(id,JSON.stringify(ids)),
    db.prepare('INSERT INTO civic_publications(election_id) VALUES(?)').bind(id),
    db.prepare('INSERT INTO xile_ref_national_drafts(election_id,clock_revision,utc_at_anchor,world_at_anchor,opens_at_game_ms,closes_at_game_ms,registered,draft_auth) VALUES(?,?,?,?,?,?,?,?)').bind(id,...pins,ids.length,auth)
   ];
   // Different stores cannot share a transaction. Read again before commit;
   // post-write verification and approval reject any intervening rate change.
   const again=timePins(await clock(),opensAt,closesAt);
   if(!again||!pins.every((v,i)=>v===again[i]))return fail(409,'world-clock-changed');
   await quarantine();
   if(!await checkOwner(r,sessionTag))return forbidden();
   try{
    const writes=await db.batch(batch);
    if(writes?.length!==batch.length||!writes.every(x=>x.success===true))return down();
   }catch{
    return await result(await readBoundDraft(id),true);
   }
   return await result(await readBoundDraft(id),false);
  }catch{return down();}
 }
 return Object.freeze({handle,readBoundDraft});
}
