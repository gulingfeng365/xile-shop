// One authoritative withdrawal marker per sealed referendum. It is independent
// of vote storage: never mutate the roll, receipts, ballots or certificate.
const prefix='/api/admin/governance/referendums/';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const send=(status,body)=>Response.json(body,{status,headers:{
 'cache-control':'private,no-store','x-content-type-options':'nosniff'
}});
const unavailable=()=>send(503,{error:'verified-election-unavailable'});
const match=`FROM xile_new_referendum n
 JOIN xile_ref_publication_seal s ON s.election_id=n.id
 JOIN xile_ref_publication_approval a ON a.election_id=n.id AND a.plan_digest=s.plan_digest AND s.clock_revision=a.clock_revision
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=n.id
 LEFT JOIN xile_ref_certificate c ON c.election_id=n.id
 LEFT JOIN xile_ref_publication_revoked r ON r.election_id=n.id
 WHERE n.id=?1 AND a.plan_digest=?2 AND w.manifest_digest=?3
 AND n.rule='xile-next-referendum-equal-v1'
 AND n.start_ms=a.opens_at_game_ms AND n.end_ms=a.closes_at_game_ms`;
// Both exclusion predicates and the certification trigger run inside the same
// SQLite statement. Concurrent retries cannot change the first UTC timestamp.
const write=`INSERT INTO xile_ref_publication_revoked(election_id,revoked_by_utc_ms)
 SELECT n.id, CAST(unixepoch('subsec')*1000 AS INTEGER) ${match}
 AND c.election_id IS NULL AND r.election_id IS NULL RETURNING 1 AS inserted`;
const read=`SELECT (c.election_id IS NOT NULL) AS certified,
 (r.election_id IS NOT NULL) AS revoked ${match}`;
export function createOfficialNationalRevokeHttp({origin,db,authenticateOwner,readReleaseState}={}){
 if(typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin||
    typeof db?.prepare!=='function'||typeof authenticateOwner!=='function'||typeof readReleaseState!=='function')
  throw Error('national-revoke:unconfigured');
 return async function revoke(request){
  const url=new URL(request.url);
  if(!url.pathname.startsWith(prefix)||!url.pathname.endsWith('/revoke'))return null;
  const id=url.pathname.slice(prefix.length,-'/revoke'.length);
  if(!/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(id)||url.origin!==origin||url.search||url.hash)
   return send(404,{error:'not-found'});
  if(request.method!=='POST')return send(405,{error:'method-not-allowed'});
  const site=request.headers.get('sec-fetch-site');
  if(request.headers.get('origin')!==origin||(site!==null&&site!=='same-origin')||
     !hash(request.headers.get('x-xile-civic-session')))return send(403,{error:'owner-session-required'});
  if(request.body!==null)return send(400,{error:'body-not-allowed'});
  try{
   const capability=await authenticateOwner(request,'revoke');
   if(!capability||typeof capability!=='object')return send(403,{error:'owner-session-required'});
   const state=await readReleaseState(id);
   if(state?.scope!=='official-c38-joint-release'||state.confirmed!==true||state.status!=='enabled'||state.id!==id||
     !hash(state.planDigest)||!hash(state.npcAuthorityDigest))return unavailable();
   const d=typeof db.withSession==='function'?db.withSession('first-primary'):db;
   const query=sql=>d.prepare(sql).bind(id,state.planDigest,state.npcAuthorityDigest).first();
   const result=await query(write);
   if(result?.inserted===1)return send(200,{ok:true,revoked:true,replayed:false});
   const prior=await query(read);
   if(prior?.certified===1)return send(409,{error:'already-certified'});
   if(prior?.revoked===1&&prior.certified===0)return send(200,{ok:true,revoked:true,replayed:true});
   return unavailable();
  }catch{return unavailable();}
 };
}
