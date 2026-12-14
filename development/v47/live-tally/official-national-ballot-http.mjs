// Worker-only, same-origin route for a sealed national referendum. The existing
// civic_cast transaction preserves anonymous ballots and one receipt per account.
const ID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/;
const HEX=/^[a-f0-9]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OPT=new Set(['yes','no']);
const prefix='/api/governance/referendums/';
const scope='official-c38-joint-release';
const date="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const reply=(status,data)=>Response.json(data,{status,headers:{'cache-control':'private,no-store','x-content-type-options':'nosniff'}});
const match="FROM xile_new_referendum n JOIN xile_ref_publication_seal x ON x.election_id=n.id JOIN xile_ref_publication_approval a ON a.election_id=n.id AND a.plan_digest=x.plan_digest JOIN civic_publications p ON p.election_id=n.id JOIN civic_elections e ON e.id=n.id AND e.kind='referendum' JOIN xile_ref_npc_v2_authority w ON w.contest_id=n.id LEFT JOIN xile_ref_publication_revoked r ON r.election_id=n.id LEFT JOIN xile_ref_npc_v2_authority_revoked wr ON wr.contest_id=n.id";
const fence="n.id=?1 AND r.election_id IS NULL AND wr.contest_id IS NULL AND a.clock_revision=?3 AND a.opens_at_game_ms=n.start_ms AND a.closes_at_game_ms=n.end_ms AND a.plan_digest=?4 AND w.manifest_digest=?5";
const statusSQL=`SELECT e.title,n.start_ms,n.end_ms,n.closed_by_ms, (SELECT fingerprint FROM civic_receipts t WHERE t.election_id=n.id AND t.user_id=?2) AS prior,
  EXISTS(SELECT 1 FROM civic_roll v WHERE v.election_id=n.id AND v.user_id=?2) AS eligible,
  (SELECT label FROM civic_options WHERE election_id=n.id AND id='yes') AS yesLabel,
  (SELECT label FROM civic_options WHERE election_id=n.id AND id='no') AS noLabel,
  (SELECT COUNT(*) FROM civic_options WHERE election_id=n.id) AS optionsCount ${match} WHERE ${fence}`;
const castSQL=`INSERT INTO civic_cast(election_id,user_id,fingerprint,option_id)
 SELECT e.id,v.user_id,?6,o.id ${match}
 JOIN civic_roll v ON v.election_id=n.id AND v.user_id=?2
 JOIN civic_options o ON o.election_id=n.id AND o.id=?7
 WHERE ${fence} AND n.closed_by_ms IS NULL AND e.opens_at<=${date} AND ${date}<e.closes_at
 AND NOT EXISTS(SELECT 1 FROM civic_receipts t WHERE t.election_id=n.id AND t.user_id=v.user_id)
 RETURNING 1 AS inserted`;
const eq=(a,b)=>{
 if(typeof a!=='string'||typeof b!=='string'||a.length!==64||b.length!==64)return false;
 let v=0;for(let i=0;i<64;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;
};
async function payload(request){
 if(!request.body||!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??'')
  ||Number(request.headers.get('content-length')??'0')>1024)return null;
 const reader=request.body.getReader(),buf=new Uint8Array(1024);let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;
  if(size+value.length>1024){reader.cancel().catch(()=>{});return null;}
  buf.set(value,size);size+=value.length;
 }
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,size)));
 }catch{return null;}finally{reader.releaseLock();}
}
export function createOfficialNationalBallotHttp({origin,db,readClock,readSession,sha256,readReleaseState}={}){
 if(typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin
    ||typeof db?.prepare!=='function'||![readClock,readSession,sha256,readReleaseState].every(f=>typeof f==='function'))throw Error('national-ballot:unconfigured');
 return async function route(request){
  const u=new URL(request.url);
  if(!u.pathname.startsWith(prefix)||!u.pathname.endsWith('/ballot'))return null;
  const id=u.pathname.slice(prefix.length,-'/ballot'.length);
  if(!ID.test(id)||u.origin!==origin||u.search)return reply(404,{error:'not-found'});
  const write=request.method==='POST';
  if(!write&&request.method!=='GET')return reply(405,{error:'method-not-allowed'});
  if(write&&(request.headers.get('origin')!==origin||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))))
   return reply(403,{error:'same-origin-required'});
  try{
   const body=write?await payload(request):null;
   if(write&&(!body||Object.keys(body).length!==3||!OPT.has(body.optionId)||typeof body.requestId!=='string'||!UUID.test(body.requestId)))return reply(400,{error:'invalid-ballot'});
   const state=await readReleaseState(id);
   if(state?.scope!==scope||state.confirmed!==true||state.status!=='enabled'||state.id!==id||typeof state.planDigest!=='string'||!HEX.test(state.planDigest)
      ||typeof state.npcAuthorityDigest!=='string'||!HEX.test(state.npcAuthorityDigest))return reply(503,{error:'verified-election-unavailable'});
   const [s,clock]=await Promise.all([readSession(request),readClock()]);
   if(s?.error||clock?.source!=='xile_world_now'||clock?.rate!==50||!Number.isSafeInteger(clock.worldMs)
      ||!Number.isSafeInteger(clock.revision))return reply(503,{error:'verified-election-unavailable'});
   const signedIn=typeof s?.user?.id==='string'&&s.user.id.length>0&&s.user.id.length<=128&&typeof s.tokenHash==='string'&&HEX.test(s.tokenHash);
   if(write&&!signedIn)return reply(401,{error:'sign-in-required'});
   const user=signedIn?s.user.id:'', revision=String(clock.revision);
   const d=typeof db.withSession==='function'?db.withSession('first-primary'):db;
   const load=()=>d.prepare(statusSQL).bind(id,user,revision,state.planDigest,state.npcAuthorityDigest).first();
   const row=await load();
   if(!row||row.optionsCount!==2||typeof row.yesLabel!=='string'||typeof row.noLabel!=='string'
      ||!Number.isSafeInteger(row.start_ms)||!Number.isSafeInteger(row.end_ms)||row.start_ms>=row.end_ms)
     return reply(503,{error:'verified-election-unavailable'});
   const eligible=signedIn&&row.eligible===1,hasVoted=eligible&&HEX.test(row.prior??'');
   const phase=clock.worldMs<row.start_ms?'scheduled':clock.worldMs>=row.end_ms||row.closed_by_ms!==null?'closed':'open';
   const sessionTag=signedIn?await sha256(JSON.stringify(['xile-official-ballot-session/1',id,user,s.tokenHash])):null;
   if(signedIn&&(typeof sessionTag!=='string'||!HEX.test(sessionTag)))return reply(503,{error:'verified-election-unavailable'});
   if(!write)return reply(200,{source:'official',id,title:row.title,phase,eligible,hasVoted,sessionTag,
    options:[{id:'yes',label:row.yesLabel},{id:'no',label:row.noLabel}]});
   if(!eligible)return reply(403,{error:'not-eligible'});
   if(!eq(sessionTag,body.sessionTag))return reply(400,{error:'invalid-ballot'});
   const fingerprint=await sha256(JSON.stringify(['xile-official-ballot-receipt/1',id,user,body.requestId,body.optionId]));
   if(typeof fingerprint!=='string'||!HEX.test(fingerprint))return reply(503,{error:'verified-election-unavailable'});
   const confirmed=()=>reply(200,{ok:true,replayed:true});
   if(hasVoted)return eq(row.prior,fingerprint)?confirmed():reply(409,{error:'already-voted'});
   if(phase!=='open')return reply(409,{error:'voting-not-open'});
   const written=await d.prepare(castSQL).bind(id,user,revision,state.planDigest,state.npcAuthorityDigest,fingerprint,body.optionId).first();
   if(written?.inserted===1)return reply(201,{ok:true,replayed:false});
   const raced=await load();
   if(eq(raced?.prior,fingerprint))return confirmed();
   return reply(409,{error:'vote-not-recorded'});
  }catch{return reply(503,{error:'verified-election-unavailable'});}
 };
}
