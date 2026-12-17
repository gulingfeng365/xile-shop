// Private engine fixture only. No route is exported to owner/live Worker.
import {DatabaseSync} from 'node:sqlite';
import {catalog} from '../../../site/city2d-catalog.js';
import {fleet,permitted} from '../../../site/city2d-fleet.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../../../site/city2d-physical-bus.js';
import {readState} from '../storage.mjs';
import {readClock} from '../worker.mjs';
import {taxiRoadSpec} from './site.mjs';

const id=s=>typeof s==='string'&&/^[-a-zA-Z0-9:]{1,80}$/.test(s);
const deny=code=>({ok:false,code});
const stop=9000;
function canonicalTaxi(state,driver,plate,now){
 const p=state?.people?.[driver],v=p?.caravan,model=v&&fleet[v.model]?.[4],kind=catalog[model]?.kit;
 if(!p||!v||v.city!==0||v.plate!==plate||v.rentedUntil||p.suspended||p.incident||p.ride||
  v.condition<10||!Number.isSafeInteger(v.insuredUntil)||v.insuredUntil<=now||
  !['taxi','hail'].includes(kind)||!permitted(v.model,p,state.firms[p.firm]))return null;
 return {plate,model,driver};
}
export function isolatedTaxiFixture({env,world,driver,plate,routeId='north-campus-taxi-verification'}){
 if(env?.SOCIETY!=='sandbox'||!env.db||typeof env.db.prepare!=='function')
  throw new Error('taxi fixture requires separately provisioned sandbox');
 const r=compilePhysicalBus(world,taxiRoadSpec);
 if(!r)throw new Error('vehicle envelope or curb approach failed');
 const db=new DatabaseSync(':memory:');
 db.exec(`
 CREATE TABLE location(uid TEXT PRIMARY KEY,station TEXT NOT NULL, x REAL NOT NULL,y REAL NOT NULL);
 CREATE TABLE dispatch(req TEXT PRIMARY KEY,unit TEXT NOT NULL UNIQUE,rider TEXT NOT NULL UNIQUE, start INTEGER NOT NULL,
  revision INTEGER NOT NULL, board INTEGER, arrived INTEGER);
 CREATE TABLE receipt(req TEXT PRIMARY KEY,rider TEXT NOT NULL,unit TEXT NOT NULL,from_stop TEXT NOT NULL,
  to_stop TEXT NOT NULL,boarded INTEGER NOT NULL, arrived INTEGER NOT NULL, distance_units INTEGER NOT NULL,
  settlement TEXT NOT NULL CHECK(settlement='tariff-unconfigured'));
 `);
 async function authority(){
  try{
   const clock=await readClock(env),state=(await readState(env.XILE_DB)).state;
   if(!state||!Number.isSafeInteger(clock.worldMs)||clock.worldMs<state.now||clock.revision==null)
    return deny('clock-or-world-unavailable');
   return {ok:true,clock,state,taxi:canonicalTaxi(state,driver,plate,clock.worldMs)};
  }catch{return deny('clock-or-world-unavailable')}
 }
 // Server-only scenario placement. There is no API to write these positions
 // and caller-supplied location fields do not participate in boarding.
 function standFixtureRider(uid,where=0){
  if(!id(uid)||!Number.isInteger(where)||!r.stations[where])throw new TypeError('test actor or station');
  const p=r.stations[where];
  db.prepare('INSERT OR REPLACE INTO location VALUES(?,?,?,?)').run(uid,p.name,p.footX,p.footY);
 }
 async function order({uid,request,destination}){
  const a=await authority();
  if(!a.ok)return a;
  if(a.clock.paused)return deny('paused');
  if(!id(uid)||!id(request)||destination!==r.stations[1].name||uid===driver||!a.state.people?.[uid])
   return deny('invalid-trip');
  const old=db.prepare('SELECT * FROM dispatch WHERE req=?').get(request);
  if(old)return old.rider===uid?{ok:true,replay:true,request,plate}:deny('request-owner-mismatch');
  if(!a.taxi)return deny('registered-taxi-unavailable');
  if(db.prepare('SELECT 1 FROM dispatch WHERE arrived IS NULL').get()||
    db.prepare('SELECT 1 FROM receipt').get())return deny('vehicle-not-available');
  try{
   db.prepare('INSERT INTO dispatch VALUES(?,?,?,?,?,NULL,NULL)').run(request,plate,uid,a.clock.worldMs,a.clock.revision);
  }catch{return deny('vehicle-not-available')}
  return {ok:true,request,plate,routeId,settlement:'tariff-unconfigured'};
 }
 function pose(d,clock,taxi){
  const render=(p,phase)=>({...p,phase,plate,shape:taxi.model,bus:false,kind:'taxi',
   vehicleId:plate,service:routeId});

  if(clock.revision!==d.revision||clock.worldMs<d.start)return null;
  const approach=r.legs[1].travel;
  let phase,state;
  if(d.board==null){
   const elapsed=(clock.worldMs-d.start)/50;
   if(elapsed<approach){state='approaching';phase=stop+r.legs[0].travel+stop+elapsed}
   else return render(compiledPhysicalBusAt(0,r),'at-pickup');
  }else{
   const elapsed=(clock.worldMs-d.board)/50;
   if(elapsed>=r.legs[0].travel)return render(compiledPhysicalBusAt(stop+r.legs[0].travel,r),'at-destination');
   state='riding';phase=stop+elapsed;
  }
  return render(compiledPhysicalBusAt(phase,r),state);
 }
 async function frame(uid,request){
  const a=await authority();if(!a.ok)return null;
  const d=db.prepare('SELECT * FROM dispatch WHERE req=? AND rider=?').get(request,uid);
  return d&&a.taxi?pose(d,a.clock,a.taxi):null;
 }
 async function board(uid,request){
  const a=await authority();
  if(!a.ok)return a;
  if(a.clock.paused)return deny('paused');
  if(!a.taxi)return deny('registered-taxi-unavailable');
  const d=db.prepare('SELECT * FROM dispatch WHERE req=? AND rider=?').get(request,uid);
  if(!d)return deny('wrong-rider');
  if(d.board!=null)return {ok:true,replay:true,charged:false};
  const spot=db.prepare('SELECT * FROM location WHERE uid=?').get(uid),v=pose(d,a.clock,a.taxi);
  if(v?.phase!=='at-pickup'||v.atStop!==spot?.station||Math.hypot(v.doorX-spot.x,v.doorY-spot.y)>64)
   return deny('not-at-verified-door');
  if(db.prepare('UPDATE dispatch SET board=? WHERE req=? AND rider=? AND board IS NULL').run(a.clock.worldMs,request,uid).changes!==1)
   return deny('seat-conflict');
  return {ok:true,replay:false,charged:false};
 }
 async function finish(uid,request){
  const previous=db.prepare('SELECT * FROM receipt WHERE req=? AND rider=?').get(request,uid);
  if(previous)return {ok:true,replay:true,receipt:{...previous},charged:false};
  const a=await authority();if(!a.ok)return a;
  if(a.clock.paused)return deny('paused');
  if(!a.taxi)return deny('registered-taxi-unavailable');
  const d=db.prepare('SELECT * FROM dispatch WHERE req=? AND rider=?').get(request,uid),v=d&&pose(d,a.clock,a.taxi);
  if(v?.phase!=='at-destination')return deny('not-arrived');
  const to=r.stations[1],from=r.stations[0],arrival=d.board+Math.ceil(r.legs[0].travel*50);
  try{
   db.exec('BEGIN IMMEDIATE');
   db.prepare("INSERT INTO receipt VALUES(?,?,?,?,?,?,?,?,'tariff-unconfigured')").run(request,uid,plate,from.name,to.name,d.board,arrival,Math.round(r.legs[0].length));
   db.prepare('UPDATE dispatch SET arrived=? WHERE req=? AND rider=?').run(arrival,request,uid);
   db.prepare('UPDATE location SET station=?,x=?,y=? WHERE uid=?').run(to.name,to.footX,to.footY,uid);
   db.exec('COMMIT');
  }catch{db.exec('ROLLBACK');return deny('receipt-conflict')}
  return {ok:true,replay:false,receipt:{...db.prepare('SELECT * FROM receipt WHERE req=? AND rider=?').get(request,uid)},charged:false};
 }
 return {standFixtureRider,order,frame,board,finish,stations:r.stations,
  duration:{approach:r.legs[1].travel,ride:r.legs[0].travel},close:()=>db.close()};
}
