// Positive-only generated NPC exclusive family road overlay evidence.
// A missing or stale row is UNKNOWN, never a proof of pedestrian presence.
export const generatedFamilyOverlayAuthority=Symbol('private generated family road overlay read');
const mode='owner-reviewed-generated-family-overlay-v1',N=(n,min=0)=>Number.isSafeInteger(n)&&n>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const dimensions=['epochId','epochAt','worldVersion','worldMs','topologyHash'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),same=(a,b)=>dimensions.every(k=>a?.[k]===b?.[k]);
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const empty=reason=>({category:'registered-vehicle-overlay',verified:false,complete:false,displayAuthority:false,authorizesMovement:false,rows:[],writes:0,reason});
// Existing original road owner writes all these exact rows atomically at
// departure; the old foot head is intentionally frozen until verified exit.
const sql=`WITH wanted AS (SELECT CAST(json_extract(value,'$.ordinal') AS INTEGER) ordinal,
 json_extract(value,'$.cid') cid,json_extract(value,'$.generation') generation,
 json_extract(value,'$.receiptId') receiptId,json_extract(value,'$.seq') seq FROM json_each(?))
 SELECT p.ordinal,p.cid,p.generation,h.last_request receiptId,h.seq,p.actor_revision,
 l.vehicle_id,l.grant_request,l.seq liveSeq,l.detail,j.route,t.request departRequest,t.real_ms departReal,
 t.actor_revision departRevision,r.version departVersion,r.world_ms departWorld,k.binding keyBinding,
 p.actor_json,j.path
 FROM wanted s JOIN society_npc_economic_principals p ON p.epoch_id=? AND p.epoch_at=? AND p.ordinal=s.ordinal AND p.cid=s.cid AND p.generation=s.generation
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal AND m.cid=p.cid AND m.generation=p.generation AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
 JOIN world63_formal_motion_heads h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.subject_kind='generated-npc' AND h.subject_key=CAST(p.ordinal AS TEXT) AND h.cid=p.cid AND h.generation=p.generation AND h.last_request=s.receiptId AND h.seq=s.seq AND h.topology_hash=?
 JOIN world63_family_vehicle_live_v1 l ON l.owner=p.principal_key AND l.driver=p.principal_key AND l.stage='driving'
 JOIN world63_family_npc_journeys_v1 j ON j.actor=p.principal_key AND j.vehicle_id=l.vehicle_id AND l.grant_request='vehicle-out-'||j.route AND j.topology=h.topology_hash
 JOIN world63_family_npc_crossings_v1 t ON t.actor=j.actor AND t.route=j.route AND t.phase='depart' AND t.request=l.grant_request AND t.foot_seq=h.seq AND t.foot_request=h.last_request
 JOIN society_receipts r ON r.actor=t.actor AND r.request_id=t.request AND r.command='npc-vehicle-depart' AND r.delta=0 AND r.version=t.world_version+1
 JOIN world63_family_vehicle_keys_v1 k ON k.owner=l.owner AND k.driver=l.driver AND k.vehicle_id=l.vehicle_id AND k.request=l.grant_request AND k.consumed=t.request
 WHERE NOT EXISTS(SELECT 1 FROM world63_family_npc_crossings_v1 z WHERE z.route=j.route AND z.phase='park')
 AND NOT EXISTS(SELECT 1 FROM world63_family_npc_road_cancellations_v1 z WHERE z.route=j.route)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=j.manifest_id)
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.status')='driving'
 AND json_extract(p.actor_json,'$.caravan.vehicleParking.revision')=j.parking_revision+1
 AND json_extract(p.actor_json,'$.caravan.vehicleInstanceId')=l.vehicle_id
 AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=p.epoch_id AND e.world_ms=p.epoch_at)
 ORDER BY p.ordinal LIMIT 129`;
export function createGeneratedFamilyOverlay({readOriginalContext,originalInstallationPins,verifyOriginalBody,wall=Date.now}={}){
 if([readOriginalContext,verifyOriginalBody,wall].some(x=>typeof x!=='function')||!Array.isArray(originalInstallationPins)||originalInstallationPins.length<16||originalInstallationPins.length>256||!originalInstallationPins.every(x=>Array.isArray(x)&&x.length===2&&K(x[0])&&typeof x[1]==='string'&&x[1].startsWith('CREATE '))||new Set(originalInstallationPins.map(x=>x[0])).size!==originalInstallationPins.length)throw Error('actual family owner readers and reviewed immutable SQL pins required');
 const pins=JSON.stringify(originalInstallationPins.map(([name,sql])=>[name,sql.trim()]));
 return async function read(env,q,authority){
  if(authority!==generatedFamilyOverlayAuthority||env?.WORLD63_REALTIME_GENERATED_FAMILY_OVERLAY!==mode||!env.XILE_DB?.prepare)return empty('disabled');
  const db=env.XILE_DB,scope=q?.scope,s=q?.subjects;
  if(!scope||!K(scope.epochId)||!N(scope.epochAt,1)||!N(scope.worldVersion,1)||!N(scope.worldMs,scope.epochAt)||!H(scope.topologyHash)||!Array.isArray(s)||s.length>128||!s.every(x=>N(x.ordinal,1)&&x.ordinal<=25000000&&K(x.cid)&&N(x.generation,1)&&K(x.receiptId)&&N(x.seq))||new Set(s.map(x=>x.ordinal)).size!==s.length)return empty('scope');
  try{
   const ctx=await readOriginalContext(env,q);if(!same(ctx,scope)||ctx?.db!==db||ctx?.verified!==true||!ctx.map?.at||!ctx.fence?.sql||!Array.isArray(ctx.fence.bind))return empty('original-owner-unverified');
   const args=[JSON.stringify(s),scope.epochId,scope.epochAt,scope.topologyHash,scope.worldVersion,scope.worldMs,pins,scope.worldVersion,scope.worldMs,scope.epochId,scope.epochAt,...ctx.fence.bind];
   // Both original schema and signed current scope are exact predicates in the same statement as the rows. A sentinel distinguishes verified no positive from missing installation/context. No per-request schema preflight/recheck round trips.
   const statement='WITH positive AS ('+sql+'), verified AS (SELECT 1 WHERE NOT EXISTS(SELECT 1 FROM json_each(?) p LEFT JOIN sqlite_schema z ON z.name=json_extract(p.value,\'$[0]\') WHERE z.name IS NULL OR trim(z.sql) IS NOT json_extract(p.value,\'$[1]\')) AND EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,\'$.format\')=2 AND json_extract(w.body,\'$.now\')=?) AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor=\'\' AND delta=0 AND command=\'initial-national-world\' AND request_id IN (\'national-initial-world.formal.v1\',\'national-initial-world.formal.v2\') ORDER BY version DESC LIMIT 1) e WHERE e.request_id=? AND e.world_ms=?) AND ('+ctx.fence.sql+')) SELECT positive.* FROM verified LEFT JOIN positive ON 1 ORDER BY positive.ordinal';
   const query=async()=>{const r=await db.prepare(statement).bind(...args).all();if(!Array.isArray(r.results)||!r.results.length)return null;return r.results.filter(x=>x.ordinal!==null)};
   const start=wall(),raw=await query();if(!Array.isArray(raw)||raw.length>128||new Set(raw.map(x=>x.ordinal)).size!==raw.length)return empty('bound');
   const positives=[];
   for(const r of raw){
    const d=JSON.parse(r.detail),b=d.binding,m=d.trip?.motion,k=JSON.parse(r.keyBinding),car=JSON.parse(r.actor_json).caravan;
    if(!b||!m||!k||!car||b.id!==r.vehicle_id||b.epochId!==scope.epochId||b.epochAt!==scope.epochAt||b.topologyHash!==scope.topologyHash||b.revision!==car.vehicleParking.revision||b.driver?.cid!==r.cid||b.driver.generation!==r.generation||b.owner?.cid!==r.cid||b.owner.generation!==r.generation||!eq(k,b)||d.route!==r.route||r.actor_revision<r.departRevision+1||!N(r.liveSeq)||!N(m.seen,1)||m.seen>start||start-m.seen>=2000)continue;
    const p=d.leg===0?car.vehicleParking.pose:JSON.parse(r.path)[d.leg-1];
    if(!N(d.leg)||!p||p.x!==m.pose?.x||p.y!==m.pose?.y||!Number.isFinite(m.pose?.angle)||!ctx.map.at(p.x,p.y))continue;
    // Delegate the original body's exact registered title key, geometry,
    // and native motion reducer verification to the original owner.
    if(await verifyOriginalBody(ctx,{row:r,car,detail:d})!==true)continue;
    positives.push({cid:r.cid,generation:r.generation,receiptId:r.receiptId,seq:r.seq,state:'carrier-owned',until:m.seen+2000,sourceReceipt:await hash(['original-generated-road-overlay-v1',scope,r.route,r.departRequest,r.departVersion,r.departWorld,r.liveSeq,m.seen,r.detail])});
   }
   const final=await query(),now=wall();if(!eq(raw,final)||now-start>=2000||positives.some(p=>p.until<=now))return empty('changed-or-expired');
   return {category:'registered-vehicle-overlay',verified:true,complete:false,displayAuthority:false,authorizesMovement:false,rows:positives,unknownCount:s.length-positives.length,at:now,writes:0};
  }catch{return empty('source-unavailable')}
 };
}
