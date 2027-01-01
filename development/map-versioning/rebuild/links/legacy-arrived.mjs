// Recover only a genuine completed original journey. The existing map
// owner still requires a new user-confirmed station exit and atomic foot.
// No client timestamp, localStorage, room, destination or ticket is proof.
import {connections} from '../../../../site/city2d-hubs.js';
import {metro2SampleAtMotion,metro2Link} from '../../../../site/city2d-corridors.js';
import {railMotionProtocol,sameRailwayRole,railwayPassage} from '../../../../site/city2d-rail-resume.js';
import {samePoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {linkCatalog} from './catalog.mjs';
import {legacyLeg} from './legacy-step.mjs';

const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=128;
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const first=(db,sql,...bind)=>db.prepare(sql).bind(...bind).first();
const all=async(db,sql,...bind)=>(await db.prepare(sql).bind(...bind).all()).results;
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))),b=>b.toString(16).padStart(2,'0')).join('');
const rail=connections.filter(l=>['高铁','普通铁路'].includes(l.mode));
const knownRail=h=>rail.find(l=>l.name===h?.line&&l.path.includes(h.from)&&l.path.includes(h.to)&&h.from!==h.to);
const byId=(db,user,id,version)=>first(db,'SELECT request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=? AND version<=?',user,id,version);
const command=(r,id)=>{const a=parse(r?.command);return r?.delta===0&&r.request_id===id&&a?.request===id&&N(r.version)&&N(r.world_ms)?a:null};
const latest=(db,user,arrivalWorldMs)=>first(db,`SELECT request_id,version FROM society_receipts n WHERE n.actor=? AND (CASE WHEN json_valid(n.command) THEN
 CASE WHEN json_extract(n.command,'$.request')=n.request_id AND n.world_ms>=? AND
 ((json_extract(n.command,'$.type')='shop' AND n.delta<0) OR
 (json_extract(n.command,'$.type') IN ('divideMeal','eat','eatServing') AND n.delta=0)) THEN 0 ELSE 1 END ELSE 1 END)=1 ORDER BY version DESC LIMIT 1`,user,arrivalWorldMs);

// Used only for the *initial* recovered-trip CAS. An explicit new metro
// or rail history record cannot be substituted while that CAS is in flight.
export const latestOriginalArrivalGuard=` AND EXISTS(SELECT 1 FROM society_receipts z
 WHERE z.actor=p.entity_id AND z.delta=0 AND json_valid(z.command)
 AND NOT EXISTS(SELECT 1 FROM society_receipts n WHERE n.actor=z.actor AND n.version>z.version AND (CASE WHEN json_valid(n.command) THEN
 CASE WHEN json_extract(n.command,'$.request')=n.request_id AND n.world_ms>=z.world_ms AND
 ((json_extract(n.command,'$.type')='shop' AND n.delta<0) OR
 (json_extract(n.command,'$.type') IN ('divideMeal','eat','eatServing') AND n.delta=0)) THEN 0 ELSE 1 END ELSE 1 END)=1)
 AND ((json_extract(z.command,'$.type')='railLife' AND json_extract(z.command,'$.op')='arrive'
  AND json_extract(z.command,'$.journey')=json_extract(p.body,'$.railHistory[0].id')
  AND z.world_ms=json_extract(p.body,'$.railHistory[0].arrivedAt'))
 OR (json_extract(z.command,'$.type')='metro2' AND json_extract(z.command,'$.op')='arrive'
  AND z.request_id=json_extract(p.body,'$.metro2History.arrivalRequest')
  AND z.world_ms=json_extract(p.body,'$.metro2History.at'))))`;

export async function readUnclaimedLegacyArrival({db,user,subject,scope,clock,worldVersion,legacy,record,view,original,pin,read}){
 try{
  const g=record?.ground?.pose,held=record?.link?.trip;
  const recovering=held?.legacy?.historical===true;
  if(!db?.prepare||!S(user)||!S(subject?.cid)||!N(subject.generation)||subject.generation<1||
    !N(subject.epochAt)||!N(worldVersion)||clock?.protocol!==railMotionProtocol||clock.paused!==false||
    !N(clock.motionMs)||!N(clock.worldMs)||!N(clock.revision)||legacy.active||legacy.blocked||
    g?.scene!=='street'||!N(g.seq)||!N(g.motionMs)||g.motionMs>clock.motionMs||
    record.transit?.saved||record.air?.trip||held&&!recovering)return null;
  const possible=[];
  const h=legacy.railHistory,l=knownRail(h);
  if(l&&sameRailwayRole(h,subject,scope)&&S(h.id)&&N(h.departedAt)&&N(h.arrivedAt)&&
    h.departedAt>=subject.epochAt&&h.arrivedAt>=h.departedAt&&h.arrivedAt<=clock.worldMs&&
    N(h.confirmedMotion)&&g.motionMs<h.confirmedMotion&&h.confirmedMotion<=clock.motionMs){
   const b=await byId(db,user,h.id,worldVersion),bc=command(b,h.id);
   if(bc?.type==='railLife'&&bc.op==='board'&&bc.line===h.line&&bc.from===h.from&&bc.to===h.to&&b.world_ms===h.departedAt){
    const rows=await all(db,`SELECT request_id,command,delta,version,world_ms FROM society_receipts
     WHERE actor=? AND version>? AND version<=? AND world_ms=? AND delta=0 AND json_valid(command)
     AND json_extract(command,'$.type')='railLife' AND json_extract(command,'$.op')='arrive'
     AND json_extract(command,'$.journey')=? AND json_extract(command,'$.line')=? LIMIT 2`,
     user,b.version,worldVersion,h.arrivedAt,h.id,h.line);
    if(rows.length===1&&command(rows[0],rows[0].request_id)){
     let physical=null;
     if(h.departMotion!=null||h.arriveMotion!=null){
      if(!railwayPassage({...h,motionProtocol:railMotionProtocol},l,subject.generation)||h.confirmedMotion<h.arriveMotion)return null;
      physical={departMs:h.departMotion,arriveMs:h.arriveMotion};
     }
     possible.push({kind:'train',service:h.line,from:h.from,to:h.to,board:b,arrival:rows[0],
       confirmedMotion:h.confirmedMotion,boardMotion:physical?.departMs??null,...physical});
    }
   }
  }
  // Sparse historical Metro 2 rows (id/to/at only) cannot prove the same
  // generation or boarding. Do not infer a person from a timetable ID.
  const m=legacy.metro2History;
  if(m&&sameRailwayRole(m,subject,scope)&&m.motionProtocol===railMotionProtocol&&
    S(m.id)&&S(m.boardRequest)&&S(m.arrivalRequest)&&N(m.boardedWorldMs)&&N(m.boardedMotionMs)&&
    N(m.at)&&N(m.confirmedMotion)&&m.boardedWorldMs>=subject.epochAt&&m.at>=m.boardedWorldMs&&m.at<=clock.worldMs&&
    m.confirmedMotion>=m.boardedMotionMs&&g.motionMs<m.confirmedMotion&&m.confirmedMotion<=clock.motionMs&&N(m.depart)&&N(m.until)&&
    metro2Link(m.from,m.to)&&m.confirmedMotion*50>=m.until){
   const sample=metro2SampleAtMotion(m.boardedMotionMs);
   const b=await byId(db,user,m.boardRequest,worldVersion),bc=command(b,m.boardRequest),
     a=await byId(db,user,m.arrivalRequest,worldVersion),ac=command(a,m.arrivalRequest);
   if(sample?.id===m.id&&sample.from===m.from&&sample.to===m.to&&sample.depart===m.depart&&sample.until===m.until&&
      sample.docked===true&&sample.doors>=.8&&bc?.type==='metro2'&&bc.op==='board'&&bc.service===m.id&&
      bc.from===m.from&&bc.to===m.to&&b.world_ms===m.boardedWorldMs&&ac?.type==='metro2'&&ac.op==='arrive'&&
      ac.service===m.id&&a.version>b.version&&a.world_ms===m.at)
    possible.push({kind:'metro',service:'喜乐 2 号线',from:m.from,to:m.to,board:b,arrival:a,
      confirmedMotion:m.confirmedMotion,boardMotion:m.boardedMotionMs,departMs:Math.ceil(m.depart/50),arriveMs:Math.ceil(m.until/50)});
  }
  if(!possible.length)return null;
  possible.sort((a,b)=>b.arrival.version-a.arrival.version);
  const q=possible[0];
  if(g.motionMs>=q.confirmedMotion)return null;
  // The original arrival must be the newest own position-relevant receipt.
  // Only proven same-actor request-bound original shop/food commands may be
  // newer; unknown, malformed and real mobility receipts still fence it.
  // A held recovery may finish under its existing independent map proof.
  // For old bound high-speed rows without departMotion, the most recent
  // actual map transaction clock must predate the actual original boarding,
  // and its clock generation must agree. Never use the displayed date.
  if(!recovering){
   const z=await latest(db,user,q.arrival.world_ms);if(z?.request_id!==q.arrival.request_id||z.version!==q.arrival.version)return null;
   const at=record.transit?.clock;
   if(q.boardMotion!=null?g.motionMs>q.boardMotion:
     !(at?.protocol===railMotionProtocol&&at.revision===clock.revision&&N(at.motionMs)&&
      g.motionMs<=at.motionMs&&at.motionMs<q.confirmedMotion&&N(at.worldMs)&&at.worldMs<=q.board.world_ms))return null;
  }
  const claim={kind:q.kind,service:q.service,from:q.from,to:q.to,historical:true,
    ...(q.departMs==null?{}:{departMs:q.departMs,arriveMs:q.arriveMs}),
    proof:await digest(['unclaimed-native-arrival-v1',user,subject,scope,pin.manifestDigest,g.seq,g.motionMs,
      g.point,q.board.request_id,q.board.version,q.arrival.request_id,q.arrival.version])};
  if(recovering&&(held.anchorSeq!==g.seq||held.legacy.proof!==claim.proof))return null;
  const catalog=linkCatalog({view,original,pin,read,ground:g});
  const leg=await legacyLeg({original},catalog,claim);
  if(!leg||!samePoint(g.point,leg.origin.street)||!catalog.groundAt.stable())return null;
  return claim;
 }catch{return null}
}
