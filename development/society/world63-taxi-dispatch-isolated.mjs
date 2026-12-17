// Review-only. Neither fixture catalog nor scene provider is mounted.
import {hash} from './worker.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,driveSurface,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

export const taxiFixtureSchema=`
CREATE TABLE r57_taxi_operator (id TEXT PRIMARY KEY NOT NULL, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)));
CREATE TABLE r57_taxi_unit (
 id TEXT PRIMARY KEY NOT NULL, operator_id TEXT NOT NULL REFERENCES r57_taxi_operator(id),
 model TEXT NOT NULL, enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
);
CREATE TABLE r57_taxi_quote (
 id TEXT PRIMARY KEY NOT NULL, uid TEXT NOT NULL REFERENCES users(id), cid TEXT NOT NULL,
 generation INTEGER NOT NULL, epoch TEXT NOT NULL, epoch_at INTEGER NOT NULL,
 operator_id TEXT NOT NULL REFERENCES r57_taxi_operator(id),
 tariff TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0),
 stop TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL, destination TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE r57_taxi_order (
 quote TEXT PRIMARY KEY NOT NULL REFERENCES r57_taxi_quote(id), uid TEXT NOT NULL REFERENCES users(id),
 cid TEXT NOT NULL, generation INTEGER NOT NULL, unit TEXT NOT NULL REFERENCES r57_taxi_unit(id),
 driver TEXT NOT NULL, epoch TEXT NOT NULL, epoch_at INTEGER NOT NULL, expires INTEGER NOT NULL, motion INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('assigned','seated','arrived','cancelled','expired'))
);
CREATE UNIQUE INDEX r57_taxi_one_unit ON r57_taxi_order(unit) WHERE status IN ('assigned','seated');
CREATE UNIQUE INDEX r57_taxi_one_driver ON r57_taxi_order(driver) WHERE status IN ('assigned','seated');
CREATE UNIQUE INDEX r57_taxi_one_rider ON r57_taxi_order(uid) WHERE status IN ('assigned','seated');
CREATE TABLE r58_taxi_destination (
 quote TEXT PRIMARY KEY NOT NULL REFERENCES r57_taxi_quote(id), destination TEXT NOT NULL,
 x INTEGER NOT NULL, y INTEGER NOT NULL
);
CREATE TABLE r58_taxi_seat (
 quote TEXT PRIMARY KEY NOT NULL REFERENCES r57_taxi_order(quote), unit TEXT NOT NULL REFERENCES r57_taxi_unit(id),
 seat INTEGER NOT NULL CHECK(seat>=1), board_motion INTEGER NOT NULL, board_x INTEGER NOT NULL, board_y INTEGER NOT NULL,
 arrived_motion INTEGER, exit_x INTEGER, exit_y INTEGER
);
CREATE UNIQUE INDEX r58_taxi_exclusive_seat ON r58_taxi_seat(unit,seat) WHERE arrived_motion IS NULL;
`;
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(x);
const ms=x=>Number.isSafeInteger(x)&&x>=0;
const point=p=>[p?.x,p?.y].every(Number.isFinite);
const street=p=>point(p)&&p.room==='street'&&p.floor===0;
const pose=p=>point(p)&&Number.isFinite(p.heading)&&Math.abs(p.heading)<=Math.PI*2;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fail=code=>({ok:false,code});
export function isolatedTaxiDispatch({db,world,clock,observe,approvedTariff}){
 if(!db?.exec||typeof world?.at!=='function'||![clock,observe,approvedTariff].every(v=>typeof v==='function'))
  throw new TypeError('isolated dispatch requires trusted injected providers');
 const get=(s,...v)=>db.prepare(s).get(...v),run=(s,...v)=>db.prepare(s).run(...v);
 const walk=(x,y)=>!blocker('street',x,y,world,true);
 const pass=(m,x,y,h)=>!!driveSurface(world.at(x,y),x,y)&&clearDriveHull(world,m,x,y,h);
 const registered=(q,unit)=>get('SELECT model FROM r57_taxi_unit WHERE id=? AND operator_id=? AND enabled=1',unit,q.operator_id);
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE');
  try{const out=fn();db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}
 }
 async function token(req){
  const key='__Host-xile_session=';
  const v=req.headers.get('Cookie')?.split(/;\s*/).find(s=>s.startsWith(key))?.slice(key.length);
  return v&&v.length>=16&&v.length<=512?hash(v):null
 }
 function context(key,allowPaused){
  const c=clock();
  if(!c||c.protocol!=='world63-dual-phase-v1'||!([c.real,c.motion,c.revision].every(ms))||
   !(c.paused===false&&c.rate===1.5||allowPaused&&c.paused===true&&c.rate===0))return null;
  const e=get(`SELECT request_id AS epoch,world_ms AS epoch_at FROM society_receipts WHERE actor='' AND delta=0
    AND command='initial-national-world' AND
    ((request_id='national-initial-world.formal.v1' AND version=1) OR
     (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`);
  const head=get('SELECT version FROM society_world WHERE singleton=1');
  if(!e||!ms(e.epoch_at)||!ms(head?.version)||head.version<1)return null;
  const a=get(`SELECT s.user_id AS uid,p.body FROM sessions s JOIN society_entities p
   ON p.kind='people' AND p.entity_id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`,
   key,new Date(c.real).toISOString());
  const p=a?JSON.parse(a.body):null;
  if(!id(p?.cid)||!ms(p.generation)||p.generation<1||p.incident||p.suspended||p.deceased||p.lifeStatus==='deceased')return null;
  return {uid:a.uid,cid:p.cid,generation:p.generation,...e,version:head.version,c};
 }
 const scope=(q,a)=>[q.id,a.uid,a.cid,a.generation,a.epoch,a.epoch_at];
 function frame(op,q,a){
  const {uid,cid,generation,epoch,epoch_at,version,c}=a;
  const binding={op,quote:q.id,operator:q.operator_id,uid,cid,generation,epoch,epoch_at,version,revision:c.revision};
  const f=observe(Object.freeze({...binding}));
  if(!f||f.complete!==true||Object.keys(binding).some(k=>f[k]!==binding[k])||
   !ms(f.motion)||f.motion>c.motion||c.motion-f.motion>400)return null;
  return f;
 }
 function ready(q,a,o,op='board-read',target=q,verified=undefined){
  const f=verified??frame(op,q,a),v=f?.vehicle,p=op==='alight'?f?.exit:f?.passenger;
  const model=registered(q,o.unit)?.model;
  if(!f||!pose(v)||!Object.hasOwn(models,model)||v.id!==o.unit||v.driver!==o.driver||
    v.speed!==0||v.rightDoorOpen!==true||(op!=='alight'&&(!ms(v.seats)||v.seats===0))||
    !pose(v.before)||v.before.speed!==0||!ms(v.before.motion)||v.before.motion<o.motion||f.motion-v.before.motion<120||
    f.motion-v.before.motion>400||distance(v,v.before)>.5||
    Math.abs(Math.atan2(Math.sin(v.heading-v.before.heading),Math.cos(v.heading-v.before.heading)))>.015||
    !street(p)||distance(v,target)>85||distance(p,target)>85||
    f.obstaclesFrom!==v.before.motion||f.obstaclesThrough!==f.motion||
    !Array.isArray(f.swept)||f.swept.length>128)return fail('taxi-not-at-stop');
  const lateral=(p.y-v.y)*Math.cos(v.heading)-(p.x-v.x)*Math.sin(v.heading);
  const car={...roadVehicleFootprint({...v,angle:v.heading,shape:model}),level:'surface'};
  const door={x:p.x,y:p.y,c:1,s:0,halfLength:5,halfWidth:5,level:'surface'};
  if(lateral<=0||!vehicleDoor(v,p.x,p.y,{halfWidth:models[model][1],walkable:walk,clear:(x,y,h)=>pass(models[model],x,y,h)})||
    f.swept.some(b=>!pose(b)||!Number.isFinite(b.halfLength)||b.halfLength<=0||
    !Number.isFinite(b.halfWidth)||b.halfWidth<=0||!['surface','underpass'].includes(b.level)||
    [car,door].some(x=>stationaryRoadOverlap(x,{...b,c:Math.cos(b.heading),s:Math.sin(b.heading)}))))
   return fail('right-door-unavailable');
  return {ok:true,status:'door-ready',unit:o.unit}; // Readiness itself does not mutate.
 }
 const destination=q=>get('SELECT x,y FROM r58_taxi_destination WHERE quote=? AND destination=?',q.id,q.destination);
 // Private read adapter for Find a Place. Reuses the existing scoped quote,
 // price and independently observed dispatch context; never reserves anything.
 function finderOption(q,a){
  const target=destination(q),f=frame('finder-read',q,a),access=f?.pickupAccess;
  if(!target||!walk(target.x,target.y)||distance(q,target)<200||!f||!walk(q.x,q.y)||
     !street(f.passenger)||!walk(f.passenger.x,f.passenger.y)||
     !point(access?.from)||distance(access.from,f.passenger)>.5||
     !point(access?.to)||distance(access.to,q)>.5||
     access.stop!==q.stop||access.destination!==q.destination||access.walkable!==true||
     !Number.isFinite(access.distance)||access.distance<distance(f.passenger,q)||access.distance>600000||
     !Array.isArray(f.available)||f.available.length>64)return fail('pickup-or-dropoff-unverified');
  for(const v of f.available){
   if(!id(v?.unit)||!id(v?.driver)||v.accepted!==true||v.inService!==true||v.routeConfirmed!==true||
      v.stop!==q.stop||v.destination!==q.destination||!ms(v.seats)||!v.seats||!pose(v.pose))continue;
   const model=registered(q,v.unit)?.model;
   if(!Object.hasOwn(models,model)||!pass(models[model],v.pose.x,v.pose.y,v.pose.heading))continue;
   if(get("SELECT 1 ok FROM r57_taxi_order WHERE (driver=? OR unit=? OR uid=?) AND status IN ('assigned','seated')",
      v.driver,v.unit,a.uid))continue;
   // No account, driver, vehicle, or stale seat coordinates leave this read.
   return {ok:true,status:'available-option',mode:'出租车',quote:q.id,tariff:q.tariff,amount:q.amount,
    pickup:{id:q.stop,x:q.x,y:q.y},destination:q.destination,expires:q.expires}
  }
  return fail('no-confirmed-vehicle')
 }
 function board(q,a,o){
  const target=destination(q),f=frame('board',q,a);
  if(!target||distance(q,target)<200||!walk(target.x,target.y))return fail('dropoff-unverified');
  if(!f)return fail('taxi-not-at-stop');
  const door=ready(q,a,o,'board',q,f);
  if(!door.ok)return door;
  const model=registered(q,o.unit)?.model;
  const maxSeat=(fleet.find(row=>row[4]===model)?.[5]??0)-1; // Passenger seat numbers, driver seat excluded.
  if(f.alreadySeated!==false||!ms(f.seat)||f.seat<1||f.seat>maxSeat||f.seatEmpty!==true)return fail('seat-unavailable');
  const claim=get(`INSERT INTO r58_taxi_seat (quote,unit,seat,board_motion,board_x,board_y)
    VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING seat`,q.id,o.unit,f.seat,f.motion,f.vehicle.x,f.vehicle.y);
  if(!claim)return fail('seat-unavailable');
  if(run("UPDATE r57_taxi_order SET status='seated' WHERE quote=? AND status='assigned'",q.id).changes!==1)
   throw new Error('taxi seat CAS');
  return {ok:true,status:'seated',unit:o.unit,seat:claim.seat,replayed:false};
 }
 function ride(q,a,o,op,includeMotion=false){
  if(!o)return fail('no-assignment');
  const seat=get('SELECT * FROM r58_taxi_seat WHERE quote=? AND unit=?',q.id,o.unit);
  if(!seat)return fail('no-seat');
  if(o.status==='arrived'&&seat.arrived_motion!=null)return {ok:true,status:'arrived',unit:o.unit,
   exit:{x:seat.exit_x,y:seat.exit_y},replayed:true};
  if(o.status!=='seated'||seat.arrived_motion!=null)return fail('no-seat');
  const f=frame(op,q,a),v=f?.vehicle;
  const model=registered(q,o.unit)?.model;
  if(!f||!pose(v)||!Object.hasOwn(models,model)||!pass(models[model],v.x,v.y,v.heading)||
   f.motion<=seat.board_motion||v.id!==o.unit||v.driver!==o.driver||
   f.rideProof?.quote!==q.id||f.rideProof.seat!==seat.seat||f.rideProof.occupiedByCID!==a.cid||
   f.rideProof.fromMotion!==seat.board_motion||f.rideProof.continuous!==true)return fail('current-ride-unverified');
  if(op==='ride-read')return {ok:true,status:'seated',unit:o.unit,seat:seat.seat,follow:{
   x:v.x,y:v.y,heading:v.heading,...(includeMotion?{motion:f.motion}:{})
  }};
  const target=destination(q);
  if(!target||f.rideProof.arrivedAt!==q.destination||!street(f.exit)||
   distance(v,{x:seat.board_x,y:seat.board_y})<160||
   f.motion-seat.board_motion<Math.ceil(1000*distance(v,{x:seat.board_x,y:seat.board_y})/350))return fail('dropoff-unverified');
  const door=ready(q,a,o,'alight',target,f);
  if(!door.ok)return door;
  if(v.before.motion<seat.board_motion)return fail('dropoff-unverified');
  if(run(`UPDATE r58_taxi_seat SET arrived_motion=?,exit_x=?,exit_y=?
    WHERE quote=? AND unit=? AND arrived_motion IS NULL`,f.motion,f.exit.x,f.exit.y,q.id,o.unit).changes!==1||
   run("UPDATE r57_taxi_order SET status='arrived' WHERE quote=? AND status='seated'",q.id).changes!==1)
   throw new Error('taxi arrive CAS');
  return {ok:true,status:'arrived',unit:o.unit,exit:{x:f.exit.x,y:f.exit.y},replayed:false};
 }
 // The map may reload with no local itinerary ID. Resolve only the existing
 // server order belonging to the authenticated current world and character.
 // Hydration never drives the taxi, reserves a seat or writes a position.
 async function resumeMap(request){
  if(request.method!=='GET')return fail('invalid-operation');
  const key=await token(request);
  if(!key)return fail('sign-in-required');
  const a=context(key,true);
  if(!a)return fail('identity-or-world-unavailable');
  const {uid,cid,generation,epoch,epoch_at}=a;
  const scope=[uid,cid,generation,epoch,epoch_at];
  const rows=db.prepare(`SELECT * FROM r57_taxi_order
    WHERE uid=? AND cid=? AND generation=? AND epoch=? AND epoch_at=?
      AND (status='seated' OR (status='assigned' AND expires>?))
    LIMIT 2`).all(...scope,a.c.real);
  if(rows.length>1)return fail('ride-ambiguous');
  const order=rows[0];
  const base={ok:true,worldEpoch:epoch,epochAt:epoch_at,worldVersion:a.version,paused:a.c.paused};
  if(!order){
   // Informational receipt only; do not return a second point to move the
   // character or a cached set of vehicle coordinates on replay.
   const recent=get(`SELECT o.quote FROM r57_taxi_order o JOIN r58_taxi_seat s ON s.quote=o.quote AND s.unit=o.unit
    WHERE o.uid=? AND o.cid=? AND o.generation=? AND o.epoch=? AND o.epoch_at=? AND o.status='arrived'
      AND s.arrived_motion BETWEEN ? AND ?
    ORDER BY s.arrived_motion DESC LIMIT 1`,...scope,Math.max(0,a.c.motion-300000),a.c.motion);
   return recent?{...base,status:'arrived',quote:recent.quote}:{...base,status:'none'};
  }
  if(order.status==='assigned')return {...base,status:'awaiting-pickup',quote:order.quote};
  const seat=get('SELECT seat FROM r58_taxi_seat WHERE quote=? AND unit=? AND arrived_motion IS NULL',order.quote,order.unit);
  if(!seat)return fail('ride-seat-mismatch');
  const state={...base,quote:order.quote,unit:order.unit,seat:seat.seat};
  if(a.c.paused)return {...state,status:'paused-onboard'};
  const q=get(`SELECT * FROM r57_taxi_quote WHERE id=? AND uid=? AND cid=? AND generation=? AND epoch=? AND epoch_at=?`,
   order.quote,...scope);
  const live=q&&ride(q,a,order,'ride-read',true);
  return live?.ok&&live.follow?{...state,status:'riding',follow:live.follow}:{...state,status:'awaiting-scene'};
 }
 async function req(request,op,quoteId){
  if(op==='map-resume')return resumeMap(request);
  if(!id(quoteId)||!['request','cancel','board-read','board','ride-read','alight','finder-read'].includes(op)||
    (['board-read','ride-read','finder-read'].includes(op)?'GET':'POST')!==request.method)
   return fail('invalid-operation');
  const key=await token(request);
  if(!key)return fail('sign-in-required');
  const operation=()=>{
   const a=context(key,op==='cancel');
   if(!a)return fail('identity-or-world-unavailable');
   const q=get(`SELECT q.*,r.enabled FROM r57_taxi_quote q JOIN r57_taxi_operator r ON r.id=q.operator_id
    WHERE q.id=? AND q.uid=? AND q.cid=? AND q.generation=? AND q.epoch=? AND q.epoch_at=?`,
    ...scope({id:quoteId},a));
   if(!q)return fail('quote-unavailable');
   const o=get('SELECT * FROM r57_taxi_order WHERE quote=? AND uid=? AND cid=? AND generation=? AND epoch=? AND epoch_at=?',...scope(q,a));
   const pending=o?.status==='assigned'&&o.expires>a.c.real;
   if(op==='cancel'){
    if(o?.status==='cancelled')return {ok:true,status:'cancelled',replayed:true};
    if(!pending)return fail('no-assignment');
    run("UPDATE r57_taxi_order SET status='cancelled' WHERE quote=? AND status='assigned'",q.id);
    return {ok:true,status:'cancelled',replayed:false};
   }
   if(op==='ride-read'||op==='alight')return ride(q,a,o,op);
   if(op==='board'&&o?.status==='seated'){
    const seat=get('SELECT seat FROM r58_taxi_seat WHERE quote=? AND arrived_motion IS NULL',q.id);
    return seat?{ok:true,status:'seated',unit:o.unit,seat:seat.seat,replayed:true}:fail('no-seat');
   }
   if(op==='request'&&pending)return {ok:true,unit:o.unit,status:o.status,replayed:true};
   if(q.enabled!==1||q.expires<=a.c.real||!ms(q.amount)||q.amount===0)return fail('approved-fare-unavailable');
   const tariff=approvedTariff(Object.freeze({operator:q.operator_id,stop:q.stop,destination:q.destination,revision:a.c.revision}));
   if(tariff?.version!==q.tariff||tariff?.amount!==q.amount)return fail('approved-fare-unavailable');
   if(op==='finder-read')return o?fail('assignment-already-exists'):finderOption(q,a);
   if(op==='board-read')return pending?ready(q,a,o):fail('no-assignment');
   if(op==='board')return pending?board(q,a,o):fail('no-assignment');
   if(o)return fail('assignment-ended');
   const f=frame('request',q,a);
   if(!f||!street(f.passenger)||!walk(f.passenger.x,f.passenger.y)||!walk(q.x,q.y)||distance(f.passenger,q)>85||
      !Array.isArray(f.available)||f.available.length>64)return fail('pickup-unverified');
   run(`UPDATE r57_taxi_order SET status='expired' WHERE status='assigned'
    AND (expires<=? OR epoch<>? OR epoch_at<>?)`,a.c.real,a.epoch,a.epoch_at);
   for(const v of f.available){
    if(!id(v?.unit)||!id(v?.driver)||v.accepted!==true||v.inService!==true||v.routeConfirmed!==true||
       !ms(v.seats)||!v.seats||!pose(v.pose))continue;
    const model=registered(q,v.unit)?.model;
    if(!Object.hasOwn(models,model)||!pass(models[model],v.pose.x,v.pose.y,v.pose.heading))continue;
    const expires=Math.min(q.expires,a.c.real+120000);
    const out=get(`INSERT INTO r57_taxi_order VALUES(?,?,?,?,?,?,?,?,?,?,'assigned')
       ON CONFLICT DO NOTHING RETURNING unit`,q.id,a.uid,a.cid,a.generation,v.unit,v.driver,a.epoch,a.epoch_at,expires,f.motion);
    if(out)return {ok:true,unit:out.unit,status:'assigned',replayed:false};
   }
   return fail('no-confirmed-vehicle');
  };
  return ['board-read','ride-read','finder-read'].includes(op)?operation():transaction(operation);
 }
 return req;
}
