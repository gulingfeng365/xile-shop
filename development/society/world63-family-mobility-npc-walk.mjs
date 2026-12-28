// Narrow, reviewed continuation of an EXISTING generated NPC motion head.
// Never initializes a position or accepts coordinates from an order.
import {familyNpcWalkAuthority} from './world63-family-mobility-npc-walk-guard.mjs';
export {familyNpcWalkAuthority,prepareFamilyNpcWalk} from './world63-family-mobility-npc-walk-guard.mjs';
import {footGait} from '../../site/city2d-journey-guide.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {readFormalScenePosition,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {staticMotionContextFence} from './world63-static-motion-release-adapter.mjs';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';

const cities=new Map(populationIndexInfo().districts.map(d=>[d.district,d.city]));
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const valid=v=>{if(!v)throw Error('NPC 到店行程或原始位置不可核验')};
const table='world63_family_npc_steps_v1';

function clock(q){
 const c=q.processedClock;
 valid(c?.source==='formal-committed-processed-clock-v1'&&c.ok===true&&c.paused===false&&
  c.readyForActualActivities===true&&c.processedWorldMs===q.worldMs&&c.maxActualEventWorldMs===q.worldMs&&
  c.authoritativeWorldMs>=q.worldMs&&c.epochId===q.epochId&&c.epochAt===q.epochAt&&c.worldVersion===q.worldVersion&&
  q.clockRunning===true&&q.processedMs===q.worldMs&&q.world?.at);
}
export function walkable(map,x,y){
 const tile=map.at(x,y);
 return tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!blocker('street',x,y,map,true)&&
  pedestrianRoadPlace(tile,x,y)!=='road';
}
export async function npcScene(db,q){
 clock(q);
 const scene=await readFormalScenePosition(db,{...q,map:q.world,source:'formal-motion-context-v2'},
  'generated-npc',q.ordinal,formalMotionEncounterAuthority);
 valid(scene?.formalPresence&&scene.cid===q.cid&&scene.generation===q.generation&&scene.worldVersion<=q.worldVersion&&
  scene.worldMs<=q.worldMs&&scene.topologyHash===q.topologyHash);
 return scene;
}
const directions={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0],hold:[0,0]};
export async function advanceNpcBuyer(db,q,{approval,direction,sequence,request},auth){
 valid(auth===familyNpcWalkAuthority&&Object.hasOwn(directions,direction)&&Number.isSafeInteger(sequence)&&
  typeof request==='string'&&/^[A-Za-z0-9:_-]{1,128}$/.test(request));
 const scene=await npcScene(db,q);
 const prior=await get(db,`SELECT h.real_ms,h.seq FROM world63_formal_motion_heads h
  WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=? AND h.last_request=?`,
  q.epochId,q.epochAt,String(q.ordinal),scene.lastRequest);
 valid(prior&&scene.seq===sequence&&prior.seq===sequence);
 const elapsed=q.nowMs-prior.real_ms;
 const [dx,dy]=directions[direction],hold=direction==='hold';
 valid(elapsed>0&&(hold||elapsed>=100&&elapsed<=2000));
 const pace=footGait({formal:true,outside:true}).walking;
 const distance=hold?0:Math.floor(pace*elapsed/1000);
 const [x,y]=scene.position;
 for(let d=0;d<=distance;d++)valid(walkable(q.world,x+dx*d,y+dy*d));
 const values=[q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,request,sequence,
  hold?'hold':'walk',q.worldVersion,q.worldMs,q.nowMs,q.topologyHash,x,y,x+dx*distance,y+dy*distance,'direction:'+direction];
 const fingerprint=await hash(JSON.stringify([approval,...values]));
 const fence=staticMotionContextFence(q)??{sql:'1',bind:[]};
 await db.batch([
  db.prepare(`INSERT INTO ${table} VALUES(CASE WHEN (${fence.sql}) AND
    CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN ?-50 AND ?+2000 THEN ? END,?,?)`)
   .bind(...fence.bind,q.nowMs,q.nowMs,request,approval,fingerprint),
  db.prepare('INSERT INTO world63_formal_motion_receipts VALUES('+values.map(()=>'?').join(',')+',?)').bind(...values,fingerprint)
 ]);
 return {ok:true,sequence:sequence+1};
}

export async function npcDealerFoot(db,q,model){
 const scene=await npcScene(db,q),[x,y]=scene.position;
 const bay=chooseRegisteredDepotBay(q.world,{city:q.city,model}).pickup;
 const counter=freightPickupCounter(q.world,'district-'+q.city+'-8')?.point;
 valid(bay&&scene.worldMs===q.worldMs&&scene.worldVersion===q.worldVersion&&scene.seq>0&&
  cities.get(formalDistrictAtScene(x,y))===q.city&&
  [[bay.x,bay.y],counter].some(p=>p&&Math.hypot(p[0]-x,p[1]-y)<=120));
 const f=staticMotionContextFence(q)??{sql:'1',bind:[]};
 return {arrival:scene.lastRequest,sql:`(${f.sql}) AND EXISTS(SELECT 1 FROM world63_formal_motion_heads h
  JOIN world63_formal_motion_receipts r USING(epoch_id,epoch_at,subject_kind,subject_key)
  WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=? AND h.cid=?
   AND h.generation=? AND h.topology_hash=? AND h.seq=? AND h.last_request=? AND h.x=? AND h.y=?
   AND h.world_version=? AND h.world_ms=? AND h.last_request=r.request_id AND r.kind IN ('hold','walk')
   AND h.real_ms=r.real_ms AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN h.real_ms-50 AND h.real_ms+2000)`,
  bind:[...f.bind,q.epochId,q.epochAt,String(q.ordinal),q.cid,q.generation,q.topologyHash,scene.seq,
   scene.lastRequest,x,y,q.worldVersion,q.worldMs]};
}
