// The isolated R78 physical owner writes this journal; it is not a new
// production table, migration, HTTP input, vehicle allocation or pose guess.
// Existing R74 parking CAS remains the only terminal parking/bay authority.
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
export const registeredDrivingFixtureSchema=`
CREATE TABLE r78_depot_motion (
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,epoch TEXT NOT NULL,epoch_at INTEGER NOT NULL,
 title TEXT NOT NULL,instance_id TEXT NOT NULL,city INTEGER NOT NULL,model INTEGER NOT NULL,
 bay TEXT NOT NULL,anchor_rev INTEGER NOT NULL CHECK(anchor_rev>0),
 clock_revision INTEGER NOT NULL,world_version INTEGER NOT NULL,last_motion INTEGER NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body)),
 PRIMARY KEY(uid,cid,generation,epoch,epoch_at,title,instance_id,city,model),
 UNIQUE(epoch,epoch_at,instance_id)
);
`;
export const drivingScopeKeys=['uid','cid','generation','epoch','epochAt','title','vehicleInstanceId','city','model'];
export const exactDrivingScope=r=>({uid:r.uid,cid:r.cid,generation:r.generation,epoch:r.epoch,epochAt:r.epoch_at,
 title:r.title,vehicleInstanceId:r.instance_id,city:r.city,model:r.model});
const where='uid=? AND cid=? AND generation=? AND epoch=? AND epoch_at=? AND title=? AND instance_id=? AND city=? AND model=?';
const args=s=>drivingScopeKeys.map(k=>s[k]);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const txt=v=>typeof v==='string'&&v.length>0&&v.length<=1024;
const scopeOK=s=>[s?.uid,s?.cid,s?.epoch,s?.title].every(txt)&&vehicleInstanceId(s.vehicleInstanceId)&&s.generation>0&&
 [s.generation,s.epochAt,s.city,s.model].every(nat);
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.heading)&&Math.abs(p.heading)<=2*Math.PI;
const cell=p=>p&&[p.x,p.y,p.heading,p.halfLength,p.halfWidth].every(Number.isFinite)&&Math.abs(p.heading)<=2*Math.PI&&
 p.halfLength>0&&p.halfWidth>0&&['surface','underpass'].includes(p.level);
export function decodeDrivingRow(r,world){
 if(!r||!scopeOK(exactDrivingScope(r))||!nat(r.clock_revision)||!nat(r.world_version)||!r.world_version||
  !nat(r.last_motion)||!nat(r.anchor_rev)||!r.anchor_rev||!txt(r.bay)||typeof r.body!=='string'||r.body.length>512000)return null;
 const scope=exactDrivingScope(r);
 let body;try{body=JSON.parse(r.body)}catch{return null}
 if(!body||!['depart','park'].includes(body.stage)||typeof body.broken!=='boolean'||
   (body.haltSince!==null&&(!nat(body.haltSince)||body.haltSince>r.last_motion))||
   !Array.isArray(body.ticks)||body.ticks.length<1||body.ticks.length>12)return null;
 for(let i=0;i<body.ticks.length;i++){
  const p=body.ticks[i],prev=body.ticks[i-1];
  if(!pose(p)||!nat(p.motion)||!Number.isFinite(p.speed)||Math.abs(p.speed)>192||
    !(p.driver===scope.cid||i===body.ticks.length-1&&p.driver===null)||
    !Array.isArray(p.cells)||p.cells.length>128||!p.cells.every(cell)||
    (p.driver===null&&(!p.onFoot||![p.onFoot.x,p.onFoot.y].every(Number.isFinite)||p.onFoot.room!=='street'||p.onFoot.floor!==0||p.speed!==0)))return null;
  if(prev&&(prev.driver===null||p.motion-prev.motion<20||p.motion-prev.motion>50||
     Math.hypot(p.x-prev.x,p.y-prev.y)>192*(p.motion-prev.motion)/1000+1.5))return null;
 }
 if(body.ticks.at(-1).motion!==r.last_motion)return null;
 const shape=fleet[scope.model]?.[4],model=models[shape],bay=chooseRegisteredDepotBay(world,scope).pickup;
 if(!shape||!model||!bay||bay.key!==r.bay)return null;
 return {...body,scope,bay,shape,model,anchorRev:r.anchor_rev,revision:r.clock_revision,worldVersion:r.world_version};
}
export function createDurableDrivingStore(db,world){
 if(!db?.prepare||!db?.exec||typeof world?.at!=='function')throw TypeError('isolated SQLite and world required');
 const row=scope=>db.prepare('SELECT * FROM r78_depot_motion WHERE '+where).get(...args(scope));
 function get(scope){
  const r=row(scope);if(!r)return null;
  const s=decodeDrivingRow(r,world);
  if(!s)throw Error('invalid durable driving evidence');
  return s;
 }
 // SQLite lock is held throughout start/step/forget, so two independent
 // connections cannot advance the same physical interval concurrently.
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(error){db.exec('ROLLBACK');throw error}
 }
 function put(s){
  const version=db.prepare('SELECT version FROM society_world WHERE singleton=1').get()?.version;
  if(!nat(version)||!version)throw Error('world head unavailable');
  if(s.worldVersion!==undefined&&s.worldVersion!==version)throw Error('driving frame changed');
  const last=s.ticks.at(-1),body=JSON.stringify({stage:s.stage,haltSince:s.haltSince,broken:s.broken===true,ticks:s.ticks});
  const result=db.prepare(`INSERT INTO r78_depot_motion(uid,cid,generation,epoch,epoch_at,title,instance_id,city,model,
    bay,anchor_rev,clock_revision,world_version,last_motion,body) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(uid,cid,generation,epoch,epoch_at,title,instance_id,city,model)
    DO UPDATE SET bay=excluded.bay,anchor_rev=excluded.anchor_rev,clock_revision=excluded.clock_revision,
    world_version=excluded.world_version,last_motion=excluded.last_motion,body=excluded.body
    WHERE (excluded.anchor_rev>r78_depot_motion.anchor_rev OR
     excluded.anchor_rev=r78_depot_motion.anchor_rev AND excluded.world_version=r78_depot_motion.world_version
      AND excluded.clock_revision=r78_depot_motion.clock_revision
      AND excluded.last_motion>=r78_depot_motion.last_motion)`).run(...args(s.scope),s.bay.key,s.anchorRev,s.revision,version,last.motion,body);
  if(result.changes!==1)throw Error('driving evidence conflict');
 }
 function activeCount(){
  return db.prepare(`SELECT COUNT(*) AS n FROM r78_depot_motion m
   LEFT JOIN r74_depot_parking p ON p.uid=m.uid AND p.cid=m.cid AND p.generation=m.generation AND p.epoch=m.epoch
   AND p.epoch_at=m.epoch_at AND p.title=m.title AND p.instance_id=m.instance_id
   WHERE p.rev IS NULL OR p.occupied=0 OR p.rev<m.anchor_rev+2`).get().n;
 }
 function erase(scope){return db.prepare('DELETE FROM r78_depot_motion WHERE '+where).run(...args(scope)).changes===1}
 return {get,put,transaction,activeCount,erase}
}
