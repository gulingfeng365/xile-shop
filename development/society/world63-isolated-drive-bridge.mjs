// Trusted, local SQLite port only. No Worker fetch handler, public binding, timer,
// migration or default occupancy. This consumes an EXISTING server walk cursor:
// it cannot place the person, move a parked car to them or mint a vehicle.
import {hash} from './worker.mjs';
import {fleet,permitted} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {createRegisteredParkingScene} from './world63-registered-parking-scene.mjs';
import {isolatedRegisteredParking} from './world63-registered-parking-isolated.mjs';

const cookie='__Host-xile_isolated_session=';
const fail=code=>({ok:false,code});
const scopeKeys=['uid','cid','generation','epoch','epochAt','title','vehicleInstanceId','city','model'];
const equal=(a,b)=>a&&b&&scopeKeys.every(k=>a[k]===b[k]);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const clockOK=c=>c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&c.rate===1.5&&
 [c.motion,c.worldMs,c.real,c.revision].every(nat);
const readSQL=`WITH epoch AS (SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0
 AND ((version=1 AND request_id='national-initial-world.formal.v1') OR (version=2 AND request_id='national-initial-world.formal.v2'))
 ORDER BY version DESC LIMIT 1)
 SELECT i.uid,i.cid,i.generation,e.request_id epoch,e.world_ms epochAt,
 p.body person,(SELECT f.body FROM society_entities f WHERE f.kind='firms' AND f.entity_id=json_extract(p.body,'$.firm') AND f.revision<=w.version) firm,m.x,m.y,m.motion_ms,m.world_ms,m.revision,m.receipt,
 (SELECT count(*) FROM world63_bus_wait b WHERE b.receipt=m.receipt) waiting
 FROM isolated_bootstrap_marker b JOIN isolated_motion_identity i ON b.scope='simulation:'||i.domain
 JOIN isolated_login_grants g ON g.uid=i.uid AND g.cid=i.cid AND g.generation=i.generation AND g.domain=i.domain
 JOIN sessions s ON s.token_hash=g.session_hash AND s.user_id=i.uid
 JOIN society_world w ON w.singleton=1 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 CROSS JOIN epoch e LEFT JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation
 AND m.world_epoch=e.request_id||':'||e.world_ms AND m.lease IS NULL
 WHERE b.singleton=1 AND i.singleton=1 AND i.domain=? AND i.uid LIKE 'qa-isolated-%' AND i.cid LIKE 'qa-isolated-%'
 AND g.session_hash=? AND g.consumed_ms IS NOT NULL AND g.revoked_ms IS NULL AND g.session_expires_ms>?
 AND s.expires_at>? AND e.command='initial-national-world' AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')<=?
 AND json_extract(p.body,'$.cid')=i.cid AND COALESCE(json_extract(p.body,'$.generation'),1)=i.generation
 AND json_extract(p.body,'$.health')>=1 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0
 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND COALESCE(json_type(p.body,'$.incident'),'null')='null'
 AND COALESCE(json_type(p.body,'$.ride'),'null')='null' AND COALESCE(json_type(p.body,'$.serverDrive'),'null')='null'
 AND COALESCE(json_type(p.body,'$.railJourney'),'null')='null' AND COALESCE(json_type(p.body,'$.tram'),'null')='null'
 AND COALESCE(json_type(p.body,'$.coastRide'),'null')='null' AND COALESCE(json_type(p.body,'$.metro2Journey'),'null')='null'
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN
 ('isolated_drive_freeze_foot_update','isolated_drive_freeze_foot_delete','isolated_drive_freeze_foot_insert'))=3
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins) AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)`;
// In an isolated driving fixture only. While the registered car owns the
// cursor, concurrent walking, boarding, waiting, or deleting the foot must
// fail in the competing writer's own transaction.
const held=`EXISTS(SELECT 1 FROM r78_depot_motion m JOIN r74_depot_parking p
 ON p.uid=m.uid AND p.cid=m.cid AND p.generation=m.generation AND p.epoch=m.epoch AND p.epoch_at=m.epoch_at
 AND p.title=m.title AND p.instance_id=m.instance_id WHERE m.uid=OLD.uid AND m.cid=OLD.cid AND m.generation=OLD.generation
 AND OLD.world_epoch=m.epoch||':'||m.epoch_at AND p.rev<m.anchor_rev+2)`;
export const isolatedDriveGuardSchema=['UPDATE','DELETE','INSERT'].map(op=>`CREATE TRIGGER isolated_drive_freeze_foot_${op.toLowerCase()}
 BEFORE ${op} ON world63_bus_motion WHEN ${op==='INSERT'?held.replaceAll('OLD.','NEW.'):held} BEGIN SELECT RAISE(ABORT,'registered-drive-owns-foot'); END;`).join('\n');
export function isolatedDriveBridge({db,world,clock,domain,readOccupancySpan}){
 if(!/^qa-isolated-[a-z0-9-]{4,80}$/.test(domain)||!db?.exec||typeof readOccupancySpan!=='function')
  throw TypeError('private database and trusted continuous scene required');
 const q=db.prepare(readSQL);
 const introspect=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='isolated_continuous_walk_jobs'");
 const walking=()=>introspect.get()&&db.prepare("SELECT 1 FROM isolated_continuous_walk_jobs WHERE status IN ('active','awaiting-auth','paused') LIMIT 1").get();
 const find=(digest,c)=>{
  if(!clockOK(c)||walking())return null;
  const wall=Date.now(),r=q.get(domain,digest,wall,new Date(wall).toISOString(),c.worldMs);
  if(!r||r.waiting||!r.receipt||r.revision!==c.revision||!nat(r.motion_ms)||r.motion_ms>c.motion||r.world_ms>c.worldMs)return null;
  const me=JSON.parse(r.person),firm=JSON.parse(r.firm??'null'),caravan=me.caravan;
  const title=activeDepotTitle({me,now:c.worldMs},i=>permitted(i,me,firm));
  if(!title||!vehicleInstanceId(caravan.vehicleInstanceId))return null;
  return {scope:{uid:r.uid,cid:r.cid,generation:r.generation,epoch:r.epoch,epochAt:r.epochAt,title:title.key,
   vehicleInstanceId:caravan.vehicleInstanceId,city:title.city,model:title.model},foot:r};
 };
 return async function run(req,cmd){
  const keys=Object.keys(cmd??{}).sort().join(','),op=cmd?.op;
  if(!(['start','view'].includes(op)&&keys==='op'||op==='step'&&keys==='exit,gear,op,steer'&&
   [-1,0,1].includes(cmd.gear)&&[-1,0,1].includes(cmd.steer)&&typeof cmd.exit==='boolean'||
   ['depart','park'].includes(op)&&keys==='event,op'&&typeof cmd.event==='string'&&/^[a-zA-Z0-9_-]{8,64}$/.test(cmd.event)))return fail('invalid-controls');
  const found=(req.headers.get('cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookie));
  const token=found.length===1&&found[0].slice(cookie.length);
  if(!token||!/^[0-9a-f]{64}$/.test(token))return fail('private-session-required');
  const digest=await hash(token),c=clock(),r=find(digest,c);
  if(!r)return fail('no-authorized-driver');
  // Recheck inside the existing SQLite writer transaction, not solely
  // before it. No stale login, new role, boarding or newer foot cursor.
  const current=()=>{const n=find(digest,c);return equal(n?.scope,r.scope)&&n.foot.receipt===r.foot.receipt?n:null};
  const scene=createRegisteredParkingScene({db,world,durable:true,clock:()=>current()?c:null,
   readActor:s=>{const a=current(),m=a?.foot;
    // A short stationary handoff across the purchase is valid only
    // because the *same committed foot receipt* is still exclusive inside the
    // writer lock, no walk job or transit lease exists, and no elapsed travel
    // is synthesized. A stale cursor still requires a fresh physical walk.
    if(!equal(a?.scope,s)||c.motion-m.motion_ms>250||!Number.isFinite(m.x)||!Number.isFinite(m.y))return null;
    // Do not acquire the foot lock when a third party now occupies either
    // the pickup hull or door, or that instant has no complete coverage.
    const p=db.prepare(`SELECT x,y,heading,bay FROM r74_depot_parking WHERE uid=? AND cid=? AND generation=? AND epoch=?
     AND epoch_at=? AND title=? AND instance_id=? AND city=? AND model=? AND occupied=1`).get(...scopeKeys.map(k=>s[k]));
    if(!p)return null;
    const instant=Object.freeze({...s,bay:p.bay,revision:c.revision,from:c.motion,through:c.motion,x:p.x,y:p.y,toX:p.x,toY:p.y});
    const seen=readOccupancySpan(instant),shape=fleet[s.model]?.[4];
    if(!shape||seen?.complete!==true||Object.keys(instant).some(k=>seen[k]!==instant[k])||!Array.isArray(seen.cells)||seen.cells.length>128)return null;
    const vehicle={...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'};
    const foot={x:m.x,y:m.y,c:1,s:0,halfLength:6,halfWidth:6,level:'surface'};
    for(const o of seen.cells){
     if(!o||![o.x,o.y,o.heading,o.halfLength,o.halfWidth].every(Number.isFinite)||Math.abs(o.heading)>2*Math.PI||
       o.halfLength<=0||o.halfWidth<=0||!['surface','underpass'].includes(o.level))return null;
     const hull={...o,c:Math.cos(o.heading),s:Math.sin(o.heading)};
     if(o.level==='surface'&&(stationaryRoadOverlap(vehicle,hull)||stationaryRoadOverlap(foot,hull)))return null;
    }
    return {...s,motion:c.motion,revision:m.revision,room:'street',floor:0,x:m.x,y:m.y}
   },readOccupancySpan});
  if(op==='start')return scene.start(r.scope);
  if(op==='view')return scene.view(r.scope)??fail('no-current-drive');
  if(op==='step')return scene.step(r.scope,{gear:cmd.gear,steer:cmd.steer,exit:cmd.exit});
  // No separate commit for the exit foot: use the #375 parking transaction.
  // The proven exit footprint was produced by the drive scene, not the caller.
  let physicalExit=null;
  const transfer={prepare:sql=>db.prepare(sql),exec:sql=>{
   if(sql==='COMMIT'&&physicalExit&&db.prepare("SELECT 1 FROM r74_depot_frames WHERE event=? AND instance_id=? AND op='park'")
      .get(cmd.event,r.scope.vehicleInstanceId)){
    const p=physicalExit.onFoot,receipt='drive-exit:'+cmd.event;
    const wrote=db.prepare(`UPDATE world63_bus_motion SET x=?,y=?,receipt=?,seq=seq+1,motion_ms=?,world_ms=?
     WHERE uid=? AND cid=? AND generation=? AND world_epoch=? AND receipt=? AND revision=? AND lease IS NULL
     AND EXISTS(SELECT 1 FROM r74_depot_frames WHERE event=? AND op='park' AND uid=? AND cid=? AND generation=? AND instance_id=? AND motion=?)`)
     .run(p.x,p.y,receipt,c.motion,c.worldMs,r.scope.uid,r.scope.cid,r.scope.generation,r.scope.epoch+':'+r.scope.epochAt,
       r.foot.receipt,c.revision,cmd.event,r.scope.uid,r.scope.cid,r.scope.generation,r.scope.vehicleInstanceId,c.motion);
    if(wrote.changes!==1)throw Error('isolated exit foot handoff conflict');
   }
   return db.exec(sql)
  }};
  const tx=isolatedRegisteredParking({db:transfer,world,clock:()=>current()?c:null,observe:key=>{
   const evidence=scene.observe(key);
   if(op==='park'&&evidence)physicalExit=evidence;
   return evidence
  }});
  return tx.apply(new Request('https://isolated.invalid/internal',{method:'POST',headers:{cookie:'__Host-xile_session='+token}}),op,cmd.event);
 };
}
