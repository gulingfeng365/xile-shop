// One-time internal, read-only transition preflight. NOT an HTTP handler.
// The same protected owner process must load both exact compiled scene maps
// and the existing readAuthority, with approved XILE_DB access. Never return
// or log raw heads, positions, IDs, map boxes, receipts or error details.
export const staticMotionPreflightAuthority=Symbol('static motion transition aggregate preflight');
const oldDigest='a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a';
const newDigest='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c';
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const epoch="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const fronts="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
const geometry="SELECT w.version,json_extract(w.body,'$.now') processedMs,ep.request_id epochId,ep.world_ms epochAt,json_extract(w.body,'$.works') works,json_extract(w.body,'$.development') development,"+fronts+" fronts FROM society_world w CROSS JOIN ("+epoch+") ep WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const headRead=`SELECT h.subject_kind kind,h.subject_key subject,h.cid,h.generation,h.seq,h.x,h.y,h.topology_hash topologyHash,h.world_version worldVersion,h.world_ms worldMs,h.real_ms realMs,h.last_request lastRequest,
 r.request_id oldRequest,r.cid oldCid,r.generation oldGeneration,r.expected_seq oldSeq,r.x oldX,r.y oldY,r.topology_hash oldTopology,r.world_version oldVersion,r.world_ms oldWorld,r.real_ms oldReal,r.payload_hash oldProof,
 CASE WHEN h.subject_kind='player' AND u.id IS NOT NULL AND p.entity_id IS NOT NULL AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(p.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND COALESCE(json_extract(p.body,'$.tram'),0)=0 AND COALESCE(json_extract(p.body,'$.railJourney'),0)=0 AND COALESCE(json_extract(p.body,'$.metro2Journey'),0)=0 AND COALESCE(json_extract(p.body,'$.highwayJourney'),0)=0 AND COALESCE(json_extract(p.body,'$.ride'),0)=0 THEN 1 ELSE 0 END playerEligible
 FROM world63_formal_motion_heads h LEFT JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 LEFT JOIN users u ON h.subject_kind='player' AND u.id=h.subject_key
 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id AND json_extract(p.body,'$.cid')=h.cid AND json_extract(p.body,'$.generation')=h.generation
 WHERE h.epoch_id=? AND h.epoch_at=? ORDER BY h.subject_kind,h.subject_key LIMIT ?`;
const hist=h=>h.oldRequest===h.lastRequest&&h.oldCid===h.cid&&h.oldGeneration===h.generation&&h.oldSeq+1===h.seq&&h.oldX===h.x&&h.oldY===h.y&&h.oldTopology===h.topologyHash&&h.oldVersion===h.worldVersion&&h.oldWorld===h.worldMs&&h.oldReal===h.realMs&&H(h.oldProof);
const closed=reason=>({ok:false,reason,headsInspected:null,legalCounts:null,authorizesAnyMotion:false,writes:0});
const group=()=>({total:0,oldProofMatched:0,legacyHashMatched:0,oldLegal:0,oldIllegal:0,oldUnknown:0,newLegal:0,newIllegal:0,newUnknown:0,bothLegal:0,identityEligible:0,generatedMotionGrantVerified:0,generatedMotionGrantNotVerified:0});
function classify(scene,q,h){
 if(!Number.isSafeInteger(h.x)||!Number.isSafeInteger(h.y))return 'Unknown';
 try{const t=q.map.at(h.x,h.y);if(!t)return 'Unknown';return !t.lake&&!t.water&&!t.network?.tunnel&&!scene.blocker('street',h.x,h.y,q.map,true)&&scene.pedestrianRoadPlace(t,h.x,h.y)!=='road'?'Legal':'Illegal'}catch{return 'Unknown'}
}
// The callback, if present, is the EXISTING authorized generated movement
// owner, not a substitute grant. Missing/disabled #992 or any unverifiable
// identity/range/revocation is explicitly not verified.
function hasExistingGrant(g,h,q,now){
 return g?.source==='existing-formal-generated-motion-grant-v1'&&g.ownerActive===true&&g.verified===true&&g.formalRangeAdmitted===true&&g.c38AliasVerified===true&&g.activeManifestVerified===true&&g.allRevocationsClear===true&&g.ordinal===Number(h.subject)&&g.cid===h.cid&&g.generation===h.generation&&g.epochId===q.epochId&&g.epochAt===q.epochAt&&g.topologyHash===q.topologyHash&&typeof g.grantId==='string'&&g.grantId.length>0&&N(g.expiresRealMs)&&now<g.expiresRealMs;
}
export async function summarizeStaticMotionTransitionReadiness(env,{oldSceneModule,nextSceneModule,readAuthority,readExistingGeneratedGrant,expectedHeads=2}={},capability){
 if(capability!==staticMotionPreflightAuthority||!env?.XILE_DB?.prepare||typeof readAuthority!=='function'||!N(expectedHeads)||expectedHeads<1||expectedHeads>128)return closed('owner-required');
 const old=oldSceneModule?.createFormalLocalSceneRuntime?.(),next=nextSceneModule?.createFormalLocalSceneRuntime?.();
 if(old?.staticMotionReleaseRuntime?.compiledStaticMapRevision!==oldDigest||next?.staticMotionReleaseRuntime?.compiledStaticMapRevision!==newDigest)return closed('exact-map-closure-required');
 const db=env.XILE_DB;
 try{
  const geo=await first(db,geometry);
  if(!geo||!N(geo.version)||!N(geo.processedMs)||!N(geo.epochAt))return closed('geometry-authority-unverified');
  const n=await first(db,'SELECT count(*) n FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=?',geo.epochId,geo.epochAt);
  if(n?.n!==expectedHeads)return closed('bounded-head-count-changed');
  const heads=await all(db,headRead,geo.epochId,geo.epochAt,expectedHeads+1);
  if(heads.length!==expectedHeads||heads.some(h=>!['player','generated-npc'].includes(h.kind)))return closed('head-snapshot-unverified');
  // A current authenticated player head supplies the existing private
  // context capability. Both static map copies use the SAME dynamic frame.
  const sample=heads.find(h=>h.kind==='player'&&h.playerEligible===1&&hist(h));
  if(!sample)return closed('no-current-owner-map-context');
  const authority=await readAuthority(env,sample.subject);
  const oldQ=await old.readFormalMotionContext(env,sample.subject,authority,old.formalMotionContextAuthority);
  const newQ=await next.readFormalMotionContext(env,sample.subject,authority,next.formalMotionContextAuthority);
  const valid=q=>q?.source==='formal-motion-context-v1'&&q.actorCid===sample.cid&&q.actorGeneration===sample.generation&&q.epochId===geo.epochId&&q.epochAt===geo.epochAt&&q.worldVersion===geo.version&&q.processedMs===geo.processedMs&&q.map?.at&&H(q.topologyHash);
  if(!valid(oldQ)||!valid(newQ)||oldQ.topologyHash!==newQ.topologyHash)return closed('preactivation-owner-context-unverified');
  const gt=await all(db,"SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('world63_formal_routine_motion_grant_v1','world63_formal_routine_motion_revocation_v1')");
  const canReadGrant=gt.length===2&&typeof readExistingGeneratedGrant==='function';
  const players=group(),generatedNpc=group();
  for(const h of heads){
   const z=h.kind==='player'?players:generatedNpc;z.total++;if(hist(h))z.oldProofMatched++;if(h.topologyHash===oldQ.topologyHash)z.legacyHashMatched++;
   const a=classify(oldSceneModule,oldQ,h),b=classify(nextSceneModule,newQ,h);
   z['old'+a]++;z['new'+b]++;if(a==='Legal'&&b==='Legal')z.bothLegal++;
   if(h.kind==='player'){if(h.playerEligible===1)z.identityEligible++;}
   else{
    let grant=false;if(canReadGrant&&hist(h)&&h.topologyHash===oldQ.topologyHash){try{grant=hasExistingGrant(await readExistingGeneratedGrant(env,{epochId:h.epochId??geo.epochId,epochAt:geo.epochAt,ordinal:Number(h.subject),cid:h.cid,generation:h.generation,topologyHash:oldQ.topologyHash}),h,oldQ,Date.now())}catch{}}
    if(grant)z.generatedMotionGrantVerified++;else z.generatedMotionGrantNotVerified++;
   }
  }
  const latest=await first(db,geometry),again=await all(db,headRead,geo.epochId,geo.epochAt,expectedHeads+1);
  if(JSON.stringify(latest)!==JSON.stringify(geo)||JSON.stringify(again)!==JSON.stringify(heads))return closed('preflight-snapshot-changed');
  return {ok:true,headsInspected:heads.length,geometryAndHeadsStable:true,sameLegacyDynamicScope:true,players,generatedNpc,
   generatedGrantReaderAvailable:canReadGrant,generatedReanchorImplemented:false,authorizesAnyMotion:false,writes:0};
 }catch{return closed('preflight-unavailable')}
}