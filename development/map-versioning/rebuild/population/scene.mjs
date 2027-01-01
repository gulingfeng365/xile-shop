// Read-only authenticated adapter. Read both ends through the active owner.
// Never call finish(), which can initialize or migrate a journey even on a
// pose read. Neither a viewport, actor nor an ordinal is accepted as input.
import {populationIndexInfo} from '../../../society/world63-pop-generated-index.mjs';
import {ANON_STREET_CAPS as caps,anonymousCurrentStreetAuthority as authority,
 createCurrentAnonymousStreetReader,streetRosterOrigin,readAnonymousStreetOrdinalCandidates,
 filterMaterializedAnonymousStreet} from '../../../society/world63-current-anonymous-street-reader.mjs';
import {streetGeometry} from './geometry.mjs';
import {isRetailStore,serviceFloor} from '../../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../../site/city2d-rebuild-physics.js';

const cities=new Map(populationIndexInfo().districts.map(r=>[r.district,r.city]));
const modeOK=m=>m==='historical-v1'||m==='live-v1';
const canRead=env=>env.WORLD63_ANONYMOUS_STREET_PROJECTION==='owner-approved-read-v1'&&
 env.WORLD63_CURRENT_ACTIVITY_SCENE_READ==='owner-approved-read-v1'&&
 env.WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT==='wide-v1'&&!!env.XILE_CURRENT_LIFE_R2?.get&&
 !!env.WORLD63_NATIONAL_LIFE_INPUTS?.get;
const sameLife=(a,b)=>a.scope===b.scope&&['cid','generation','epochId','epochAt'].every(k=>a.subject[k]===b.subject[k]);
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=420;
const denied=reason=>({ok:false,reason,modelOnly:true,formalPresence:false,formalWrites:0,plans:[]});
async function observe(actor,context,view,mode){
 const p=actor?.record?.ground?.pose,r=actor?.record;
 if(actor?.verified!==true||actor.scope!==context.ownerScope||!p||!['street','indoor'].includes(p.scene)||
    actor.version<1||actor.mobility?.legacy?.active||actor.mobility?.rights?.vehicle||
    r.transit?.saved||r.air?.trip||r.link?.trip||r.scope!==actor.scope||
    !r.subject||!['cid','generation','epochId','epochAt'].every(k=>r.subject[k]===actor.subject[k])||
    r.pin?.manifestDigest!==view.pin.manifestDigest||p.pin?.manifestDigest!==view.pin.manifestDigest||
    !cities.has(p.district)||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite))return null;
 const city=cities.get(p.district);
 if(p.scene==='street')return p.district===view.districtAt(...p.point)?{room:'street',district:p.district,city,position:p.point.slice(),surface:'street'}:null;
 // An authenticated current ground-floor retail visit is the ONLY indoor
 // observation scope. Never accept an arbitrary door or expose room coords.
 if(mode!=='live-v1'||p.level!==1||typeof p.door!=='string')return null;
 const lot=await view.locate(p.door,view.pin);
 if(lot?.id!==p.door||lot.district!==p.district||!isRetailStore(lot.spec)||p.district!==view.districtAt(...lot.point)||
    !floorClear(lot.spec,serviceFloor(lot.spec,1),p.point))return null;
 // Use the measured public entrance for the anonymous street geometry
 // reader. This is a search anchor, NOT the authenticated actor's position.
 return {room:'street',district:p.district,city,position:lot.point.slice(),surface:'retail-floor',venue:lot.id};
 
}
export async function readStreetProjection({env,context,body,owner,view,original,recheck}){
 if(['register-v1','register-driver-v1'].includes(body?.mode)&&Object.keys(body).length===1&&canRead(env))
  return readStreetRoster({env,context,owner,view,recheck,driving:body.mode==='register-driver-v1'});
 if(!modeOK(body?.mode)||Object.keys(body).length!==1||!canRead(env))return denied('not-enabled');
 const enabled=()=>canRead(env),observer=await observe(owner,context,view,body.mode);
 if(!observer)return denied('street-required');
 const {mode}=body,{district,position}=observer,pin=view.pin;
 const topologyRevision=parseInt(pin.manifestDigest.slice(0,13),16);
 const {epochId,epochAt}=owner.subject,scope={epochId,epochAt,district,topologyRevision,
   worldVersion:owner.worldVersion,worldMs:owner.clock.worldMs};
 const deadline=Date.now()+5500;
 const current=await view.district(district,pin);
 const geometry=streetGeometry(current,position,original,{nearOriginRecovery:mode==='live-v1'&&observer.surface==='street'});
 const reader=createCurrentAnonymousStreetReader({archive:env.XILE_CURRENT_LIFE_R2,input:env.WORLD63_NATIONAL_LIFE_INPUTS,enabled,includeRetailWindows:observer.surface==='retail-floor',enableVerifiedRouteSegments:true,includeVerifiedShopReturn:observer.surface==='street'&&mode==='live-v1',prefetchVerifiedShopReturn:observer.surface==='street'&&mode==='live-v1',prefetchVerifiedShopArrival:observer.surface==='retail-floor'&&mode==='live-v1'});
 let timer,scene;
 try{
  scene=await Promise.race([reader.read({scope,mode,observer,geometry,deadline},authority),
   new Promise(r=>{timer=setTimeout(()=>r(null),Math.max(0,deadline-Date.now()))})]);
 }finally{clearTimeout(timer)}
 if(!scene)return denied('projection-timeout');
 const ordinals=readAnonymousStreetOrdinalCandidates(scene,authority);
 if(!ordinals||ordinals.length>caps.plans)return denied('unverified');
 let omit=[];
 if(ordinals.length){
  const sql='SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal IN ('+
   ordinals.map(()=>'?').join(',')+')';
  const rows=await env.XILE_DB.prepare(sql).bind(epochId,epochAt,...ordinals).all();
  if(!Array.isArray(rows?.results)||rows.success===false)return denied('unverified');
  omit=rows.results.map(r=>r.ordinal);
 }
 const publicScene=filterMaterializedAnonymousStreet(scene,omit,authority);
 const latest=await recheck(),last=await observe(latest,context,view,mode);
 if(!publicScene||!last||!sameLife(owner,latest)||last.district!==district||last.surface!==observer.surface||last.venue!==observer.venue||!near(last.position,position)||
    latest.worldVersion<scope.worldVersion||latest.version<owner.version||latest.clock.worldMs<scope.worldMs||
    latest.releaseDigest!==owner.releaseDigest||view.pin.manifestDigest!==pin.manifestDigest||!enabled())
  return denied('viewer-changed');
 const {worldMs,rate,paused}=latest.clock;
 const reply={...publicScene,ok:true,viewerScope:latest.scope,pin,worldMs,rate,paused,viewport:position,
  surface:observer.surface,...(observer.venue?{venue:observer.venue}:{})};
 if(observer.surface==='retail-floor'){
  reply.retailStays=(publicScene.retailStays??[]).filter(p=>p.venue===observer.venue);
  reply.plans=publicScene.plans.filter(p=>p.intent==='shopping'&&p.destination?.venue===observer.venue&&p.retailWindow);
 }else delete reply.retailStays;
 if(publicScene.available){
  reply.lagWorldMs=worldMs-publicScene.sealAsOfWorldMs;
  if(mode==='live-v1'&&reply.lagWorldMs>caps.liveLagMs)
   return {...reply,available:false,reason:'sealed-model-stale',plans:[],retailStays:[]};
  if(observer.surface==='retail-floor'){
   const inside=p=>worldMs>=p.retailWindow.enteredWorldMs&&worldMs<p.retailWindow.leftWorldMs;
   reply.retailStays=reply.retailStays.filter(inside);
   const hasCurrent=reply.retailStays.length>0||reply.plans.some(inside);
   // An original pre-arrival packet is a cache only. Do not present a
   // pre-arrival model if all its currently verified floor companions
   // failed materialization or elapsed checks at the owner recheck.
   reply.plans=reply.plans.filter(p=>inside(p)||hasCurrent&&p.retailPrefetchProof==='sealed-shop-phase1-arrival-v1'&&
    p.direction==='outbound'&&p.intent==='shopping'&&worldMs<p.retailWindow.enteredWorldMs&&
    p.endWorldMs===p.retailWindow.enteredWorldMs&&p.endWorldMs-publicScene.sealAsOfWorldMs<=caps.liveLagMs);
   reply.reason=hasCurrent?'verified-model-retail-window':'no-verified-model-retail-window';
  }else{
   // Only the already validated adjacent shop return may be sent
   // ahead of its real start. The client samples no street position until
   // then; existing 5-minute freshness and owner/materialization checks
   // remain authoritative. This does not create an on-street actor.
   reply.plans=reply.plans.filter(p=>mode==='historical-v1'||worldMs<p.endWorldMs&&
    (worldMs>=p.startWorldMs||p.transitionProof==='sealed-shop-phase10-return-v1'&&
     p.startWorldMs-publicScene.sealAsOfWorldMs<=caps.liveLagMs));
   if(!reply.plans.length)reply.reason='no-verified-local-travel-path';
  }
 }
 return reply;
}

// The signed map chooses the doors. The national place partition chooses
// a stable resident per pair. Never accept a caller's actor, door or ordinal.
// Admission is independent of attendance, legal residence and combat motion.
async function readStreetRoster({env,context,owner,view,recheck,driving}){
 // A saved journey can still point to a previous door. Use the current
 // authenticated street heartbeat at both ends; never enlarge the radius.
 const locate=async actor=>{
  if(!driving&&(await observe(actor,context,view,'live-v1'))?.surface!=='street')return null;
  if(actor?.verified!==true||actor.user!==context.user||actor.scope!==context.ownerScope||
     actor.version<1||actor.record?.scope!==actor.scope||actor.record?.pin?.manifestDigest!==view.pin.manifestDigest||
     actor.record?.ground?.pose?.scene!=='street'||actor.record.transit?.saved||actor.record.air?.trip||actor.record.link?.trip)return null;
  const p=await env.XILE_DB.prepare(`SELECT p.x,p.y,p.seen,json_extract(o.detail,'$.drive.style') AS style
    FROM society_presence p JOIN society_outfits o ON o.actor=p.actor
    JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
    WHERE p.actor=? AND p.seen>? AND p.vehicle=? AND p.room='street'
     AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?
     AND (p.vehicle=0 OR (json_extract(o.detail,'$.style')=json_extract(o.detail,'$.drive.style')
     AND json_extract(o.detail,'$.drive.x')=p.x AND json_extract(o.detail,'$.drive.y')=p.y))`)
   .bind(context.user,Date.now()-(driving?4000:8000),driving?1:0,actor.subject.cid,actor.subject.generation).first();
  if(!p||driving&&!p.style||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.seen>Date.now()+1000)return null;
  const district=view.districtAt(p.x,p.y);
  if(!district)return null;
  return {district,position:[p.x,p.y],surface:'street',style:driving?p.style:null,seen:p.seen};
 };
 const deniedRoster=()=>({ok:false,reason:'street-register-unavailable'});
 try{
  const observer=await locate(owner);
  if(observer?.surface!=='street'||owner.clock.paused)return deniedRoster();
  const {district,position}=observer,{epochId,epochAt}=owner.subject,pin=view.pin;
  const [map,source]=await Promise.all([view.district(district,pin),
   streetRosterOrigin(env.XILE_CURRENT_LIFE_R2,env.WORLD63_NATIONAL_LIFE_INPUTS,district,epochId,epochAt)]);
  if(!source||!map||map.district!==district)return deniedRoster();
  const pairs=[],seen=new Set();
  for(const block of map.around([position[0]-1300,position[1]-1300,2600,2600])){
   const slot=map.blockSlot(block),place=slot&&source.places.get(slot.placeId);
   if(!place)continue;
   const range=source.range({...slot,tileKey:block.i+'_'+block.j,partition:'public-only-v1'},place);
   if(!range)continue;
   // Same perimeter ordering as the official door walker. Never compress
   // the ranks of impassable pairs or reorder the slots by viewport.
   const sides=[[],[]];
   for(const l of block.lots)sides[l.facing==='S'||l.facing==='E'?1:0].push(l);
   const ring=sides[0].concat(sides[1].reverse());
   if(sides[0].length&&sides[1].length)ring.push(...ring.splice(0,sides[0].length-1));
   for(let i=0;i+1<ring.length&&range.lo+i/2<range.hi;i+=2){
    const a=ring[i],b=ring[i+1];
    if(a.settlementId!==slot.placeId||b.settlementId!==slot.placeId)continue;
    const distance=Math.min(Math.hypot(a.point[0]-position[0],a.point[1]-position[1]),Math.hypot(b.point[0]-position[0],b.point[1]-position[1]));
    if(distance>1450)continue;
    const ordinal=source.first+range.base+range.stride*(range.lo+i/2);
    if(!Number.isSafeInteger(ordinal)||ordinal<source.first||ordinal>source.last||seen.has(ordinal))return deniedRoster();
    seen.add(ordinal);pairs.push({ordinal,a:a.id,b:b.id,distance});
   }
  }
  pairs.sort((a,b)=>a.distance-b.distance||a.ordinal-b.ordinal);
  pairs.length=Math.min(96,pairs.length);
  const db=env.XILE_DB,rows=[];
  if(pairs.length){
   // The active policy and append approval must agree for this exact epoch,
   // district and original plan. One consistent read, no full-country scan.
   const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
   await Promise.all(pairs.map(async pair=>{
    const {ordinal}=pair;
    // Use the same population reference and generation as the formal
    // registry. Neither private CIDs nor national ordinals leave this owner.
    const ref='world63-pop-index-v1:'+epochId+':'+epochAt+':'+String(ordinal).padStart(8,'0');
    const cid='npc-cid-'+await hash(['world63-pop-formal-generated-cid-v1',ref]);
    pair.cid=cid;
   }));
   const sql=`WITH candidates AS MATERIALIZED (SELECT json_extract(value,'$[0]') AS n,json_extract(value,'$[1]') AS cid FROM json_each(?1)),
    memberCidMatches AS MATERIALIZED (SELECT DISTINCT m.cid FROM society_pop_members m WHERE m.cid IN (SELECT cid FROM candidates)),
    legacyCidMatches AS MATERIALIZED (SELECT DISTINCT l.cid FROM society_pop_legacy_identity l WHERE l.cid IN (SELECT cid FROM candidates)),
    admission AS (
     SELECT r.ordinal_first AS lo,r.ordinal_last AS hi,r.ranges_json AS intervals,s.bitmap_blob AS bits
     FROM society_pop_generated_policy p JOIN society_pop_generated_ranges r USING(epoch_id,epoch_at)
     JOIN society_pop_append_tranche_activations a USING(epoch_id,epoch_at)
     JOIN society_pop_append_tranche_approvals g ON g.approval_id=a.approval_id AND g.tranche_id=a.tranche_id
     JOIN world63_c38_allocation_manifest h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at AND h.range_plan_hash=p.plan_hash
     JOIN society_pop_append_tranche_scope t ON t.tranche_id=a.tranche_id AND t.old_range_plan_hash=p.plan_hash
       AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.total_admitted=25000000
     JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=r.origin_district
       AND s.ordinal_first=r.ordinal_first AND s.ordinal_last=r.ordinal_last
     WHERE p.epoch_id=?2 AND p.epoch_at=?3 AND r.origin_district=?4 AND p.world_version<=?5 AND a.world_version<=?5
       AND t.c38_manifest_id=h.manifest_id AND t.old_range_hash=h.district_ranges_hash AND t.old_allocation_hash=h.allocation_hash
       AND t.scope_kind IN ('all-complement','historical-selected-subset') AND p.generated_count+p.linked_old_count=600000
       AND t.selected_count>0 AND t.total_admitted=p.generated_count+t.selected_count
       AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=h.manifest_id)
       AND r.ordinal_first=?6 AND r.ordinal_last=?7
       AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations x WHERE x.approval_id=a.approval_id)
    )
    SELECT c.n, (SELECT intervals FROM admission WHERE c.n=?8 LIMIT 1) AS ranges,
      hex(substr(bits,CAST((c.n-lo)/8 AS INTEGER)+1,1)) AS octet,
      (EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=c.n)
       OR EXISTS(SELECT 1 FROM memberCidMatches m WHERE m.cid=c.cid)
       OR EXISTS(SELECT 1 FROM society_entities e INDEXED BY society_pop_source_cid_idx WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=c.cid)
       OR EXISTS(SELECT 1 FROM legacyCidMatches l WHERE l.cid=c.cid)
       OR EXISTS(SELECT 1 FROM world63_c38_alias_index z WHERE (z.formal_cid=c.cid OR z.formal_ordinal=c.n)
        AND (z.formal_cid IS NOT c.cid OR z.formal_ordinal IS NOT c.n OR z.generation IS NOT 1))) AS occupied
    FROM admission CROSS JOIN candidates c WHERE c.n BETWEEN lo AND hi`;
   const r=await db.prepare(sql).bind(JSON.stringify(pairs.map(v=>[v.ordinal,v.cid])),epochId,epochAt,district,owner.worldVersion,source.first,source.last,pairs[0].ordinal).all();
   if(r.success===false||r.results?.length!==pairs.length)return deniedRoster();
   const byRank=new Map(r.results.map(v=>[v.n,v])),ranges=JSON.parse(byRank.get(pairs[0].ordinal).ranges);
   let end=source.first-1;
   for(const [lo,hi] of ranges){
    if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<=end||lo>hi||hi>source.last)return deniedRoster();
    end=hi;
   }
   await Promise.all(pairs.map(async({ordinal,a,b,cid})=>{
    const rec=byRank.get(ordinal);
    if(rec?.occupied!==0||!(/^[0-9A-F]{2}$/.test(rec.octet)))return;
    const appended=!!(parseInt(rec.octet,16)&(1<<((ordinal-source.first)%8)));
    let lo=0,hi=ranges.length;
    while(lo<hi){const m=(lo+hi)>>1;if(ranges[m][1]<ordinal)lo=m+1;else hi=m}
    if(appended===(lo<ranges.length&&ranges[lo][0]<=ordinal))return;
    const code=(await hash(['street-resident-v1',cid,1])).slice(0,24);
    rows.push({a,b,code});
   }));
  }
  const after=await recheck(),last=await locate(after);
  if(!canRead(env)||!sameLife(owner,after)||after.clock.paused||after.version<owner.version||
     after.worldVersion<owner.worldVersion||after.clock.worldMs<owner.clock.worldMs||after.releaseDigest!==owner.releaseDigest||
     last?.surface!=='street'||last.district!==district||last.style!==observer.style||last.seen<observer.seen||!near(last.position,position)||
     view.pin.manifestDigest!==pin.manifestDigest)return deniedRoster();
  return {ok:true,source:'street-resident-v1',viewerScope:after.scope,driving,district,pin,viewport:position,
   rows:rows.sort((a,b)=>a.code.localeCompare(b.code)),formalPresence:false};
 }catch{return deniedRoster()}
}
