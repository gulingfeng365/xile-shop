// Source-only one-leg bus handoff. Reuse original physical fleet/seat owner.
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {surveyLine} from '../../site/city2d-apricot-network.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {serverCityFleet} from './world63-bus-fleet.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
export const formalBusHandoffAuthority=Symbol('formal-bus-handoff-v1');
const N=n=>Number.isSafeInteger(n)&&n>=0,T=s=>typeof s==='string'&&s.length>0&&s.length<=128,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fail=code=>({ok:false,code}),digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))),v=>v.toString(16).padStart(2,'0')).join('');
const key=a=>[a.uid,a.cid,a.generation,a.epoch.id,a.epoch.at];
const current=a=>a?.ok===true&&T(a.uid)&&T(a.cid)&&N(a.generation)&&a.generation>0&&T(a.epoch?.id)&&N(a.epoch?.at)&&N(a.expectedVersion)&&a.clock?.protocol==='world63-dual-phase-v1'&&a.clock.paused===false&&N(a.clock.motionMs)&&N(a.clock.worldMs)&&N(a.clock.revision);
const same=(a,b)=>current(a)&&current(b)&&JSON.stringify(key(a))===JSON.stringify(key(b))&&a.expectedVersion===b.expectedVersion&&a.clock.revision===b.clock.revision&&b.clock.motionMs>=a.clock.motionMs&&b.clock.motionMs-a.clock.motionMs<=100;
// Private consumers (including realtime/current formal location owners) must use this
// before exposing a canonical head. null means unknown, not permission.
export async function isFormalBusMotionOwned(db,s,authority){
 if(authority!==formalBusHandoffAuthority||!db?.prepare||!T(s?.uid)||!T(s?.cid)||!N(s?.generation)||!T(s?.epochId)||!N(s?.epochAt))return null;
 try{return !!await db.prepare('SELECT 1 FROM world63_bus_formal_handoff_v1 WHERE (uid,cid,generation,epoch_id,epoch_at)=(?,?,?,?,?) AND closed_receipt IS NULL').bind(s.uid,s.cid,s.generation,s.epochId,s.epochAt).first()}catch{return null}
}
export function createFormalBusHandoff({env,world,readSnapshot,readFootProof,readMotionContext,authorizeScope,numbers=[6],wall=Date.now,buildFleet=serverCityFleet},authority){
 if(authority!==formalBusHandoffAuthority||!env?.XILE_DB?.prepare||!world||[readSnapshot,readFootProof,readMotionContext,authorizeScope,wall,buildFleet].some(f=>typeof f!=='function')||!Array.isArray(numbers)||numbers.length!==1||numbers[0]!==6)return null;
 const db=env.XILE_DB,ground=world.busGroundRevision?.()??0,fleet=buildFleet({world,db,numbers,readSurface:sceneSurface(readSnapshot),prepareVerifiedRelease:prepareRelease});
 if(!fleet)return null;
 const work=surveyLine(world,apricotLines[5],new Map());let node;do{node=work.next()}while(!node.done);const table=node.value,first=table?.runs?.[0],platform=first&&table.points.get(first.from);if(!platform||first.r.key!=='apricot-city-v2/6/0')return null;
 const geometry=digest(['apricot-city-v2/verified-frame/1',ground,apricotLines,apricotTiming]);
 const allowed=async(req,actual)=>{if(actual!==env||actual.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1'||actual.XILE_DB!==db||ground!==(world.busGroundRevision?.()??0))return null;const a=await sessionActor(req,actual);let q;try{q=JSON.parse(actual.WORLD63_FORMAL_ENCOUNTER_SCOPE)}catch{return null}return current(a)&&q?.uid===a.uid&&q.cid===a.cid&&q.generation===a.generation&&q.epochId===a.epoch.id&&q.epochAt===a.epoch.at&&H(q.topologyHash)&&T(q.approvalId)&&await authorizeScope(req,actual,a)===true?a:null};
 const row=a=>db.prepare('SELECT * FROM world63_bus_formal_handoff_v1 WHERE (uid,cid,generation,epoch_id,epoch_at)=(?,?,?,?,?) AND closed_receipt IS NULL').bind(...key(a)).first();
 async function context(a){const q=await readMotionContext(env,a.uid);return q?.clockRunning===true&&q.actorCid===a.cid&&q.actorGeneration===a.generation&&q.epochId===a.epoch.id&&q.epochAt===a.epoch.at&&q.worldVersion===a.expectedVersion&&H(q.topologyHash)&&q.map===world?q:null;}
 const seat=async a=>db.prepare('SELECT r.* FROM world63_confirmed_bus_rides r JOIN world63_bus_motion m ON m.lease=r.lease_id WHERE r.uid=? AND r.cid=? AND r.generation=? AND r.world_epoch=? AND r.delivered_motion_ms IS NULL').bind(a.uid,a.cid,a.generation,a.worldEpoch).first();
 async function start(req,a){
  const prior=await row(a);if(prior)return {ok:true,replay:true,mode:'bus-owner'};
  const q=await context(a),f=q&&await readFootProof(env,a.uid);
  if(!q||f?.source!=='server-owned-motion-receipt'||f.uid!==a.uid||f.actorCid!==a.cid||f.actorGeneration!==a.generation||f.epochId!==a.epoch.id||f.epochAt!==a.epoch.at||f.worldVersion!==a.expectedVersion||f.topologyHash!==q.topologyHash||f.room!=='street'||!Array.isArray(f.position)||f.position.length!==2||!f.position.every(Number.isSafeInteger)||!N(f.receiptRevision)||!f.receiptRevision||!T(f.receiptId)||f.position[0]!==platform.x||f.position[1]!==platform.y)return fail('current-formal-foot-at-first-platform-required');
  const again=await allowed(req,env),q2=again&&await context(again);
  if(!same(a,again)||q2?.topologyHash!==q.topologyHash)return fail('formal-scope-changed');
  const id=crypto.randomUUID(),g=await geometry;
  const result=await db.prepare(`INSERT INTO world63_bus_formal_handoff_v1(handoff_id,uid,cid,generation,epoch_id,epoch_at,topology_hash,head_seq,head_receipt,origin_x,origin_y,world_version,world_ms,motion_ms,clock_revision,bus_geometry,created_real_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING handoff_id`).bind(id,...key(again),q.topologyHash,f.receiptRevision,f.receiptId,...f.position,again.expectedVersion,again.clock.worldMs,again.clock.motionMs,again.clock.revision,g,wall()).first();
  return result?{ok:true,replay:false,mode:'bus-owner'}:fail('formal-foot-race');
 }
 async function prepareRelease({request:req,env:actual,actor:a,held,mode,frameId,surfaceToken,worldMs,motionMs,groundRevision}){
  if(actual!==env||!['door','recovered'].includes(mode)||!T(frameId)||!T(surfaceToken)||!N(worldMs)||!N(motionMs)||!N(groundRevision)||groundRevision!==ground)return false;
  const b=await row(a),q=b&&await context(a);if(!q||q.topologyHash!==b.topology_hash||held.geometry_digest!==b.bus_geometry||held.clock_revision!==a.clock.revision)return false;
  const check=await allowed(req,env),q2=check&&await context(check);
  if(!same(a,check)||q2?.topologyHash!==b.topology_hash||motionMs>check.clock.motionMs||check.clock.motionMs-motionMs>100||worldMs>check.clock.worldMs)return false;
  const from=wall(),receipt='bus-arrival:'+held.lease_id,hash=await digest(['formal-bus-exit-v2',b.handoff_id,held.lease_id,mode,frameId,surfaceToken,groundRevision,a.expectedVersion,worldMs,motionMs,held.curb_x,held.curb_y]);
  const prepared=await db.prepare(`INSERT INTO world63_bus_formal_arrival_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(handoff_id) DO UPDATE SET frame_id=excluded.frame_id,surface_token=excluded.surface_token,mode=excluded.mode,ground_revision=excluded.ground_revision,world_version=excluded.world_version,world_ms=excluded.world_ms,motion_ms=excluded.motion_ms,clock_revision=excluded.clock_revision,x=excluded.x,y=excluded.y,payload_hash=excluded.payload_hash,created_real_ms=excluded.created_real_ms,expires_real_ms=excluded.expires_real_ms
 WHERE world63_bus_formal_arrival_v1.lease_id=excluded.lease_id AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE r.lease_id=excluded.lease_id AND r.delivered_motion_ms IS NOT NULL)
 RETURNING handoff_id`).bind(b.handoff_id,held.lease_id,frameId,surfaceToken,mode,groundRevision,a.expectedVersion,worldMs,motionMs,a.clock.revision,held.curb_x,held.curb_y,receipt,hash,from,from+1500).first();
  return !!prepared
 }
 async function advance(req,a,b){
  const held=await seat(a);if(!held)return fail('not-riding');
  const observed=await fleet.resume(req,env);if(!observed.ok||observed.state!=='awaiting-exit')return observed;
  const done=await fleet.release(req,env);if(!done.ok)return done;
  const closed=await db.prepare('SELECT closed_receipt FROM world63_bus_formal_handoff_v1 WHERE handoff_id=?').bind(b.handoff_id).first();
  return closed?.closed_receipt==='bus-arrival:'+held.lease_id?{ok:true,state:'arrived',stop:done.stop,canonicalArrival:true,recovered:done.recovered===true}:fail('canonical-arrival-unconfirmed');
 }
 let busy=false;
 async function action(req,actual,intent,cap){
  if(cap!==formalBusHandoffAuthority||busy||!intent||typeof intent.op!=='string')return fail('bus-owner-unavailable');
  busy=true;try{const a=await allowed(req,actual);if(!a)return fail('scope-denied');
   if(intent.op==='start'&&Object.keys(intent).length===1)return await start(req,a);
   const b=await row(a);if(!b)return fail('formal-bus-owner-inactive');
   if(intent.op==='cancel'&&Object.keys(intent).length===1){
    const h=b.handoff_id,mark='cancel:'+h;
    const batch=await db.batch([db.prepare(`UPDATE world63_bus_formal_handoff_v1 SET closed_receipt=? WHERE handoff_id=? AND closed_receipt IS NULL
    AND EXISTS(SELECT 1 FROM world63_bus_motion m WHERE (m.uid,m.cid,m.generation,m.world_epoch,m.x,m.y)=(world63_bus_formal_handoff_v1.uid,world63_bus_formal_handoff_v1.cid,world63_bus_formal_handoff_v1.generation,world63_bus_formal_handoff_v1.epoch_id||':'||world63_bus_formal_handoff_v1.epoch_at,world63_bus_formal_handoff_v1.origin_x,world63_bus_formal_handoff_v1.origin_y) AND m.lease IS NULL)
    AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides r WHERE (r.uid,r.cid,r.generation,r.world_epoch)=(world63_bus_formal_handoff_v1.uid,world63_bus_formal_handoff_v1.cid,world63_bus_formal_handoff_v1.generation,world63_bus_formal_handoff_v1.epoch_id||':'||world63_bus_formal_handoff_v1.epoch_at) AND r.delivered_motion_ms IS NULL)
    RETURNING handoff_id`).bind(mark,h),
    db.prepare(`DELETE FROM world63_bus_wait WHERE receipt IN (SELECT m.receipt FROM world63_bus_motion m JOIN world63_bus_formal_handoff_v1 b ON (m.uid,m.cid,m.generation,m.world_epoch)=(b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at) WHERE b.handoff_id=? AND b.closed_receipt=? AND m.lease IS NULL)`).bind(h,mark),
    db.prepare(`DELETE FROM world63_bus_motion WHERE lease IS NULL AND EXISTS(SELECT 1 FROM world63_bus_formal_handoff_v1 b WHERE b.handoff_id=? AND b.closed_receipt=? AND (world63_bus_motion.uid,world63_bus_motion.cid,world63_bus_motion.generation,world63_bus_motion.world_epoch,world63_bus_motion.x,world63_bus_motion.y)=(b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at,b.origin_x,b.origin_y))`).bind(h,mark)]);
    return batch?.[0]?.results?.[0]?.handoff_id===h?{ok:true,state:'cancelled-at-original-foot'}:fail('cannot-cancel-after-movement-or-board');
   }
   if(intent.op==='status'&&Object.keys(intent).length===1)return await fleet.status(req,env);
   if(intent.op==='wait'&&Object.keys(intent).length===3&&intent.route===first.r.key&&N(intent.sequence))return await fleet.wait(req,env,{route:intent.route,sequence:intent.sequence});
   if(intent.op==='board'&&Object.keys(intent).length===3&&intent.route===first.r.key&&N(intent.sequence))return await fleet.board(req,env,intent.route,intent.sequence);
   if(intent.op==='advance'&&Object.keys(intent).length===1)return await advance(req,a,b);
   // No arbitrary coordinate, fare, external licence, or separate walk owner.
   return fail('invalid-bus-intent');
  }catch{return fail('bus-owner-conflict')}finally{busy=false}
 }
 async function readMode(req,actual,cap){if(cap!==formalBusHandoffAuthority)return null;try{const a=await allowed(req,actual);return a&&await row(a)?{mode:'bus-owner',canonicalHeadVisible:false}:null}catch{return null}}
 // Private scheduler only; never mount capture to public HTTP.
 async function capture(req,actual,route,cap){if(cap!==formalBusHandoffAuthority||busy)return fail('bus-owner-unavailable');busy=true;try{const a=await allowed(req,actual);return a&&await row(a)?await fleet.capture(req,actual,route):fail('scope-denied')}finally{busy=false}}
 // Actual original scheduler observes the real door even if no browser session.
 async function observeOffline(actual,cap){
  if(cap!==formalBusHandoffAuthority||busy||actual!==env||actual.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1')return fail('bus-owner-unavailable');
  busy=true;try{const scope=JSON.parse(actual.WORLD63_FORMAL_ENCOUNTER_SCOPE),g=await geometry;
   if(!T(scope?.uid)||!T(scope.cid)||!N(scope.generation)||!T(scope.epochId)||!N(scope.epochAt)||!H(scope.topologyHash)||!T(scope.approvalId))return fail('scope-denied');
   const bad=await db.prepare(`SELECT 1 FROM world63_confirmed_bus_rides r LEFT JOIN world63_bus_formal_handoff_v1 b ON (b.uid,b.cid,b.generation,b.epoch_id||':'||b.epoch_at)=(r.uid,r.cid,r.generation,r.world_epoch) AND b.closed_receipt IS NULL
 WHERE r.geometry_digest=? AND r.delivered_motion_ms IS NULL AND (b.handoff_id IS NULL OR (b.uid,b.cid,b.generation,b.epoch_id,b.epoch_at,b.topology_hash)<>(?,?,?,?,?,?)) LIMIT 1`).bind(g,scope.uid,scope.cid,scope.generation,scope.epochId,scope.epochAt,scope.topologyHash).first();
   if(bad)return fail('scope-denied');return await fleet.observeArrivals(actual)
  }catch{return fail('observer-unavailable')}finally{busy=false}
 }
 return Object.freeze({action,readMode,capture,observeOffline})
}

export const formalBusHandoffPath='/api/world/world63/society/formal-bus-v1';
export function createProtectedFormalBusHttp(owner,authority){
 if(authority!==formalBusHandoffAuthority||typeof owner?.action!=='function')throw Error('private bus owner required');
 const reply=(d,status=d.ok?200:409)=>Response.json(d,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
 return async(req,env)=>{
  try{const u=new URL(req.url);if(u.pathname!==formalBusHandoffPath||u.search||u.protocol!=='https:'||req.headers.get('X-Xile-Map-Mode')!=='national-63')return reply(fail('invalid-bus-scope'),404);
   if(req.method==='GET')return reply(await owner.action(req,env,{op:'status'},authority));
   if(req.method!=='POST'||req.headers.get('origin')!==u.origin||['same-site','cross-site'].includes(req.headers.get('sec-fetch-site'))||req.headers.get('content-type')!=='application/json')return reply(fail('invalid-origin'),403);
   const reader=req.body?.getReader();if(!reader)return reply(fail('invalid-body'),400);let n=0,bytes=[];for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>512){await reader.cancel();return reply(fail('invalid-body'),413)}bytes.push(value)}const buffer=new Uint8Array(n);let off=0;for(const b of bytes){buffer.set(b,off);off+=b.length};let input;try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer))}catch{return reply(fail('invalid-body'),400)}
   const result=await owner.action(req,env,input,authority);return reply(result,result.code==='scope-denied'?403:result.ok?200:409)
  }catch{return reply(fail('bus-owner-unavailable'),503)}
 }
}
