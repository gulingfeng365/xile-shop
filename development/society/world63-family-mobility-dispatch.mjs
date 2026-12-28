// Private event handler. The owner calls a bounded step on its existing
// motion / economy pass. No timer, HTTP selector or ambient population.
import {across} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {findFootPath,footGait} from '../../site/city2d-journey-guide.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {readFamilyLicence,readUsableFamilyParking} from './world63-family-mobility-rights.mjs';
import {familyQueue as jobs} from './world63-family-mobility-dispatch-schema.mjs';
import {dealerNotes} from './world63-family-mobility-credit-schema.mjs';
import {payNpcPeriod,familyDealerOffice} from './world63-family-mobility-credit.mjs';
import {advanceNpcBuyer,familyNpcWalkAuthority,npcScene,walkable} from './world63-family-mobility-npc-walk.mjs';
import {stageNpcPurchase,familyNpcBuyer} from './world63-family-mobility-npc-purchase.mjs';

import {readDispatchPin,familyDispatchAuthority,version,manifest} from './world63-family-mobility-dispatch-clock.mjs';
import {createNpcRoad} from './world63-family-mobility-npc-road.mjs';
import {familyNpcDriver} from './world63-family-mobility-npc-route.mjs';
import {routes,crossings,live} from './world63-family-mobility-npc-road-schema.mjs';
export {readDispatchPin,familyDispatchAuthority};
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const ok=v=>{if(!v)throw Error('全国车辆任务缺少核验')};
const valid=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const cityScope=city=>city===null||Number.isInteger(city)&&city>=0&&city<63;
async function sameClock(env,pin){
 const c=await readDispatchPin(env,pin.manifestId,familyDispatchAuthority);
 return !!c&&['epochId','epochAt','worldVersion','worldMs'].every(k=>pin[k]===c[k])&&
  pin.processedClock.clockRevision===c.processedClock.clockRevision;
}

function nextTurn(world,position,goal,distance){
 const [x,y]=position,[tx,ty]=goal;
 const edge=(a,b,u,v)=>{
  const length=Math.ceil(Math.hypot(u-a,v-b));
  if(length>1600)return false;
  for(let i=0;i<=length;i++){
   const t=length?i/length:0;
   if(!walkable(world,Math.round(a+(u-a)*t),Math.round(b+(v-b)*t)))return false;
  }
  return true;
 };
 const direction=([u,v])=>{
  const deltas=[[Math.sign(u-x),0],[0,Math.sign(v-y)]];
  if(Math.abs(y-v)>Math.abs(x-u))deltas.reverse();
  for(const [a,b] of deltas){
   if(!(a||b)||!edge(x,y,x+a*distance,y+b*distance))continue;
   return a?(a>0?'east':'west'):(b>0?'south':'north');
  }
  return null;
 };
 if(Math.hypot(tx-x,ty-y)<1600&&edge(x,y,tx,ty))return direction(goal);
 const path=findFootPath(position,goal,{width:across*width,cell:12,maxNodes:2600,lazySweep:true,
  passable:(x,y)=>walkable(world,x,y),edgePassable:edge});
 const next=path.find(p=>Math.hypot(x-p[0],y-p[1])>=Math.max(5,distance/2));
 return next&&direction(next);
}
async function claim(db,pin,kind,city){
 const now=Date.now(),national=city===null;
 const select=`SELECT id FROM ${jobs} INDEXED BY world63_family_dispatch_${national?'national':'city'}_v1
  WHERE epoch_id=? AND epoch_at=? AND manifest_id=? ${national?'':'AND city=?'} AND kind=? AND ready<=?
   AND lease_until<=? ORDER BY ready,id LIMIT 1`;
 return read(db,`UPDATE ${jobs} SET lease_until=?,revision=revision+1
  WHERE id=(${select}) AND ${version} AND ${manifest} RETURNING *`,now+15000,
  pin.epochId,pin.epochAt,pin.manifestId,...(national?[]:[city]),kind,kind==='payment'?pin.worldMs:now,now,
  pin.worldVersion,pin.worldMs,pin.manifestId,pin.epochId,pin.epochAt);
}
async function release(db,pin,task,status){
 if(['purchased','paid','parked'].includes(status))return; // consumed by original receipt triggers
 if(status==='expired'&&task.kind==='drive'){
  await db.prepare(`DELETE FROM ${jobs} WHERE id=? AND revision=? AND kind='drive' AND EXISTS(
   SELECT 1 FROM ${routes} j WHERE route=? AND until_ms<=? AND NOT EXISTS(
   SELECT 1 FROM ${crossings} t WHERE t.route=j.route AND t.phase='depart'))`)
   .bind(task.id,task.revision,task.ref,pin.worldMs).run();return;
 }
 if(status==='expired'){
  await db.prepare(`DELETE FROM ${jobs} WHERE id=? AND revision=? AND kind='buyer' AND EXISTS(
   SELECT 1 FROM world63_family_market_v1 WHERE approval=? AND until_ms<=?)`)
   .bind(task.id,task.revision,task.ref,pin.worldMs).run();return;
 }
 const blocked=status==='held';
 const ready=task.kind==='payment'?pin.worldMs+60000:Date.now()+(blocked?2500:150);
 await db.prepare(`UPDATE ${jobs} SET ready=?,lease_until=0,last_result=?,attempts=attempts+1 WHERE id=? AND revision=?`)
  .bind(ready,status,task.id,task.revision).run();
}
async function purchase(env,pin,task){
 const db=env.XILE_DB;
 const a=await read(db,`SELECT a.ordinal,a.cid,a.generation,a.household_id householdId,a.until_ms,a.terms
  FROM world63_family_market_v1 a WHERE a.approval=? AND a.epoch_id=? AND a.epoch_at=? AND a.manifest_id=?
   AND a.source_kind='generated-npc' AND a.issued_version<=? AND a.issued_ms<=?
   AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 WHERE approval=a.approval)
   AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE approval=a.approval)`,
   task.ref,pin.epochId,pin.epochAt,pin.manifestId,pin.worldVersion,pin.worldMs);
 ok(a);if(a.until_ms<=pin.worldMs)return 'expired';
 const t=JSON.parse(a.terms);
 const scene=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);ok(scene&&task.city===t.city);
 const q={...pin,...scene,ordinal:a.ordinal,cid:a.cid,generation:a.generation,householdId:a.householdId,city:t.city,
  nowMs:Date.now(),world:scene.map,peers:[]};
 const current=await npcScene(db,q),[x,y]=current.position;
 const bay=chooseRegisteredDepotBay(q.world,{city:t.city,model:t.model}).pickup;ok(bay?.door);
 const goal=[Math.round(bay.door.x),Math.round(bay.door.y)];
 const move=(direction,nowMs)=>advanceNpcBuyer(db,{...q,nowMs},
  {approval:task.ref,direction,sequence:current.seq,request:crypto.randomUUID()},familyNpcWalkAuthority);
 if(Math.hypot(x-goal[0],y-goal[1])<=24){
  // A specific position receipt, not proximity alone, authorizes delivery.
  // The market independently checks live peers at quote and commit time.
  const ticket=await stageNpcPurchase(db,q,task.ref,familyNpcBuyer);
  ok(await sameClock(env,pin));
  await move('hold',Date.now());
  const result=await ticket.confirm();ok(result.ok);
  return 'purchased';
 }
 const family=await readFamily(db,q);
 ok(family?.members.some(m=>m.ordinal===a.ordinal&&m.cid===a.cid&&m.generation===a.generation));
 ok(await readFamilyLicence(db,q,family.members.find(m=>m.ordinal===t.driverOrdinal)));
 ok(await readUsableFamilyParking(db,q,t.bayKey,t.model));
 const h=await read(db,`SELECT real_ms FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=?
  AND subject_kind='generated-npc' AND subject_key=? AND seq=? AND last_request=?`,
  pin.epochId,pin.epochAt,String(a.ordinal),current.seq,current.lastRequest);
 ok(h&&await sameClock(env,pin));
 const now=Date.now(),elapsed=now-h.real_ms;
 if(elapsed<100)return 'waiting';
 const distance=Math.floor(footGait({formal:true,outside:true}).walking*elapsed/1000);
 if(elapsed>2000||distance>Math.hypot(x-goal[0],y-goal[1])+24){
  await move('hold',now);return 'stationary';
 }
 const direction=nextTurn(q.world,current.position,goal,distance);ok(direction);
 await move(direction,now);return 'walking';
}
async function payment(env,pin,task){
 const db=env.XILE_DB;
 const note=await read(db,`SELECT p.ordinal,p.cid,p.generation,c.periods_paid+1 period FROM ${dealerNotes} c
  JOIN society_npc_economic_principals p ON p.principal_key=c.actor
  WHERE c.contract=? AND c.epoch_id=? AND c.epoch_at=? AND c.closed_ms IS NULL AND c.next_ms<=?`,
  task.ref,pin.epochId,pin.epochAt,pin.worldMs);
 ok(note&&await sameClock(env,pin));
 const result=await payNpcPeriod(db,{...pin,...note},{contract:task.ref,period:note.period},familyDealerOffice);
 ok(result.ok);return 'paid';
}
export function createFamilyDispatch({manifestId}={},authority){
 if(authority!==familyDispatchAuthority||!valid(manifestId))return null;
 const roads=createNpcRoad({manifestId},familyNpcDriver);
 async function drive(env,pin,task){
  const active=await read(env.XILE_DB,`SELECT j.first_ms,j.until_ms,l.seq FROM ${routes} j
   JOIN society_npc_economic_principals p ON p.principal_key=j.actor AND p.epoch_id=? AND p.epoch_at=?
   LEFT JOIN ${live} l ON l.owner=j.actor AND l.vehicle_id=j.vehicle_id AND l.grant_request='vehicle-out-'||j.route
   WHERE j.route=? AND j.manifest_id=?`,pin.epochId,pin.epochAt,task.ref,manifestId);
  ok(active);
  if(active.seq===null&&active.until_ms<=pin.worldMs)return 'expired';
  if(active.first_ms>pin.worldMs)return 'waiting';
  const result=await roads.advance(env,{route:task.ref,seq:active.seq??-1});
  return result.status;
 }
 async function step(env,{kind,city=null}={}){
  ok(['buyer','payment','drive'].includes(kind)&&cityScope(city));
  const pin=await readDispatchPin(env,manifestId,authority);
  if(!pin)return {status:'unavailable'};
  const task=await claim(env.XILE_DB,pin,kind,city);
  if(!task)return {status:'idle'};
  let status;
  try{status=await (kind==='buyer'?purchase:kind==='drive'?drive:payment)(env,pin,task)}
  catch{status='held'}
  await release(env.XILE_DB,pin,task,status);
  return {status};
 }
 return Object.freeze({step});
}
