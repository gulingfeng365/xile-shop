// Isolated passenger proof, not imported by any official Worker or UI.
import {createHmac,timingSafeEqual} from 'node:crypto';

const match=(a,b)=>a?.uid===b?.uid&&a?.cid===b?.cid&&a?.generation===b?.generation&&a?.scope===b?.scope;
const token=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,100}$/.test(v);
const whole=v=>Number.isSafeInteger(v)&&v>=0;
const json=(x,s=200)=>Response.json(x,{status:s,headers:{'Cache-Control':'private, no-store'}});
const stationOK=v=>typeof v?.name==='string'&&token(v.id)&&Number.isFinite(v.x)&&Number.isFinite(v.y);

export function createLocalTramPassage({isolation,line,from,to,railClock,authorize,clock,presence,db,secret}){
 if(isolation!=='memory-loopback-only'||db.prepare('PRAGMA database_list').all().some(r=>r.file)||
    !(secret instanceof Uint8Array)||secret.length<32)throw Error('non-production adapter only');
 if(!stationOK(from)||!stationOK(to)||from.id===to.id||line?.name!=='杏林 T1'||line.mode!=='有轨电车'||
    from.name!=='杏林广场'||to.name!=='杏林书院'||line.path[0]!==from.name||line.path[1]!==to.name||
    !Number.isFinite(line.seconds)||line.seconds<=0||typeof railClock!=='function')throw Error('wrong corridor');
 const get=db.prepare('SELECT payload,signature FROM tram_test_rides WHERE uid=? AND cid=? AND generation=? AND scope=?');
 const put=db.prepare('INSERT INTO tram_test_rides VALUES(?,?,?,?,?,?) ON CONFLICT(uid,cid,generation,scope) DO UPDATE SET payload=excluded.payload,signature=excluded.signature');
 const sign=s=>createHmac('sha256',secret).update(s).digest('hex');
 function signed(record){
  if(!record||!/^[a-f0-9]{64}$/.test(record.signature)||!timingSafeEqual(Buffer.from(record.signature,'hex'),Buffer.from(sign(record.payload),'hex')))return null;
  try{return JSON.parse(record.payload)}catch{return null}
 }
 const validateReceipt=(r,p)=>r&&match(p,r)&&r.route===line.name&&r.from===from.id&&r.to===to.id&&
  r.departure>=0&&r.arrival-r.departure===line.seconds*1000&&r.train==='sandbox-T1:'+r.departure;
 const sampled=(phase)=>{
  const pose=railClock(phase,1);
  const t=pose.phase*1000;
  if(!Number.isFinite(t)||!pose.waiting||t<400||t>3600)return null;
  // Adopt the existing outward animation's 4 s door interval and existing
  // route-leg duration. A dedicated *isolated* single car gets one identity
  // per such run; present production animation does not provide that ID.
  const departure=Math.round(phase-t+4000),arrival=departure+line.seconds*1000;
  if(!whole(departure)||!whole(arrival))return null;
  return {train:'sandbox-T1:'+departure,departure,arrival};
 };
 return async function tramPassage(request){
  const url=new URL(request.url);
  if(url.hostname!=='127.0.0.1'||url.pathname!=='/api/world/tram-passenger'||url.search)return json({code:'not-found'},404);
  const p=await authorize(request);
  if(!token(p?.uid)||!token(p?.cid)||!token(p?.scope)||!whole(p?.generation)||p.generation<1)return json({code:'role-required'},401);
  const now=clock();
  if(now?.protocol!=='world63-dual-phase-v1'||now.paused!==false||!whole(now.motionMs))return json({code:'motion-unavailable'},409);
  const row=get.get(p.uid,p.cid,p.generation,p.scope),prior=signed(row);
  if(row&&!validateReceipt(prior,p))return json({code:'receipt-invalid'},409);
  if(request.method==='GET'){
   if(!prior)return json({code:'not-onboard'},404);
   if(now.motionMs>=prior.arrival)return json({code:'past-stop'},409);
   return json({kind:'isolated-tram-passenger',receipt:prior,signature:row.signature,
    progress:Math.min(1,Math.max(0,(now.motionMs-prior.departure)/(prior.arrival-prior.departure)))});
  }
  if(request.method!=='POST'||request.headers.get('content-type')!=='application/json')return json({code:'expected-json-board'},405);
  let body;try{body=await request.json()}catch{return json({code:'invalid-board'},400)}
  if(body?.op!=='board'||!token(body.train)||Object.keys(body).length!==2)return json({code:'invalid-board'},400);
  // Re-observe authority after awaiting the body; reject a closed/changed clock.
  const current=clock();
  if(current?.protocol!=='world63-dual-phase-v1'||current.paused!==false||!whole(current.motionMs))return json({code:'motion-unavailable'},409);
  const currentRow=get.get(p.uid,p.cid,p.generation,p.scope),active=signed(currentRow);
  if(currentRow&&!validateReceipt(active,p))return json({code:'receipt-invalid'},409);
  if(active&&current.motionMs<active.arrival)return json({code:active.train===body.train?'already-onboard':'different-tram'},409);
  const train=sampled(current.motionMs),spot=presence(p);
  if(!train||train.train!==body.train)return json({code:'not-current-tram-at-door'},409);
  if(!match(spot,p)||spot.station!==from.id||spot.side!=='north'||spot.vehicle||
    !whole(spot.motionMs)||spot.motionMs>current.motionMs||current.motionMs-spot.motionMs>500||
    Math.hypot(spot.x-from.x,spot.y-from.y)>=29||!Number.isFinite(spot.x)||!Number.isFinite(spot.y))
   return json({code:'not-at-authorized-door'},409);
  const receipt={...train,uid:p.uid,cid:p.cid,generation:p.generation,scope:p.scope,
   route:line.name,from:from.id,to:to.id,boardedMotion:current.motionMs};
  const payload=JSON.stringify(receipt),signature=sign(payload);
  put.run(p.uid,p.cid,p.generation,p.scope,payload,signature);
  return json({kind:'isolated-tram-passenger',receipt,signature},201);
 };
}
