// Private, isolated follow-up to certified paid bakery work. No public
// route. The existing approved first shift does not authorize a purchase.
import {address} from '../../site/city2d-jobs.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {advanceWorkdayMeal,mealOwner} from './world63-npc-workday-meal.mjs';

export const afterWorkOwner=Symbol('isolated bakery departure');
const first=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const fail=code=>({ok:false,code});
const paidSQL=`SELECT b.firm_key,b.site_id,b.assignment_id,j.room,j.topology_hash,
 z.x,z.y,f.revision,json_extract(f.body,'$.city') city
 FROM world63_npc_wage_reservations b
 JOIN world63_npc_work_completion c USING(reservation_id)
 JOIN society_npc_economic_authorizations a ON a.proof_id=c.completion_id AND a.principal_key=b.principal_key
 JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id
  AND r.command='npc-wage' AND a.kind=r.command AND r.delta=b.amount AND a.delta=r.delta
 JOIN world63_npc_bakery_walks j ON j.reservation_id=b.reservation_id
 JOIN world63_npc_bakery_walk_steps z ON z.walk_id=j.walk_id AND z.arrived=1
 JOIN world63_formal_motion_heads h ON h.epoch_id=b.epoch_id AND h.epoch_at=b.epoch_at
  AND h.subject_kind='generated-npc' AND h.subject_key=CAST(b.ordinal AS TEXT)
  AND h.last_request=j.street_request AND h.seq=j.street_seq AND h.topology_hash=j.topology_hash
  AND h.cid=b.cid AND h.generation=b.generation
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=b.firm_key AND json_extract(f.body,'$.sector')=6
 WHERE b.reservation_id=? AND b.principal_key=? AND c.clock_out_proof=? AND c.member_revision=?
 AND b.cid=? AND b.generation=? AND b.choice_id=?`;

function atDistance(route,d){
 if(d>=route.distance)return route.pts.at(-1);
 const i=route.len.findIndex(n=>n>d),a=route.pts[i-1],b=route.pts[i];
 const u=(d-route.len[i-1])/(route.len[i]-route.len[i-1]);
 return a.map((n,k)=>n+(b[k]-n)*u);
}

// A committed visit stands on its own. If a response is lost at the
// checkout, reconcile that decision before proceeding to the landing.
export async function advanceAfterWork(db,q,readScene,authority){
 if(authority!==afterWorkOwner||typeof readScene!=='function')return fail('after-work-owner');
 try{
  q={...q};
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  const duty=v.current?.attendance;
  if(!v.ok||!v.nativeMarketAccount||duty?.duty!=='off-duty'||duty.revision!==v.memberRevision)
   return fail('off-duty-required');
  const args=[q.reservationId,v.principalKey,duty.proofReceipt,v.memberRevision,v.cid,v.generation,q.choiceId];
  const job=await first(db,paidSQL,...args);
  if(!job||job.site_id!==duty.siteId||job.assignment_id!==duty.assignmentId||
    job.firm_key!==String(job.city*12+6))return fail('paid-workplace-required');
  const prev=await first(db,'SELECT * FROM npc_after_work_steps WHERE reservation_id=? ORDER BY step DESC LIMIT 1',q.reservationId);
  if(prev?.phase==='landing')return {ok:true,phase:'landing',replayed:true};
  const request={epochId:v.epochId,epochAt:v.epochAt,ordinal:v.ordinal,cid:v.cid,generation:v.generation,
   worldVersion:v.worldVersion,worldMs:v.worldMs,siteId:job.site_id};
  const scene=await readScene({...request});
  if(scene?.source!=='formal-current-workplace-scene-v1'||scene.topologyHash!==job.topology_hash||
   !Object.keys(request).every(k=>scene[k]===request[k])||!Array.isArray(scene.others))return fail('scene-changed');
  const space=workplaceSpace(scene.map,address(job.city,6).id,1);
  const desk=space?.stations.find(s=>s.key==='service'&&s.kind==='service');
  const source=space?.stations.find(s=>s.id===job.site_id);
  if(!desk||space.room!==job.room||!source||job.x!==source.position[0]||job.y!==source.position[1])return fail('station-changed');
  const depart=prev?.phase==='counter'||prev?.phase==='leaving';
  const from={room:space.room,position:prev?[prev.x,prev.y]:[job.x,job.y]};
  const route=workplaceRoute(scene.map,{plotId:space.plotId,floor:1,from,target:depart?'exit':desk.id,others:scene.others});
  if(!route)return fail('route-blocked');
  if(prev?.phase==='counter'){
   const sale=await advanceWorkdayMeal(db,prev.visit_id,mealOwner);
   if(sale.ok&&!sale.replayed)return {ok:true,phase:'meal'};
   if(!sale.ok&&!['meal-declined','insufficient-funds','store-unavailable','counter-required'].includes(sale.code))
    return fail(sale.code);
  }
  const elapsed=v.worldMs-(prev?.world_ms??duty.worldMs);
  if(elapsed<=0)return {ok:true,waiting:true};
  const distance=Math.min(96,route.distance,36*elapsed/1000);
  const [x,y]=atDistance(route,distance);
  const arrived=distance===route.distance;
  const phase=depart?(arrived?'landing':'leaving'):(arrived?'counter':'approaching');
  const step=(prev?.step??0)+1;
  const visitId=phase==='counter'?'visit:'+crypto.randomUUID():null;
  const steps=[db.prepare(`INSERT INTO npc_after_work_steps VALUES(?,?,?,?,?,?,?,?,
   (SELECT version FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?
    AND EXISTS(SELECT 1 FROM (${paidSQL}) WHERE revision=?)
    AND EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?
     AND revision=? AND state_hash=?)))`).bind(q.reservationId,step,phase,x,y,v.worldMs,visitId,v.principalKey,
    v.worldVersion,v.worldMs,...args,job.revision,v.epochId,v.epochAt,v.ordinal,v.memberRevision,v.memberHash)];
  if(visitId)steps.push(db.prepare(`INSERT INTO npc_meal_visits VALUES(?,?,
   (SELECT coalesce(max(seq),0)+1 FROM npc_meal_visits WHERE principal_key=?),?,?,?,?,?,?,?,?,1)`)
   .bind(visitId,v.principalKey,v.principalKey,v.memberRevision,duty.proofReceipt,duty.assignmentId,
    duty.siteId,job.firm_key,job.revision,v.worldVersion,v.worldMs));
  await db.batch(steps);
  // Read the committed visit in this same world version. The next tick
  // may already have superseded it. The saved counter step survives a lost
  // checkout response and the daily receipt prevents a second debit.
  const meal=visitId?await advanceWorkdayMeal(db,visitId,mealOwner):null;
  return {ok:true,phase,position:[x,y],...(meal?{meal}:{})};
 }catch{return fail('after-work-unconfirmed')}
}
