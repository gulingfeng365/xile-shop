// Narrow, reviewed continuation of an EXISTING generated NPC motion head.
// Never initializes a position or accepts coordinates from an order.
import {roadHold,roadArrival} from './world63-family-mobility-npc-road-schema.mjs';
import {careHold} from './world63-family-mobility-aftercare-schema.mjs';
import {footGait} from '../../site/city2d-journey-guide.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {readFormalScenePosition,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {staticMotionContextFence} from './world63-static-motion-release-adapter.mjs';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../../site/city2d-depot-bays.js';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';

export const familyNpcWalkAuthority=Symbol('verified NPC activity scheduler');
const cities=new Map(populationIndexInfo().districts.map(d=>[d.district,d.city]));
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const valid=v=>{if(!v)throw Error('NPC 到店行程或原始位置不可核验')};
const table='world63_family_npc_steps_v1';
const gate=`EXISTS(SELECT 1 FROM ${table} s JOIN world63_family_market_v1 a USING(approval)
 JOIN society_pop_members m ON m.epoch_id=a.epoch_id AND m.epoch_at=a.epoch_at AND m.ordinal=a.ordinal
 JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal
 WHERE s.request_id=NEW.request_id AND s.digest=NEW.payload_hash
  AND NEW.subject_kind='generated-npc' AND a.source_kind='generated-npc'
  AND a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND CAST(a.ordinal AS TEXT)=NEW.subject_key
  AND m.cid=a.cid AND p.cid=a.cid AND a.cid=NEW.cid AND m.generation=a.generation AND p.generation=a.generation
  AND a.generation=NEW.generation AND json_extract(m.current_json,'$.household')=a.household_id
  AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.age')>=18
  AND json_extract(m.current_json,'$.attendance.duty') IS NOT 'on-duty'
  AND json_extract(p.actor_json,'$.caravan') IS NULL
  AND a.issued_version<=NEW.world_version AND a.issued_ms<=NEW.world_ms AND a.until_ms>NEW.world_ms
  AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=a.manifest_id)
  AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 WHERE approval=a.approval)
  AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 WHERE approval=a.approval))`;
const digest='ef8b7b069a011133400c347e80f9cc62ef6c7f57accacce8a24a908d89553013';
export async function prepareFamilyNpcWalk(db,auth){
 if(auth!==familyNpcWalkAuthority)return null;
 const {sql}=await get(db,"SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'")??{};
 const anchor="OR NEW.subject_kind<>'player' OR NOT EXISTS(";
 if(!sql||await hash(sql)!==digest||sql.split(anchor).length!==2)return null;
 const entered="OR (NEW.expected_seq>=0 AND (NEW.kind NOT IN ('walk','hold')";
 if(sql.split(entered).length!==2)return null;
 const next=sql.replace(anchor,"OR (NEW.subject_kind<>'player' AND NOT "+gate+" AND NOT "+roadHold+" AND NOT "+careHold+") OR NOT EXISTS(")
  .replace(entered,"OR (NEW.expected_seq>=0 AND NOT "+roadArrival+" AND (NEW.kind NOT IN ('walk','hold')");
 return [
  ["CREATE TABLE world63_family_step_review_v1(n INTEGER NOT NULL CHECK(n=1))"],
  ["INSERT INTO world63_family_step_review_v1 SELECT count(*) FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard' AND sql=?",sql],
  ["DROP TABLE world63_family_step_review_v1"],
  [`CREATE TABLE ${table}(request_id TEXT PRIMARY KEY NOT NULL,approval TEXT NOT NULL REFERENCES world63_family_market_v1(approval),
    digest TEXT NOT NULL CHECK(length(digest)=64))`],
  ...['UPDATE','DELETE'].map(op=>[`CREATE TRIGGER world63_family_step_no_${op} BEFORE ${op} ON ${table}
   BEGIN SELECT RAISE(ABORT,'family_step_history'); END`]),
  [`CREATE TRIGGER world63_family_step_no_replace BEFORE INSERT ON ${table}
    WHEN EXISTS(SELECT 1 FROM ${table} WHERE request_id=NEW.request_id)
    BEGIN SELECT RAISE(ABORT,'family_step_history'); END`],
  ['DROP TRIGGER world63_formal_motion_guard'],[next]
 ];
}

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
