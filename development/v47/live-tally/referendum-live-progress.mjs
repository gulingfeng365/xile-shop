import {publicStationProgress} from './official-station-progress.mjs';
// Official (future-poll namespace only) read route. No writers, synthetic data,
// old-player-poll fallback, raw ballot data, or receipt secrets in the response.
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const H=/^[a-f0-9]{64}$/;
const RULE='xile-next-referendum-equal-v1';
const ISO_MAX=253402271999999;
const CAP=100_000_000;
const SOURCES=['player','political-npc'];
const KEYS=['registered','yes','no','invalid','blank','valid','cast','abstain'];
const numeric=(x,max=ISO_MAX)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const errorToNull=()=>null;
const fields=(xs,fn)=>Object.fromEntries(xs.map(k=>[k,fn(k)]));
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const need=(ok,msg)=>{if(!ok)throw Error('referendum-progress:'+msg);};
const audience=source=>source==='player'?'player':'politicalNpc';

export function newReferendumProgressClock(worldDb) {
 need(typeof worldDb?.prepare==='function','missing-world-store');
 return async()=>{
  const r=await primary(worldDb).prepare('SELECT world_ms,server_ms,rate,revision FROM xile_world_now').first();
  need(r?.rate===50&&numeric(r.world_ms)&&numeric(r.server_ms)&&numeric(r.revision)&&r.revision>0,'clock-not-confirmed');
  return {worldMs:r.world_ms,serverMs:r.server_ms,rate:r.rate,revision:r.revision};
 };
}

const rows=`
 SELECT s.election_id AS id,e.rule,e.start_ms,e.end_ms,e.closed_by_ms,e.chunks,e.player_roll,e.npc_roll,
  (v.election_id IS NOT NULL) AS cancelled,
  COALESCE(
   s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision
   AND s.published_at_game_ms>=a.world_at_anchor AND s.published_at_game_ms<e.start_ms
   AND b.frozen_at_game_ms=s.published_at_game_ms
   AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
   AND a.registry=e.registry AND a.commitment=e.commitment AND a.player_registered=e.player_roll
   AND a.npc_registered=e.npc_roll AND b.player_roll_root=a.player_roll_root AND b.npc_manifest=a.npc_manifest
   AND b.political_population=a.political_population AND b.npc_plan_json=a.npc_plan_json
   AND e.chunks=json_array_length(b.npc_plan_json),0) AS official_basis
 FROM xile_ref_publication_seal s
 LEFT JOIN xile_ref_publication_approval a USING(election_id)
 LEFT JOIN xile_ref_publication_revoked v USING(election_id)
 LEFT JOIN xile_ref_basis b USING(election_id)
 LEFT JOIN xile_new_referendum e ON e.id=s.election_id
 WHERE s.election_id=?1`;
// Pre-close status uses only this statement. Direction/proof tables aren't read.
const METADATA=rows;
// Near-live count uses only immutable trusted-ingest receipts, never bare
// prototype progress rows. Keys are pinned and historical signing validity is
// checked. This is NOT fresh signature certification of each poll refresh;
// the separately approved certificate reader provides the official outcome.
const AGGREGATE=`WITH
 metadata AS MATERIALIZED (${rows}),
 visible AS MATERIALIZED (
   SELECT m.*,b.npc_plan_json AS plan FROM metadata m JOIN xile_ref_basis b ON b.election_id=m.id
   WHERE m.official_basis=1 AND m.cancelled=0 AND m.end_ms<=?2 AND m.closed_by_ms>=m.end_ms
     AND m.closed_by_ms<=?2
 ),
 trusted AS MATERIALIZED (
  SELECT json_extract(j.value,'$.keyId') key_id,json_extract(j.value,'$.source') source,
   json_extract(j.value,'$.publicKey') public_key FROM json_each(?4) j
 ),
 accepted AS MATERIALIZED(
  SELECT g.source,g.part,g.registered,g.yes,g.no,g.invalid,g.blank
  FROM visible v JOIN xile_new_referendum_progress g ON g.election_id=v.id
  JOIN xile_ref_receipt_proof p ON p.election_id=g.election_id AND p.source=g.source AND p.part=g.part AND p.progress_digest=g.digest
  JOIN xile_ref_signer k ON k.key_id=p.signer_key_id AND k.signer_scope=p.source AND k.algorithm='Ed25519'
  JOIN trusted t ON t.key_id=k.key_id AND t.public_key=k.public_key AND t.source=k.signer_scope
  LEFT JOIN xile_ref_signer_revocation r ON r.key_id=k.key_id
  WHERE g.counted_ms BETWEEN v.closed_by_ms AND ?2
   AND p.verified_at_utc_ms>=k.not_before_utc_ms AND p.verified_at_utc_ms<k.not_after_utc_ms
   AND p.verified_at_utc_ms<=?3 AND (r.revoked_at_utc_ms IS NULL OR p.verified_at_utc_ms<r.revoked_at_utc_ms)
   AND typeof(g.registered)='integer' AND typeof(g.yes)='integer' AND typeof(g.no)='integer'
   AND typeof(g.invalid)='integer' AND typeof(g.blank)='integer'
   AND g.registered>=g.yes+g.no+g.invalid+g.blank
   AND ((g.source='player' AND g.part=0 AND g.registered=v.player_roll)
     OR (g.source='political-npc' AND typeof(g.part)='integer' AND g.part>=0 AND g.part<v.chunks
       AND g.registered IS json_extract(v.plan,'$['||g.part||'].registered')))
 ),
 by_source AS (
  SELECT source,COUNT(*) AS parts,SUM(registered) AS registered,SUM(yes) AS yes,
   SUM(no) AS no,SUM(invalid) AS invalid,SUM(blank) AS blank FROM accepted GROUP BY source
 )
 SELECT v.id,v.chunks,v.player_roll,v.npc_roll,v.start_ms,v.end_ms,v.closed_by_ms,
  (SELECT json_group_array(json_object('source',source,'parts',parts,'registered',registered,'yes',yes,'no',no,
    'invalid',invalid,'blank',blank)) FROM by_source) AS groups_json
 FROM visible v`;

function facts(m,id) {
 need(m.id===id&&m.official_basis===1&&[0,1].includes(m.cancelled)&&m.rule===RULE
  &&numeric(m.start_ms)&&numeric(m.end_ms)&&m.start_ms<m.end_ms
  &&numeric(m.player_roll,CAP)&&numeric(m.npc_roll,CAP)&&numeric(m.chunks,10_000)&&m.chunks>0
  &&(m.closed_by_ms===null||(numeric(m.closed_by_ms)&&m.closed_by_ms>=m.end_ms)),'official-basis-mismatch');
}
function nullGroups(phase='unavailable',id=null) {
 return {id,source:'official',phase,available:false,asOfGameMs:null,opensAt:null,closesAt:null,closedAt:null,
  player:null,politicalNpc:null,combined:null,certificationVerified:false,outcome:null,refreshAfterMs:null};
}
function group(total,plannedParts,row) {
 const head={registered:total,plannedParts};
 if(!row)return {...head,postedParts:0,remainingParts:plannedParts,coveredRegistered:null,remainingRegistered:total,
  cast:null,valid:null,yes:null,no:null,invalid:null,blank:null,abstain:null};
 need(numeric(row.parts,plannedParts)&&row.parts>0&&['registered','yes','no','invalid','blank'].every(k=>numeric(row[k],CAP))
  &&row.registered<=total,'group-exceeds-frozen-roll');
 const {registered:coveredRegistered,yes,no,invalid,blank}=row,valid=yes+no,cast=valid+invalid+blank;
 need(numeric(cast,coveredRegistered),'invalid-group-arithmetic');
 need(row.parts<plannedParts||coveredRegistered===total,'incomplete-frozen-roll');
 return {...head,postedParts:row.parts,remainingParts:plannedParts-row.parts,coveredRegistered,
  remainingRegistered:total-coveredRegistered,cast,valid,yes,no,invalid,blank,abstain:coveredRegistered-cast};
}
function afterClose(data,m,id) {
 need(data?.id===id&&['start_ms','end_ms','closed_by_ms','chunks','player_roll','npc_roll'].every(k=>data[k]===m[k]),'read-snapshot-changed');
 const found=JSON.parse(data.groups_json);
 need(Array.isArray(found)&&found.length<=2,'invalid-group-number');
 const groups=new Map();
 for(const f of found) {
  need(SOURCES.includes(f?.source)&&!groups.has(f.source),'invalid-proof-group');
  groups.set(f.source,f);
 }
 const player=group(m.player_roll,1,groups.get('player'));
 const politicalNpc=group(m.npc_roll,m.chunks,groups.get('political-npc'));
 const complete=player.remainingParts===0&&politicalNpc.remainingParts===0;
 const combined=complete?fields(KEYS,k=>player[k]+politicalNpc[k]):null;
 return {player,politicalNpc,combined,complete};
}
const result=v=>v.valid===0?'no-valid-ballots':v.yes>v.no?'pass':'does-not-pass';
function sameCertificate(cert,c,m,id,world) {
 return cert?.id===id&&cert.rule===RULE&&cert.state==='certified'&&cert.closedAt===m.closed_by_ms
  &&numeric(cert.certifiedAt,world)&&cert.certifiedAt>=m.closed_by_ms
  &&['player','politicalNpc','combined'].every(src=>KEYS.every(k=>cert[src]?.[k]===c[src][k]))
  &&cert.outcome===result(c.combined);
}

export function newOfficialReferendumProgress({electionDb,readClock,receiptKeys,certificateReader}={}) {
 need(typeof electionDb?.prepare==='function'&&typeof readClock==='function'
  &&Array.isArray(receiptKeys)&&receiptKeys.length>=2&&receiptKeys.length<=32,'missing-trusted-readers');
 const ids=new Set(),pubs=new Set(),kinds=new Set();
 const keys=receiptKeys.map(v=>{
   need(typeof v?.keyId==='string'&&ID.test(v.keyId)&&typeof v.publicKey==='string'&&H.test(v.publicKey)
    &&SOURCES.includes(v.source)&&!ids.has(v.keyId)&&!pubs.has(v.publicKey),'invalid-receipt-pins');
   ids.add(v.keyId);pubs.add(v.publicKey);kinds.add(v.source);
   return {keyId:v.keyId,source:v.source,publicKey:v.publicKey};
 });
 need(kinds.size===2,'both-verified-source-pins-required');
 need(certificateReader===undefined||typeof certificateReader?.read==='function','invalid-certificate-reader');
 const pins=JSON.stringify(keys);
 return Object.freeze({async read(id){
   need(typeof id==='string'&&ID.test(id),'invalid-id');
   try{
    const time=await readClock();
    need(time?.rate===50&&numeric(time.worldMs)&&numeric(time.serverMs),'unverified-world-clock');
    const d=primary(electionDb);
    const m=await d.prepare(METADATA).bind(id).first();
    if(!m)return null;
    facts(m,id);
    const {worldMs,serverMs}=time;
    const base={id,source:'official',available:true,asOfGameMs:worldMs,opensAt:m.start_ms,closesAt:m.end_ms,closedAt:null,
      player:group(m.player_roll,1,null),politicalNpc:group(m.npc_roll,m.chunks,null),combined:null,
      certificationVerified:false,outcome:null,refreshAfterMs:15_000};
    if(m.cancelled===1)return {...base,phase:'cancelled',player:null,politicalNpc:null,refreshAfterMs:null};
    if(worldMs<m.start_ms)return {...base,phase:'scheduled'};
    if(worldMs<m.end_ms)return {...base,phase:'open'};
    if(m.closed_by_ms===null||m.closed_by_ms>worldMs)return {...base,phase:'awaiting-close'};
    const aggregate=await d.prepare(AGGREGATE).bind(id,worldMs,serverMs,pins).first();
    const {complete,...tallies}=afterClose(aggregate,m,id);
    const snapshot={...base,closedAt:m.closed_by_ms,...tallies,refreshAfterMs:5_000,phase:complete?'counted-awaiting-certification':'counting'};
    if(!complete||!certificateReader)return snapshot;
    const cert=await Promise.resolve().then(()=>certificateReader.read(id)).catch(errorToNull);
    if(!sameCertificate(cert,tallies,m,id,worldMs))return snapshot;
    return {...snapshot,phase:'certified',certificationVerified:true,outcome:cert.outcome,refreshAfterMs:null};
   }catch{return nullGroups('unavailable',id);}
 }});
}

export function buildReferendumProgressHttp({origin,progress,stationProgress}={}) {
 need(typeof origin==='string'&&new URL(origin).origin===origin&&origin.startsWith('https://')
  &&typeof progress?.read==='function'&&(stationProgress===undefined||typeof stationProgress==='function'),'missing-http-bindings');
 const path=/^\/api\/governance\/referendums\/([A-Za-z0-9][A-Za-z0-9._-]{0,79})\/progress$/;
 function response(body,status,extra={}) {
  return Response.json(body,{status,headers:{'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff',...extra}});
 }
 const groupKeys=['registered',...KEYS.slice(1)];
 const phaseSet=new Set(['scheduled','open','awaiting-close','counting','counted-awaiting-certification','certified','cancelled','unavailable']);
 return async request=>{
   const u=new URL(request.url),m=path.exec(u.pathname);
   if(!m)return null;
   if(u.origin!==origin||u.search)return response(nullGroups('not-found'),404);
   if(request.method!=='GET')return response(nullGroups('method-not-allowed'),405,{Allow:'GET'});
   try {
    const x=await progress.read(m[1]);
    if(x===null)return response(nullGroups('not-found'),404);
    if(!x||x.id!==m[1]||x.source!=='official'||!phaseSet.has(x.phase))return response(nullGroups(),503);
    if(x.phase==='unavailable'||x.available!==true)return response(nullGroups('unavailable',m[1]),503);
    // Explicitly select all public keys again; do not forward entire service
    // objects or mistaken directional counts from a different provider.
    const post=['counting','counted-awaiting-certification','certified'].includes(x.phase);
    const finite=(v,cap=ISO_MAX)=>numeric(v,cap)?v:null;
    const clean=v=>v&&typeof v==='object'?fields(groupKeys,k=>!post&&KEYS.slice(1).includes(k)?null:finite(v[k],CAP)):null;
    const combined=post&&x.combined&&KEYS.every(k=>numeric(x.combined[k],2*CAP))?fields(KEYS,k=>x.combined[k]):null;
    const certified=x.phase==='certified'&&x.certificationVerified===true&&combined&&x.outcome===result(combined);
    if(x.phase==='certified'&&!certified)return response(nullGroups('unavailable',m[1]),503);
    let stations=null;
    if(stationProgress&&x.phase!=='cancelled')try{
      stations=publicStationProgress(await stationProgress({id:x.id,phase:x.phase,closedAt:x.closedAt,asOfGameMs:x.asOfGameMs,
        playerRegistered:x.player?.registered,politicalNpcRegistered:x.politicalNpc?.registered}),x.phase);
    }catch{/* Station evidence unavailable: leave it null; never substitute shard counters. */}
    return response({stations,id:x.id,source:'official',phase:x.phase,available:true,asOfGameMs:finite(x.asOfGameMs),opensAt:finite(x.opensAt),closesAt:finite(x.closesAt),
      closedAt:post?finite(x.closedAt):null,player:x.phase==='cancelled'?null:clean(x.player),politicalNpc:x.phase==='cancelled'?null:clean(x.politicalNpc),
      combined,certificationVerified:!!certified,
      outcome:certified?x.outcome:null,refreshAfterMs:finite(x.refreshAfterMs,60_000)},200);
   }catch{return response(nullGroups('unavailable',m[1]),503);}
 };
}
