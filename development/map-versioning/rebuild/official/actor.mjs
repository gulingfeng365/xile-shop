// One scene record per signed-in life and national world epoch. All owner
// facts come from the original services. No ownership or session data is
// copied into the journey table, sent to another user or returned as a key.
import {legacyLinkColumns,legacyLinkOwner} from '../links/legacy.mjs';
import {readUnclaimedLegacyArrival,latestOriginalArrivalGuard} from '../links/legacy-arrived.mjs';
import {openCommerce} from '../mobility/account.mjs';
import {travelOffers} from '../mobility/travel-offers.mjs';
import {housingAccess} from '../../../society/home-market.mjs';
import {world63VisualReturnScope} from '../../../society/world63-visual-return.mjs';
import {hasCoastPilot} from '../../../society/world63-coast-pilot-gate.mjs';
import {readPublicClock} from '../../../../site/city2d-world-calendar.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {housingSlots} from '../../../../site/city2d-rebuild-housing.js';
import {sameRecord} from '../json-equal.mjs';
import {projectEntry,resolveBirth,formerStreet} from './entry-point.mjs';
import {originalParkStillCurrent,readParkMapArrival} from './registered-park-handoff.mjs';
import {journeyRevision} from './journey-revision.mjs';
import {reviewedNativeRouteWitness,reviewedRetentionLeaseFingerprint,configuredRetentionManifest} from '../worker-bundle-map.mjs';
import {createPoseHost} from '../pose-host.mjs';

const epoch=`SELECT request_id,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1`;
const active=`p.kind='people' AND p.entity_id=?1 AND w.singleton=1
 AND p.revision<=w.version AND json_extract(w.body,'$.format')=2
 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND coalesce(json_extract(p.body,'$.deceased'),0)=0
 AND coalesce(json_extract(p.body,'$.incident.stage'),'')!='dead'`;
const actorSQL=`SELECT e.request_id epochId,e.world_ms epochAt,p.revision,w.version AS worldVersion,
 EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='world63_transit_operations_v1') AS commerce,
 json_extract(p.body,'$.caravan.vehicleParking.footHead.mapArrival.receiptId') AS mapParkReceipt,
 json_extract(p.body,'$.caravan.vehicleParking.footHead.mapArrival.groundSeq') AS mapParkSeq,
 json_extract(p.body,'$.cid') cid,coalesce(json_extract(p.body,'$.generation'),1) generation,
 json_extract(w.body,'$.tick') tick,json_extract(w.body,'$.now') worldMs,
 json_extract(p.body,'$.homeTitle') title,json_extract(p.body,'$.homeRevision') homeRevision,
 json_extract(p.body,'$.lease') lease,json_extract(p.body,'$.birthHome') birth,
 ${legacyLinkColumns},
 (SELECT json_group_array(COALESCE(json_extract(j.value,'$.delayUntil'),0))
   FROM json_each(w.body,'$.districts') j) AS tramDelayUntil,
 json_extract(p.body,'$.unit.branch') branch,
 CASE WHEN json_extract(p.body,'$.work') IS NOT NULL THEN
  coalesce(json_extract(p.body,'$.work.job'),json_extract(p.body,'$.role'),'duty') END work,
 json_extract(p.body,'$.assignment') IS NOT NULL OR json_extract(p.body,'$.work') IS NOT NULL AS assigned,
 json_extract(p.body,'$.tram') IS NOT NULL OR json_extract(p.body,'$.ride') IS NOT NULL OR
 json_extract(p.body,'$.busRide') IS NOT NULL OR json_extract(p.body,'$.coastRide') IS NOT NULL OR
 coalesce(json_extract(p.body,'$.flight.until'),0)>json_extract(w.body,'$.now') OR
 coalesce(json_extract(p.body,'$.swimming.active'),0)<>0 OR
 coalesce(json_extract(p.body,'$.armory.case.stage'),'') IN ('custody','criminalHold','sentence') OR
 coalesce(json_extract(p.body,'$.knockedOutUntil'),0)>json_extract(w.body,'$.now') AS occupied,
 a.room,a.x,a.y,a.vehicle, h.x mx,h.y my,h.real_ms since,a.seen
 FROM society_entities p CROSS JOIN society_world w CROSS JOIN (${epoch}) e
 LEFT JOIN society_presence a ON a.actor=p.entity_id
 LEFT JOIN world63_formal_motion_heads h ON h.cid=json_extract(p.body,'$.cid')
 AND h.generation=coalesce(json_extract(p.body,'$.generation'),1)
 AND h.epoch_id=e.request_id AND h.epoch_at=e.world_ms AND h.subject_kind='player'
 WHERE ${active} ORDER BY h.real_ms DESC LIMIT 1`;
// The original civilian attendance heartbeat writes these four time cursors.
 // Only an authenticated, validated ordinary foot CAS may ignore them.
 // Keep all other body fields (including offSite, duty/role, health and any
 // new fields) as a fail-closed exact witness; no client supplies this value.
const ordinaryBodySQL="json_remove(p.body,'$.work.elapsed','$.work.last','$.work.checked','$.work.away')";
const movementActorSQL=actorSQL.replace('p.revision,w.version AS worldVersion,',
  `p.revision,w.version AS worldVersion,${ordinaryBodySQL} AS ordinaryBodyFence,`);
const ownerGuard=`SELECT 1 FROM society_entities p CROSS JOIN society_world w CROSS JOIN (${epoch}) e
 WHERE ${active} AND p.revision=?2 AND e.request_id=?3 AND e.world_ms=?4
 AND json_extract(p.body,'$.cid')=?5 AND coalesce(json_extract(p.body,'$.generation'),1)=?6
 AND (?7 IS NULL OR json_extract(w.body,'$.tick')<?7)
 AND json_extract(w.body,'$.now')>=?8`;
// The original authenticated presence has already recorded this
// same-role, signed-head-bound position witness. Read it only in the
// following private CAS, never grant a parking or economic receipt.
const nativePositionGuard=ownerGuard.replace('p.revision=?2',
 `p.revision=json_extract(?2,'$.revision') AND EXISTS(SELECT 1 FROM society_presence a JOIN society_outfits o ON o.actor=a.actor
 WHERE a.actor=?1 AND a.room='street' AND a.vehicle=0
 AND json_extract(o.detail,'$.nativePositionArrival')=json_extract(?2,'$.proof')
 AND json_extract(o.detail,'$.nativePositionArrival.expires')>=CAST(unixepoch('subsec')*1000 AS INTEGER))
 AND json_array(json_extract(p.body,'$.caravan.vehicleInstanceId'),json_extract(p.body,'$.caravan.plate'),
   json_extract(p.body,'$.caravan.purchased'),json_extract(p.body,'$.caravan.model'),
   json_extract(p.body,'$.caravan.city'),json_extract(p.body,'$.caravan.rentedUntil'))=json_extract(?2,'$.title')
 AND json_extract(p.body,'$.caravan.condition')>0
 AND coalesce(json_extract(p.body,'$.caravan.vehicleParking.status'),'')!='driving'
 AND json_extract(p.body,'$.caravan.vehicleParking.lastPickupProof.mapDeparture') IS NULL
 AND (CASE WHEN json_type(p.body,'$.caravan.rentedUntil') IS NOT NULL THEN json_extract(p.body,'$.caravan.rentedUntil')
       ELSE json_extract(p.body,'$.caravan.insuredUntil') END)>json_extract(w.body,'$.now')`);
const atFoot=ownerGuard+` AND NOT EXISTS(SELECT 1 FROM society_presence
 WHERE actor=?1 AND coalesce(vehicle,0)<>0)`;
const ordinaryFootGuard=atFoot.replace('p.revision=?2',
 `p.revision>=json_extract(?2,'$.revision') AND ${ordinaryBodySQL}=json_extract(?2,'$.body')`);
// First placement may use only the original accepted same-account ordinary
// street coordinate. Pin that exact row at the same owner/life insert; a
// moving presence heartbeat cannot be silently overwritten by a stale read.
// Only the first authenticated native pose read, with no modern save,
// may read this original formal motion/receipt/presence witness. It is
// private, never returned as a route, authority or client position token.
const initialMotionProof=`json_array(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y,h.last_request,r.payload_hash,a.room,a.x,a.y,a.vehicle,a.seen)`;
const initialMotionSource=`FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r
 ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind
 AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 LEFT JOIN society_presence a ON a.actor=h.subject_key
 WHERE h.subject_kind='player' AND h.subject_key=?1 AND h.epoch_id=?3 AND h.epoch_at=?4
 AND h.cid=?5 AND h.generation=?6 AND h.real_ms>0 AND h.real_ms>=coalesce(a.seen,0)
 AND coalesce(a.vehicle,0)=0 AND json_array(r.cid,r.generation,r.expected_seq+1,r.x,r.y,r.topology_hash,r.world_version,r.world_ms,r.real_ms)
 =json_array(h.cid,h.generation,h.seq,h.x,h.y,h.topology_hash,h.world_version,h.world_ms,h.real_ms)
 AND length(r.payload_hash)=64 AND r.payload_hash NOT GLOB '*[^0-9a-f]*'
 AND EXISTS(SELECT 1 FROM society_world w0 WHERE w0.singleton=1 AND h.world_version<=w0.version)`;
const readInitialMotion=`SELECT ${initialMotionProof} proof ${initialMotionSource}
 AND EXISTS(${ownerGuard}) AND h.x IS ?9 AND h.y IS ?10 AND h.real_ms IS ?11 AND a.room IS ?12 AND a.x IS ?13
 AND a.y IS ?14 AND a.vehicle IS ?15 AND a.seen IS ?16`;
const initialPresenceGuard=ownerGuard.replace('p.revision=?2',
 `p.revision=json_extract(?2,'$.revision') AND EXISTS(SELECT 1 FROM society_presence a
 WHERE a.actor=?1 AND a.room='street' AND coalesce(a.vehicle,0)=0
 AND a.x=json_extract(?2,'$.point[0]') AND a.y=json_extract(?2,'$.point[1]')
 AND a.seen=json_extract(?2,'$.seen'))`)+
 // The original newer formal head can arrive between the first read and
 // the old presence CAS. Do not commit its older coordinate. The same
 // first-GET owner retry will re-read the current genuine formal head.
 ` AND NOT EXISTS(SELECT 1 ${initialMotionSource} AND typeof(h.x)='integer'
 AND typeof(h.y)='integer' AND h.x>=0 AND h.y>=0 AND typeof(h.real_ms)='integer')`;
const initialMotionGuard=ownerGuard.replace('p.revision=?2',
 `p.revision=json_extract(?2,'$.revision') AND json_type(?2,'$.formalMotion')='text'
 AND EXISTS(SELECT 1 ${initialMotionSource}
 AND ${initialMotionProof}=json_extract(?2,'$.formalMotion')
 AND h.x=json_extract(?2,'$.point[0]') AND h.y=json_extract(?2,'$.point[1]'))`);
// The actual original voluntary first-registration owner writes one
// solo registration stamp, exact birth-home address and original stats.
// No generic birth-home/default residence, missing history alone or
// invented receipt qualifies. This is deliberately narrower than the
// original enrollment (group/old untyped/other birth remains pending).
const initialBirthProof=`json_array(json_extract(p.body,'$.birthHome'),json_extract(p.body,'$.birthChange'),u.created_at,s.revision,s.updated_at,s.fitness,s.agility,s.learning,s.craft,s.social,s.presence)`;
const initialBirthSource=`FROM users u JOIN xile_character_stats_v1 s ON s.user_id=u.id
 WHERE u.id=p.entity_id AND s.revision=1
 AND typeof(s.fitness)='integer' AND typeof(s.agility)='integer' AND typeof(s.learning)='integer'
 AND typeof(s.craft)='integer' AND typeof(s.social)='integer' AND typeof(s.presence)='integer'
 AND s.fitness BETWEEN 2 AND 10 AND s.agility BETWEEN 2 AND 10 AND s.learning BETWEEN 2 AND 10
 AND s.craft BETWEEN 2 AND 10 AND s.social BETWEEN 2 AND 10 AND s.presence BETWEEN 2 AND 10
 AND s.fitness+s.agility+s.learning+s.craft+s.social+s.presence=36`;
const initialBirthFresh=` AND (json_extract(p.body,'$.generation')=1
 AND json_type(p.body,'$.history')='array' AND json_array_length(p.body,'$.history')=0 AND json_type(p.body,'$.lease') IS NULL
 AND json_type(p.body,'$.homeTitle') IS NULL
 AND json_type(p.body,'$.birthHome.registration')='text'
 AND json_extract(p.body,'$.birthHome.registration') GLOB '[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]-[0-9a-f][0-9a-f][0-9a-f][0-9a-f]-4[0-9a-f][0-9a-f][0-9a-f]-[89ab][0-9a-f][0-9a-f][0-9a-f]-[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]'
 AND json_extract(p.body,'$.birthChange')=json_extract(p.body,'$.birthHome.registration')
 AND coalesce(json_extract(p.body,'$.birthHome.cohortSize'),1)=1
 AND json_type(p.body,'$.birthHome.x')='integer' AND json_type(p.body,'$.birthHome.y')='integer'
 AND json_extract(p.body,'$.birthHome.x')>=0 AND json_extract(p.body,'$.birthHome.y')>=0
 AND json_type(p.body,'$.birthHome.door')='text' AND json_type(p.body,'$.birthHome.room')='text'
 AND json_extract(p.body,'$.birthHome.home')=json_extract(p.body,'$.birthHome.door')||'#'||json_extract(p.body,'$.birthHome.room')
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=?1)
 AND NOT EXISTS(SELECT 1 FROM shop_admins WHERE uid=?1)
 AND NOT EXISTS(SELECT 1 FROM society_presence WHERE actor=?1)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE h.subject_kind='player' AND h.subject_key=?1
  AND h.epoch_id=?3 AND h.epoch_at=?4 AND h.cid=?5 AND h.generation=?6))`;
const readInitialBirth=ownerGuard.replace('SELECT 1',`SELECT (SELECT ${initialBirthProof} ${initialBirthSource}) proof`)+initialBirthFresh;
const initialBirthGuard=ownerGuard.replace('p.revision=?2',
 `p.revision=json_extract(?2,'$.revision') AND json_type(?2,'$.birthProof')='text'
 AND EXISTS(SELECT 1 ${initialBirthSource} AND ${initialBirthProof}=json_extract(?2,'$.birthProof'))
 AND json_extract(p.body,'$.birthHome.x')=json_extract(?2,'$.point[0]')
 AND json_extract(p.body,'$.birthHome.y')=json_extract(?2,'$.point[1]')`)+initialBirthFresh;
// Only a NEW reviewed-route mutation uses this additional same-D1 witness.
// ?2 remains a single original revision argument: the authenticated owner
// embeds the exact raw signed-map head/receipt and observed clock in it.
// No SQL text interpolation, new table, timestamp update or ordinary pose
// predicate. Revocations are checked through the version at COMMIT, not the
// earlier read's version. Invalid historical non-JSON commands stay inert.
const reviewedRouteFence=` AND
 json_type(?2,'$.reviewed.headRaw')='text'
 AND json_type(?2,'$.reviewed.receiptCommand')='text'
 AND json_extract(w.body,'$.formalSignedMapAuthorityV2')=json_extract(?2,'$.reviewed.headRaw')
 AND json_extract(?2,'$.reviewed.head.source')='original-official-signed-map-head-v2'
 AND json_extract(?2,'$.reviewed.head.epochId')=e.request_id
 AND json_extract(?2,'$.reviewed.head.epochAt')=e.world_ms
 AND w.version>=json_extract(?2,'$.reviewed.observedVersion')
 AND json_extract(w.body,'$.now')>=json_extract(?2,'$.reviewed.observedWorldMs')
 AND w.version>=json_extract(?2,'$.reviewed.head.effectiveVersion')
 AND json_extract(w.body,'$.now')>=json_extract(?2,'$.reviewed.head.effectiveWorldMs')
 AND json_extract(w.body,'$.now')<json_extract(?2,'$.reviewed.head.expiresWorldMs')
 AND CAST(unixepoch('subsec')*1000 AS INTEGER)<json_extract(?2,'$.reviewed.head.expiresRealMs')
 AND EXISTS(SELECT 1 FROM society_receipts mr
   WHERE mr.actor=json_extract(?2,'$.reviewed.head.receiptActor')
   AND mr.request_id=json_extract(?2,'$.reviewed.head.receiptId')
   AND mr.delta=0 AND mr.version=json_extract(?2,'$.reviewed.head.effectiveVersion')
   AND mr.world_ms=json_extract(?2,'$.reviewed.head.effectiveWorldMs')
   AND mr.command=json_extract(?2,'$.reviewed.receiptCommand'))
 AND NOT EXISTS(SELECT 1 FROM society_receipts revoked
   WHERE revoked.actor=json_extract(?2,'$.reviewed.head.receiptActor')
   AND revoked.delta=0 AND revoked.version<=w.version
   AND CASE WHEN json_valid(revoked.command) THEN
      json_extract(revoked.command,'$.source')='original-signed-map-revocation-v1'
      AND json_extract(revoked.command,'$.type')='formalSignedMapReleaseRevocation'
      AND json_extract(revoked.command,'$.authorityDomain')='formal-official-signed-map'
      AND json_extract(revoked.command,'$.epochId')=e.request_id
      AND json_extract(revoked.command,'$.epochAt')=e.world_ms
      AND json_extract(revoked.command,'$.revokedReceipt')=json_extract(?2,'$.reviewed.head.receiptId')
      AND json_extract(revoked.command,'$.revokedPayloadHash')=json_extract(?2,'$.reviewed.head.receiptHash')
   ELSE 0 END)`;
const reviewedRouteOwnerGuard=ownerGuard.replace('p.revision=?2',"p.revision=json_extract(?2,'$.revision')")+reviewedRouteFence;
const reviewedRouteFootGuard=atFoot.replace('p.revision=?2',"p.revision=json_extract(?2,'$.revision')")+reviewedRouteFence;
const current=`SELECT revision,seq,state_json FROM world63_map_journeys_v1 WHERE scope=?1`;
// An old request can never recreate a missing row at an arbitrary sequence
// or replace an existing journey using a different map or life. RETURNING
// distinguishes a successful commit from a stale read or race.
const insert=`INSERT INTO world63_map_journeys_v1(scope,revision,seq,state_json)
 SELECT ?9,?10,1,?11 WHERE EXISTS(${ownerGuard})
 ON CONFLICT(scope) DO NOTHING RETURNING seq`;
const update=`UPDATE world63_map_journeys_v1 SET seq=seq+1,state_json=?11
 WHERE scope=?9 AND revision=?10 AND seq=?12 AND EXISTS(${ownerGuard}) RETURNING seq`;
const readGuard=`SELECT seq FROM world63_map_journeys_v1 WHERE scope=?9 AND revision=?10
 AND seq=?11 AND EXISTS(${ownerGuard})`;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const parse=s=>s===null?null:JSON.parse(s);
const check=v=>{if(!v)throw Error('unavailable scene owner')};

export async function lifeScope(user,subject){
 const {epochId,epochAt,cid,generation}=subject;
 const key=new TextEncoder().encode(JSON.stringify(['world63-map-life-v1',epochId,epochAt,user,cid,generation]));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',key)),b=>b.toString(16).padStart(2,'0')).join('');
}
function residence(row) {
 // Birth and last presence are navigation anchors only. They are not a
 // grant of access, and an expired lease cannot reopen an apartment.
 const title=parse(row.title),lease=parse(row.lease);
 if(title&&lease?.until>row.tick)return null;
 const valid=housingAccess({homeTitle:title,homeRevision:row.homeRevision,lease});
 if(!valid||!title&&(!nat(valid.until)||valid.until<=row.tick))return null;
 const {home,door,room,floor}=valid;
 if(typeof door!=='string'||!nat(floor)||floor<1||typeof room!=='string'||home!==door+'#'+room)return null;
 return {home,door,room,floor,expires:title?null:valid.until};
}
function visible(token,lot) {
 if(!token||lot.id!==token.door||lot.spec.kind!=='housing'||token.floor>lot.spec.levels)return [];
 return housingSlots(lot.spec,token.floor).some(u=>u.room===token.room)?[token.room]:[];
}
// Pure classification of ORIGINAL server-validated before/after states.
// This is not a new transport entitlement. A saved station visit, legal
// paid or unpaid trip, or original legacy continuation remains its existing
// owner's responsibility, including board/wait/transfer/final acknowledgement.
// The additional predicate covers only a NEW top-level route authorization,
// a new guide, or an idle route-triggered child activation.
function reviewedRouteMutationKind({action,transport,prior,next,branchMigrating,ordinary,parkArrival,originalRecovery,legacy,occupied}){
 if(!next||ordinary||parkArrival||originalRecovery||action==='pose')return null;
 if(action==='guide'){
  if(next.guide===null)return null; // cancel remains the original route owner
  if(typeof next.guide==='string'&&next.guide.length&&next.guide!==prior?.guide)return 'new-guide';
 }
 const held=x=>!!(x?.transit?.saved||x?.air?.trip||x?.link?.trip);
 if(!(action==='guide'||transport)||legacy||occupied||held(prior))return null;
 const from=prior?.ground?.pose,to=next.ground?.pose;
 if(from&&from.seq!==to?.seq)return null;
 if(transport&&held(next))return 'new-transport';
 if(branchMigrating)return 'idle-route-activation';
 return null;
}
// The caller is createReviewedMapAssets, which authenticated the request
// with the original World63 entry and verified the active release digest.
export function liveActor({view,original,readClock,activeRelease,redirects,onJourneyHold,reviewedRouteLease=null,readReviewedRouteLease=null}){
 const normal=journeyRevision(view,ownerGuard,onJourneyHold,original);
 const parkGuard=ownerGuard+originalParkStillCurrent;
 const parked=normal&&journeyRevision(view,parkGuard,onJourneyHold,original);
 const walking=normal&&journeyRevision(view,atFoot,onJourneyHold,original);
 const ordinary=normal&&journeyRevision(view,ordinaryFootGuard,onJourneyHold,original);
 const initialPresenceOwner=normal&&journeyRevision(view,initialPresenceGuard,onJourneyHold,original,'legacy-presence');
 const initialMotionOwner=normal&&journeyRevision(view,initialMotionGuard,onJourneyHold,original,'formal-motion');
 const initialBirthOwner=normal&&journeyRevision(view,initialBirthGuard,onJourneyHold,original,'enrolled-birth');
 const nativePositionOwner=normal&&journeyRevision(view,nativePositionGuard,onJourneyHold,original);
 const arrivedGuard=atFoot+latestOriginalArrivalGuard;
 const arrived=normal&&journeyRevision(view,arrivedGuard,onJourneyHold,original);
 const routeFingerprint=reviewedRetentionLeaseFingerprint(reviewedRouteLease);
 const configuredReviewed=configuredRetentionManifest();
 // A reviewed geometry cannot reach the native actor with a missing
 // branded lease. This is a construction/activation gate, not a save gate.
 check(!configuredReviewed||!sameRecord(configuredReviewed.pin,view.pin)||
   routeFingerprint&&reviewedNativeRouteWitness(reviewedRouteLease)&&typeof readReviewedRouteLease==='function');
 // Ordinary and parking paths never invoke this lease reader or its SQL.
 const reviewedRouteNormal=routeFingerprint&&normal&&journeyRevision(view,reviewedRouteOwnerGuard,onJourneyHold,original);
 const reviewedRouteWalking=routeFingerprint&&normal&&journeyRevision(view,reviewedRouteFootGuard,onJourneyHold,original);
 return async function openActor(env,context){
  const {user,pin,bundleDigest,releaseDigest}=context,db=env.XILE_DB;
  check(user&&sameRecord(view.pin,pin)&&activeRelease()===releaseDigest);
  const building=context.action==='pose'?context.buildingStep:null;
  const ordinaryIntent=context.action==='pose'&&(context.ordinaryFootCandidate===true||
    ['enter','exit','level'].includes(building?.kind));
  const [row,clock]=await Promise.all([db.prepare(ordinaryIntent?movementActorSQL:actorSQL).bind(user).first(),readClock(env)]);
  check(row&&typeof row.cid==='string'&&row.cid&&nat(row.generation)&&row.generation>0&&
   nat(row.revision)&&nat(row.tick)&&nat(row.epochAt)&&nat(row.worldMs)&&row.worldMs>=row.epochAt&&
   readPublicClock(clock)?.epoch===railMotionProtocol&&clock.worldMs>=row.worldMs);
  const {epochId,epochAt,cid,generation}=row;
  // The authenticated browser already checks this public identity receipt.
  // Keep its exact encoding. The private storage key additionally binds CID.
  const subject={epochId,epochAt,cid,generation},key=await lifeScope(user,subject);
  const scope=await world63VisualReturnScope(db,user,{generation},{request_id:epochId,world_ms:epochAt});
  check(scope);
  const legacy=legacyLinkOwner(row);
  const rights={branch:row.branch,assigned:!!row.assigned,work:row.work==null?null:String(row.work),
   vehicle:!!row.vehicle,tramDelayUntil:JSON.parse(row.tramDelayUntil??'[]')};
  const transport=['air','link','metro'].includes(context.action)&&!rights.vehicle;
  const revised=transport?walking:normal;
  const branch=revised?await revised({db,key,subject,vehicle:row.vehicle}):null;
  const saved=branch?null:await db.prepare(current).bind(key).first();
  const version=branch?.version??saved?.seq??0;
  const data=branch?branch.data:saved?parse(saved.state_json):null;
  check(!saved||saved.revision===pin.revision&&data?.scope===key&&sameRecord(data.pin,pin));
  const record=data?{...data,scope,subject}:null;
  // The life key already binds the current subject. Do not duplicate
  // personal identifiers inside flight progress in the database.
  if(record?.air)record.air={...record.air,scope,subject};
  if(record&&!row.occupied&&!row.vehicle&&['pose','link'].includes(context.action)&&!branch?.migrate){
   const unclaimed=await readUnclaimedLegacyArrival({db,user,subject,scope,clock,worldVersion:row.worldVersion,
    legacy,record,view,original,pin});
   if(unclaimed)legacy.unclaimedArrival=unclaimed;
  }
  const coastPilot=(context.action==='link'||context.action==='pose'&&record?.link?.trip?.siteId?.startsWith('coast-ferry:'))&&await hasCoastPilot(env,user,clock);
  const commerce=transport&&row.commerce?await openCommerce({db,key,user,subject,clock,record,
   action:context.action,version,rights,ground:record?.ground?.pose}):null;
  const claim=residence(row);
  const visibleUnits=lot=>visible(claim,lot);
  const birth=parse(row.birth);
  const ownerArgs=[user,row.revision,epochId,epochAt,cid,generation,claim?.expires??null,row.worldMs];
  const firstRead=!record&&context.initialPositionRead===true&&!legacy.active&&!legacy.unclaimedArrival&&!row.occupied&&!row.vehicle;
  let formalMotion=null;
  if(firstRead&&[row.mx,row.my,row.since].every(Number.isSafeInteger)&&row.since>0&&row.since>=(row.seen??0)){
   const witness=await db.prepare(readInitialMotion).bind(...ownerArgs,row.mx,row.my,row.since,
    row.room??null,row.x??null,row.y??null,row.vehicle??null,row.seen??null).first();
   if(typeof witness?.proof==='string')formalMotion=witness.proof;
  }
  // Only a second child with both original generations absent may
  // consult the original enrolled-birth owner. No ongoing save queries it.
  let birthProof=null;
  if(branch?.requiresOriginalFirst&&firstRead&&generation===1&&row.room==null&&row.since==null&&
    typeof birth?.registration==='string'){
   const witness=await db.prepare(readInitialBirth).bind(...ownerArgs).first();
   if(typeof witness?.proof==='string')birthProof=witness.proof;
  }
  const initial=record?{}:await projectEntry({row,claim,birth,view,original,redirects,
   allowOriginalPresence:firstRead&&generation===1,allowOriginalMotion:firstRead,formalMotion,birthProof});
  // Unknown original source is not a first location. Do not present an
  // invented birth/residence/door before the owner accepts the exact CAS.
  if(branch?.requiresOriginalFirst&&!initial.initialPresence)check(false);
  const args=[...ownerArgs,key,pin.revision];
  // Only an internal original parking issuer receives this function. Prepare a
  // statement, never execute it here. Original map subject/parent/head/clock
  // and geometry remain the owners of the foot pose.
  async function stageParkFoot(endpoint,nativeClock,roadside=false){
   if(!branch||branch.migrate||!record||record.ground?.pose?.scene!=='street'||
    !Array.isArray(endpoint)||endpoint.length!==2||!endpoint.every(Number.isSafeInteger)||
    nativeClock?.protocol!==clock.protocol||nativeClock.revision!==clock.revision||nativeClock.rate!==clock.rate||
    nativeClock.paused!==false||clock.paused||!nat(nativeClock.motionMs)||!nat(nativeClock.worldMs)||
    nativeClock.motionMs>clock.motionMs||nativeClock.worldMs>clock.worldMs||nativeClock.worldMs<epochAt||activeRelease()!==releaseDigest||
    row.occupied||legacy.active||legacy.unclaimedArrival||record.transit?.saved||record.air?.trip||record.link?.trip)return null;
   const pose=createPoseHost({pin,view,original,clock:()=>nativeClock,resumeOnly:true,validScope:s=>s===scope});
   const from=await pose.restore(scope,record.ground);
   if(!sameRecord(from,record.ground.pose))return null;
   const move=await pose.handoff(scope,from.seq,endpoint,roadside),ground=pose.checkpoint(scope);
   if(move?.ok!==true||ground?.pose?.seq!==from.seq+1||ground.pose.scene!=='street'||!sameRecord(ground.pose.point,endpoint))return null;
   if(activeRelease()!==releaseDigest)return null;
   let statement=null;
   const staged=await branch.finish(ownerArgs,{...branch.data,ground},q=>{statement=q;return true});
   return staged===true&&statement?{statement,ground,version:version+1}:null;
  }
  async function stageNativePositionFoot(proof){
   if(!record||branch?.migrate||row.vehicle||row.occupied||legacy.active||legacy.unclaimedArrival||
    record.transit?.saved||record.air?.trip||record.link?.trip||record.ground?.pose?.scene!=='street'||
    proof?.key!==(branch?.key??key)||proof.cid!==cid||proof.generation!==generation||proof.epochId!==epochId||
    proof.epochAt!==epochAt||proof.pin!==pin.manifestDigest||proof.version!==version||
    proof.seq!==record.ground.pose.seq||!sameRecord(proof.origin,record.ground.pose.point)||
    !Array.isArray(proof.point)||proof.point.length!==2||!proof.point.every(Number.isSafeInteger)||
    !nat(proof.expires)||proof.expires<Date.now()||clock.paused||activeRelease()!==releaseDigest)return null;
   const host=createPoseHost({pin,view,original,clock:()=>clock,resumeOnly:true,validScope:s=>s===scope});
   const from=await host.restore(scope,record.ground);
   if(!sameRecord(from,record.ground.pose))return null;
   const result=await host.observedNativePosition(scope,from.seq,proof.point),ground=host.checkpoint(scope);
   if(!result.ok||ground?.pose?.seq!==from.seq+1||!sameRecord(ground.pose.point,proof.point)||activeRelease()!==releaseDigest)return null;
   const a=[user,JSON.stringify({revision:row.revision,proof:JSON.stringify(proof),title:proof.title}),...ownerArgs.slice(2)];
   if(branch){
    const exact=await nativePositionOwner({db,key,subject,vehicle:row.vehicle});
    if(exact.migrate||exact.version!==version||!sameRecord(exact.data,branch.data))return null;
    let statement=null;
    const staged=await exact.finish(a,{...branch.data,ground},q=>{statement=q;return true});
    return staged===true&&statement?{statement,version:version+1}:null;
   }
   const {subject:who,...journey}=record;
   const json=JSON.stringify({...journey,ground,scope:key});check(json.length<=65536);
   const statement=db.prepare(update.replace(ownerGuard,nativePositionGuard)).bind(...a,key,pin.revision,json,version);
   return {statement,version:version+1};
  }
  let currentPark=null;
  const canCheckPark=!!(row.mapParkReceipt&&record?.ground?.pose?.scene==='street'&&
   row.mapParkSeq===record.ground.pose.seq&&!row.occupied&&!legacy.active&&!legacy.unclaimedArrival&&
   !record?.transit?.saved&&!record?.air?.trip&&!record?.link?.trip);
  return {canCheckPark,
   // Only server-side code called by the existing registered-car owner can see this.
   parkingCheckpoint(){return !record||branch?.migrate||row.occupied||legacy.active||legacy.unclaimedArrival?null:{key:branch?.key??key,scope,subject,version,pin,record,stageParkFoot,stageNativePositionFoot}},
   async readArrival(ground){
    if(!canCheckPark||!sameRecord(ground,record.ground.pose))return null;
    currentPark=await readParkMapArrival(db,{user,scope,...subject,revision:row.revision},ground,clock);
    return currentPark;
   },verified:true,user,scope,pin,bundleDigest,releaseDigest,subject,version,record,clock,worldVersion:row.worldVersion,visibleUnits,...initial,
   mobility:{tick:row.tick,rights,legacy,coastPilot,occupied:!!row.occupied,tickets:commerce?.tickets??travelOffers(),
    commerce,airServices:commerce?.airServices},
   async destinationKey(term){
    const q=term.trim().toLowerCase();
    if(['我的家','回家','我的住宅'].includes(q)){
     if(claim&&view.districtFor(claim.door))return claim.door;
     return await resolveBirth(view,birth,redirects)??term;
    }
    if(['出生地','出生住宅','我的出生住宅','出生门牌',birth?.door].includes(q))
     return await resolveBirth(view,birth,redirects)??term;
    if(q===row.room?.split(':')[0]&&!view.districtFor(q)&&formerStreet(q)){
     return (await projectEntry({row:{room:row.room},birth,claim,view,original,redirects})).initialDoor;
    }
    return term;
   },
   async finish(change){
    if(change.scope!==scope||change.context!==context||change.version!==version||
      change.context.releaseDigest!==activeRelease())return false;
    const consume=change.arrival!=null;
    if(consume&&(!currentPark||currentPark.receiptId!==change.arrival||
      change.record?.ground?.pose?.seq!==currentPark.fromSeq+1||change.record.ground.pose.scene!=='street'||
      !sameRecord(change.record.ground.pose.point,currentPark.position)))return false;
    const next=change.record??(branch?.migrate?record:null);
    if(!next){
     if(branch)return branch.finish(ownerArgs,null);
     const q=await db.prepare(readGuard).bind(...args,version).first();
     return q?.seq===version;
    }
    const {subject:who,...journey}=next;
    check(who.cid===cid&&who.generation===generation&&who.epochId===epochId&&who.epochAt===epochAt&&
      journey.scope===scope&&sameRecord(journey.pin,pin));
    if(journey.air){
     const {scope:airScope,subject:airSubject,...flight}=journey.air;
     check(airScope===scope&&sameRecord(airSubject,subject));
     journey.air=flight;
    }
    const recovering=journey.link?.trip?.legacy?.historical===true&&!record?.link?.trip;
    // Native parking arrival and an original rail arrival are independent
    // mutually exclusive authority paths, never one another's receipt.
    if(recovering&&(consume||!legacy.unclaimedArrival||journey.link.trip.legacy.proof!==legacy.unclaimedArrival.proof))return false;
    const post=commerce?.attach(journey);
    // Recheck the marker from createOwnerScene and use the same exact
    // original child/parent CAS. Only monotonic work heartbeat counters
    // are outside this witness. A legacy/new occupation or changed role,
    // transport, parking, residence or any other field still rejects.
    const from=record?.ground?.pose,to=journey.ground?.pose;
    const validBuilding=change.ordinaryBuilding===true&&from&&to&&(
      building?.kind==='enter'&&from.scene==='street'&&to.scene==='indoor'&&to.door===building.door&&to.level===1||
      building?.kind==='exit'&&from.scene==='indoor'&&from.level===1&&to.scene==='street'&&from.district===to.district||
      building?.kind==='level'&&from.scene==='indoor'&&to.scene==='indoor'&&from.door===to.door&&
        from.district===to.district&&from.level!==to.level&&to.level===building.level);
    const stableStep=ordinaryIntent&&record&&!branch?.migrate&&
      !consume&&!recovering&&!commerce&&!row.occupied&&!row.vehicle&&!legacy.active&&!legacy.unclaimedArrival&&
      !canCheckPark&&!record.transit?.saved&&!record.air?.trip&&!record.link?.trip&&
      journey.ground?.pose?.seq===record.ground.pose.seq+1&&
      (change.ordinaryFoot===true&&context.ordinaryFootCandidate===true&&to.scene===from.scene||validBuilding)&&
      typeof row.ordinaryBodyFence==='string'&&row.ordinaryBodyFence.length<=65536;
    const stableArgs=stableStep?[user,JSON.stringify({revision:row.revision,body:row.ordinaryBodyFence}),...ownerArgs.slice(2)]:ownerArgs;
    const firstPresence=version===0&&!record&&!branch?.migrate&&context.initialPositionRead===true&&context.action==='pose'&&
      initial.initialPresence&&to?.scene==='street'&&sameRecord(to.point,initial.initialPresence.point)&&
      !consume&&!recovering&&!commerce&&!row.occupied&&!row.vehicle&&!legacy.active&&!legacy.unclaimedArrival;
    // The first original presence projection is never a new authority for
    // traffic, vehicles or assets. Existing formal position always wins.
    if(initial.initialPresence&&!firstPresence)return false;
    const firstMotion=firstPresence&&Object.hasOwn(initial.initialPresence,'formalMotion');
    const firstBirth=firstPresence&&Object.hasOwn(initial.initialPresence,'birthProof');
    if(firstBirth&&!branch?.requiresOriginalFirst)return false;
    const presenceArgs=firstPresence?[user,JSON.stringify({revision:row.revision,...initial.initialPresence}),...ownerArgs.slice(2)]:ownerArgs;
    // Only new route authorizations enter the extra D1 typed-map fence.
    // Already waiting, paid, riding, transferring, arriving or recovering
    // remains on its actual original owner CAS. Normal position saves,
    // formal initial motion/birth, native/registered parking and legal
    // destination ground acknowledgements never acquire this predicate.
    const routeKind=routeFingerprint?reviewedRouteMutationKind({
      action:context.action,transport,prior:record,next:journey,branchMigrating:branch?.migrate===true,
      ordinary:stableStep||firstPresence,parkArrival:consume,originalRecovery:recovering,
      legacy:!!(legacy.active||legacy.unclaimedArrival),occupied:!!(row.occupied||row.vehicle)
    }):null;
    const reviewedRoute=routeKind!==null;
    let routeArgs=null;
    if(reviewedRoute){
     const fresh=typeof readReviewedRouteLease==='function'?await readReviewedRouteLease(env):null;
     const witness=reviewedNativeRouteWitness(fresh);
     if(!witness||reviewedRetentionLeaseFingerprint(fresh)!==routeFingerprint||
       activeRelease()!==releaseDigest||witness.head.epochId!==epochId||witness.head.epochAt!==epochAt||
       witness.head.mapRevision!==pin.revision||witness.head.manifestHash!==pin.manifestDigest||
       witness.head.bundleHash!==bundleDigest)return false;
     routeArgs=[user,JSON.stringify({revision:row.revision,reviewed:witness}),...ownerArgs.slice(2)];
    }
    if(branch){
     if(reviewedRoute){
      const reopen=transport?reviewedRouteWalking:reviewedRouteNormal;
      if(!reopen)return false;
      const exact=await reopen({db,key,subject,vehicle:row.vehicle});
      if(exact.requiresOriginalFirst||exact.requiresOriginalFirst!==branch.requiresOriginalFirst||
        exact.migrate!==branch.migrate||exact.version!==version||!sameRecord(exact.data,branch.data)||
        activeRelease()!==releaseDigest)return false;
      return exact.finish(routeArgs,journey,post);
     }
     if(firstPresence){
      const exact=await (firstBirth?initialBirthOwner:firstMotion?initialMotionOwner:initialPresenceOwner)({db,key,subject,vehicle:row.vehicle});
      if(exact.migrate||exact.version!==version||!sameRecord(exact.data,branch.data))return false;
      return exact.finish(presenceArgs,journey,post);
     }
     if(stableStep){
      const exact=await ordinary({db,key,subject,vehicle:row.vehicle});
      if(exact.migrate||exact.version!==version||!sameRecord(exact.data,branch.data))return false;
      return exact.finish(stableArgs,journey,post);
     }
     if(!consume&&!recovering)return branch.finish(ownerArgs,journey,post);
     const exact=await (consume?parked:arrived)({db,key,subject,vehicle:row.vehicle});
     if(exact.migrate||exact.version!==version||!sameRecord(exact.data,branch.data))return false;
     return exact.finish(ownerArgs,journey,post);
    }
    const json=JSON.stringify({...journey,scope:key});
    check(json.length<=65536);
    const prepare=sql=>db.prepare(reviewedRoute?sql.replace(ownerGuard,transport?reviewedRouteFootGuard:reviewedRouteOwnerGuard):firstPresence?sql.replace(ownerGuard,firstMotion?initialMotionGuard:initialPresenceGuard):
      stableStep?sql.replace(ownerGuard,ordinaryFootGuard):
      consume?sql.replace(ownerGuard,parkGuard):recovering?sql.replace(ownerGuard,arrivedGuard):transport?sql.replace(ownerGuard,atFoot):sql);
    const commitArgs=reviewedRoute?[...routeArgs,key,pin.revision]:firstPresence?[...presenceArgs,key,pin.revision]:stableStep?[...stableArgs,key,pin.revision]:args;
    const s=version===0?prepare(insert).bind(...commitArgs,json):
     prepare(update).bind(...commitArgs,json,version);
    if(post)return post(s,key,version+1);
    const q=await s.first();
    return q?.seq===version+1;
   }
  };
 };
}
export async function playableAccount(db,user){
 return !!await db.prepare(`SELECT 1 present FROM society_entities p CROSS JOIN society_world w WHERE ${active}`).bind(user).first();
}
