import {verifiedDepotParkingPose} from './world63-depot-pose-validation.mjs';
import {hash} from './worker.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {permitted,fleet,parseFleetPlate} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,driveSurface,sweptDriveGround,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

// Lab-only authority. Not a route or a deployed migration; the live shared
// map currently does not produce authenticated terminal drive observations.
export const registeredParkingFixtureSchema=`
CREATE TABLE r74_depot_parking (
 uid TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL, epoch TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 title TEXT NOT NULL, instance_id TEXT NOT NULL, city INTEGER NOT NULL, model INTEGER NOT NULL, bay TEXT NOT NULL,
 x INTEGER NOT NULL, y INTEGER NOT NULL, heading REAL NOT NULL,
 rev INTEGER NOT NULL CHECK(rev>0), motion INTEGER NOT NULL, occupied INTEGER NOT NULL CHECK(occupied IN (0,1)),
 PRIMARY KEY(uid,cid,generation,epoch,epoch_at,title,instance_id)
);
CREATE UNIQUE INDEX r74_depot_exclusive_bay ON r74_depot_parking(epoch,epoch_at,bay) WHERE occupied=1;
CREATE UNIQUE INDEX r74_depot_exclusive_instance ON r74_depot_parking(epoch,epoch_at,instance_id) WHERE occupied=1;
CREATE TABLE r74_depot_frames (
 uid TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL, epoch TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 title TEXT NOT NULL, instance_id TEXT NOT NULL, event TEXT NOT NULL, op TEXT NOT NULL CHECK(op IN ('park','depart','issue')),
 rev INTEGER NOT NULL CHECK(rev>0), motion INTEGER NOT NULL, clock_revision INTEGER NOT NULL, world_version INTEGER NOT NULL,
 PRIMARY KEY(uid,cid,generation,epoch,epoch_at,title,instance_id,event),
 UNIQUE(uid,cid,generation,epoch,epoch_at,title,instance_id,rev)
);
`;
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(x);
const pose=p=>[p?.x,p?.y,p?.heading].every(Number.isFinite)&&Math.abs(p.heading)<=Math.PI*2;
const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const yaw=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const fail=code=>({ok:false,code});
const identity='uid=? AND cid=? AND generation=? AND epoch=? AND epoch_at=? AND title=? AND instance_id=?';

export function isolatedRegisteredParking({db,world,clock,observe}={}){
 if(!db?.prepare||!db?.exec||typeof world?.at!=='function'||![clock,observe].every(f=>typeof f==='function'))
  throw TypeError('SQLite, the map and trusted clock/scene providers are required');
 const get=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
 const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const x=f();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
 async function verifiedKey(req){
  const prefix='__Host-xile_session=';
  const token=req.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(prefix))?.slice(prefix.length);
  return token&&token.length>=16&&token.length<=512?hash(token):null;
 }
 function current(key){
  const c=clock();
  if(c?.protocol!=='world63-dual-phase-v1'||!([c.real,c.motion,c.worldMs,c.revision].every(ms))||
   !(c.paused===true&&c.rate===0||c.paused===false&&c.rate===1.5))return null;
  const epoch=get(`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0
   AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1)
    OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`);
  const h=get("SELECT version,json_extract(body,'$.now') AS worldNow FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2");
  if(!epoch||!ms(epoch.world_ms)||!ms(h?.version)||h.version<1||!ms(h.worldNow)||h.worldNow>c.worldMs)return null;
  const p=get(`SELECT u.id AS uid,e.body,
    (SELECT f.body FROM society_entities f WHERE f.kind='firms' AND f.entity_id=json_extract(e.body,'$.firm')) AS firm
   FROM sessions s JOIN users u ON u.id=s.user_id JOIN society_entities e
    ON e.kind='people' AND e.entity_id=u.id AND e.revision<=? WHERE s.token_hash=? AND s.expires_at>?`,h.version,key,new Date(c.real).toISOString());
  if(!p)return null;
  const me=JSON.parse(p.body);
  me.generation??=1;
  if(!id(me.cid)||!ms(me.generation)||me.generation<1||me.incident||me.suspended||me.deceased||me.lifeStatus==='deceased')return null;
  const firm=p.firm&&JSON.parse(p.firm);
  const title=activeDepotTitle({me,now:c.worldMs},i=>permitted(i,me,firm));
  const instance=me.caravan?.vehicleInstanceId;
  if(!title||parseFleetPlate(title.plate)?.city!==title.city||!vehicleInstanceId(instance))return null;
  return {c,epoch,version:h.version,uid:p.uid,cid:me.cid,generation:me.generation,title,instance,
   args:[p.uid,me.cid,me.generation,epoch.request_id,epoch.world_ms,title.key,instance]};
 }
 const row=a=>get('SELECT * FROM r74_depot_parking WHERE '+identity,...a.args);
 const walk=(x,y)=>!blocker('street',x,y,world,true);
 const close=(x,y)=>pose(x)&&pose(y)&&delta(x,y)<=1&&yaw(x.heading,y.heading)<=.02;
 const motion=(m,a,before)=>ms(m)&&m>before&&m<=a.c.motion&&a.c.motion-m<=500;
 function capture(a,key,op,old){
  const expected={op,event:key,uid:a.uid,cid:a.cid,generation:a.generation,epoch:a.epoch.request_id,epochAt:a.epoch.world_ms,
   version:a.version,revision:a.c.revision,title:a.title.key,vehicleInstanceId:a.instance,city:a.title.city,model:a.title.model,rev:old?.rev??0};
  const f=observe(Object.freeze({...expected}));
  if(!f||f.complete!==true||Object.keys(expected).some(k=>f[k]!==expected[k])||!motion(f.motion,a,old?.motion??-1))return null;
  return f;
 }
 function ground(a,f,samples){
  const shape=fleet[a.title.model]?.[4],model=models[shape];
  const clear=(x,y,h)=>!!driveSurface(world.at(x,y),x,y)&&clearDriveHull(world,model,x,y,h);
  const body=p=>({...roadVehicleFootprint({...p,angle:p.heading,shape}),level:'surface'});
  if(!model||!Array.isArray(f.swept)||f.swept.length>128||
   f.sweptFrom!==samples[0]?.motion||f.sweptThrough!==samples.at(-1)?.motion)return null;
  const obs=[];
  for(const b of f.swept){
   if(!pose(b)||!(b.halfLength>0&&Number.isFinite(b.halfLength))||!(b.halfWidth>0&&Number.isFinite(b.halfWidth))||
    !['surface','underpass'].includes(b.level))return null;
   obs.push({...b,c:Math.cos(b.heading),s:Math.sin(b.heading)});
  }
  for(let i=0;i<samples.length;i++){
   const p=samples[i],prev=samples[i-1];
   if(!pose(p)||!clear(p.x,p.y,p.heading)||obs.some(o=>stationaryRoadOverlap(body(p),o)))return null;
   if(prev&&(!sweptDriveGround(prev,p,clear)||roadVehicleContact(obs,body(prev),body(p))))return null;
  }
  return {clear,model,body,obs};
 }
 function write(a,event,op){
  const prior=row(a);
  if(get('SELECT 1 FROM r74_depot_frames WHERE '+identity+' AND event=?',...a.args,event))return fail('scene-replayed');
  if(op==='park'&&prior?.occupied===1||op==='depart'&&prior?.occupied!==1)return fail('wrong-parking-state');
  const f=capture(a,event,op,prior);
  if(!f)return fail('no-trusted-scene');
  const bay=chooseRegisteredDepotBay(world,a.title).pickup;
  if(!bay||f.bay!==bay.key||op==='depart'&&prior.bay!==bay.key)return fail('wrong-depot-bay');
  const m=p=>motion(p?.motion,a,prior?.motion??-1);
  let point;
  if(op==='park'){
   const {approach,halt,exit,onFoot}=f;
   if(![approach,halt,exit].every(m)||approach.motion>=halt.motion||exit.motion-halt.motion<120||
    exit.motion!==f.motion||approach.driver!==a.cid||halt.driver!==a.cid||exit.driver!==null||
    halt.speed!==0||exit.speed!==0||!close(halt,exit)||delta(approach,halt)<2||
    delta(approach,halt)>700*(halt.motion-approach.motion)/1000)return fail('not-stopped-and-exited');
   point=verifiedDepotParkingPose(world,a.title,bay.key,exit);
   const g=point&&ground(a,f,[approach,halt,exit]);
   if(!g||onFoot?.room!=='street'||onFoot.floor!==0||
    !vehicleDoor(exit,onFoot.x,onFoot.y,{halfWidth:g.model[1],walkable:walk,clear:g.clear}))
    return fail('invalid-physical-park');
   if(get(`SELECT 1 FROM r74_depot_parking WHERE epoch=? AND epoch_at=? AND bay=? AND
     (occupied=1 OR motion>=?) AND NOT (`+identity+')',a.epoch.request_id,a.epoch.world_ms,bay.key,f.motion,...a.args))
    return fail('bay-conflict');
  }else{
   const poses=f.poses;
   if(!Array.isArray(poses)||poses.length<3||poses.length>12||!poses.every(p=>m(p)&&p.driver===a.cid)||
    !close(poses[0],prior)||poses.at(-1).motion!==f.motion||
    poses.some((p,i)=>i&&(p.motion<=poses[i-1].motion||delta(p,poses[i-1])>700*(p.motion-poses[i-1].motion)/1000)))
    return fail('no-proven-departure');
   const g=ground(a,f,poses);
   const bayBody={x:bay.x,y:bay.y,c:Math.cos(bay.heading),s:Math.sin(bay.heading),halfLength:bay.length/2,halfWidth:bay.width/2,level:'surface'};
   if(!g||stationaryRoadOverlap(g.body(poses.at(-1)),bayBody))return fail('vehicle-still-in-bay');
   point=prior;
  }
  const out=run(`INSERT INTO r74_depot_parking VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT
   (uid,cid,generation,epoch,epoch_at,title,instance_id) DO UPDATE SET bay=excluded.bay,x=excluded.x,y=excluded.y,heading=excluded.heading,
    rev=excluded.rev,motion=excluded.motion,occupied=excluded.occupied
   WHERE r74_depot_parking.rev=? AND r74_depot_parking.motion<excluded.motion`,
   ...a.args,a.title.city,a.title.model,bay.key,point.x,point.y,point.heading,(prior?.rev??0)+1,f.motion,op==='park'?1:0,prior?.rev??0);
  if(out.changes!==1)return fail('parking-cas-conflict');
  run('INSERT INTO r74_depot_frames VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',...a.args,event,op,(prior?.rev??0)+1,f.motion,a.c.revision,a.version);
  return {ok:true,state:op==='park'?'parked':'departed'};
 }
 async function apply(request,op,event){
  if(request.method!=='POST'||!['park','depart'].includes(op)||!id(event))return fail('invalid-operation');
  const key=await verifiedKey(request);
  if(!key)return fail('sign-in-required');
  return tx(()=>{
   const a=current(key);
   if(!a||a.c.paused)return fail('authority-unavailable');
   return write(a,event,op);
  });
 }
 async function read(request){
  if(request.method!=='GET')return null;
  const key=await verifiedKey(request);
  const a=key&&current(key);
  if(!a)return null;
  const scope=await world63VisualReturnScope(null,a.uid,{generation:a.generation},a.epoch);
  const fresh=current(key);
  if(!scope||!fresh||a.args.some((v,i)=>fresh.args[i]!==v))return null;
  const p=row(fresh),{title}=fresh;
  const base={mode:'private-depot-parking-v1',scope,title:title.key,city:title.city,model:title.model};
  if(!p?.occupied)return {...base,state:p?'departed':'unrecorded'};
  const position=verifiedDepotParkingPose(world,title,p.bay,p);
  return position&&p.motion<=fresh.c.motion&&p.city===title.city&&p.model===title.model?
   {...base,state:'parked',bay:p.bay,pose:position}:{...base,state:'awaiting-scene'};
 }
 return {apply,read};
}
