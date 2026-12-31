// Optional server-local controller for the explicitly closed, independently
// clocked single-role pilot. No production routing or new physical solver.
// Exact #385 fastStep is invoked for every single edge with the original
// authenticated request; its D1 primary sample/+100ms transaction remains.
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {hash} from './worker.mjs';
import {blocksOtherSimulationMotion} from './world63-isolated-simulation-intent.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';

export const continuousWalkPath='/api/world/world63/society/private-continuous-walk';
const internal='https://isolated-motion.internal',walkGate='bounded-writer-walk-v1';
const directions=['north','east','south','west'],delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const token=req=>{
 const c=(req.headers.get('cookie')??'').split(/;\s*/).filter(s=>s.startsWith('__Host-xile_session='));
 return c.length===1&&/^[A-Za-z0-9_-]{16,256}$/.test(c[0].slice(20))?c[0].slice(20):null;
};
const wallSQL="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const reply=(body,status=body.ok?200:409)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(code,status=409)=>reply({ok:false,code},status);
const epochSQL=`SELECT request_id||':'||world_ms AS epoch,command FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
// Independently verified authority and current physical cursor; input does
// not contain coordinates, sequence, speed, timestamps, health or owner IDs.
const cursorSQL=`WITH e AS (${epochSQL}),wall AS MATERIALIZED(SELECT ${wallSQL} AS at)
 SELECT i.domain,i.uid,i.cid,i.generation,e.epoch,w.version AS world_version,m.topology,m.revision,m.seq,m.receipt,m.x,m.y,m.motion_ms,
 wall.at AS wall_ms, a.anchor_wall_ms+m.motion_ms-a.anchor_motion_ms+340 AS first_due
 FROM isolated_motion_identity i CROSS JOIN e CROSS JOIN wall CROSS JOIN society_world w
 JOIN society_entities p ON p.kind='people' AND p.entity_id=i.uid AND p.revision<=w.version
 JOIN world63_bus_motion m ON m.uid=i.uid AND m.cid=i.cid AND m.generation=i.generation AND m.world_epoch=e.epoch
 JOIN isolated_clock_anchor a ON a.singleton=1 AND a.domain=i.domain AND a.epoch=e.epoch AND a.revision=m.revision
 JOIN sessions s ON s.user_id=i.uid AND s.token_hash=?5 AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE i.singleton=1 AND i.domain=?1 AND i.uid=?2 AND i.cid=?3 AND i.generation=?4
 AND w.singleton=1 AND e.command='initial-national-world' AND json_extract(w.body,'$.format')=2
 AND json_extract(p.body,'$.cid')=i.cid AND COALESCE(json_extract(p.body,'$.generation'),1)=i.generation
 AND COALESCE(json_extract(p.body,'$.health'),0)>=1 AND COALESCE(json_extract(p.body,'$.deceased'),0)=0
 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
 AND COALESCE(json_type(p.body,'$.incident'),'null')='null'
 AND COALESCE(json_type(p.body,'$.caravan'),'null')='null'
 AND COALESCE(json_type(p.body,'$.serverDrive'),'null')='null'
 AND COALESCE(json_type(p.body,'$.ride'),'null')='null'
 AND COALESCE(json_type(p.body,'$.tram'),'null')='null'
 AND COALESCE(json_type(p.body,'$.railJourney'),'null')='null'
 AND COALESCE(json_type(p.body,'$.metro2Journey'),'null')='null'
 AND COALESCE(json_type(p.body,'$.coastRide'),'null')='null'
 AND COALESCE(json_extract(p.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND m.lease IS NULL AND NOT EXISTS(SELECT 1 FROM world63_bus_wait WHERE receipt=m.receipt)
 AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL)
 AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
 AND NOT EXISTS(SELECT 1 FROM shop_admins)`;
const identityArgs=(a,digest)=>[a.domain,a.uid,a.cid,a.generation,digest];
const current=(job,row)=>row&&['domain','uid','cid','generation','epoch','world_version','topology','revision','seq','receipt','x','y','motion_ms'].every(k=>row[k]===job[k]);
const jobFields=`job_id,request_id,domain,uid,cid,generation,epoch,topology,revision,world_version,session_hash,
 direction,requested,completed,start_seq,seq,receipt,x,y,motion_ms,created_wall_ms,deadline_wall_ms,due_wall_ms,waits,pending,status`;
function snapshot(j,held=false){
 if(!j)return fail('walk-job-unavailable',404);
 const state=held&&j.status==='active'?'awaiting-auth':j.status;
 return reply({ok:true,state,jobId:j.job_id,direction:j.direction,requested:j.requested,completed:j.completed,
  seq:j.seq,x:j.x,y:j.y,waits:j.waits});
}
async function parse(req){
 if(req.method!=='POST'||req.headers.get('origin')!==internal||
  req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return null;
 const r=req.clone().body?.getReader();if(!r)return null;
 const limit=512;let n=0,s='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{for(;;){const {done,value}=await r.read();if(done)break;n+=value.byteLength;
  if(n>limit){await r.cancel();return null}s+=dec.decode(value,{stream:true})}
  return JSON.parse(s+dec.decode())}catch{return null}
}
const nonce=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{8,64}$/.test(s);
const matches=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));

export class ContinuousIsolatedWalk {
 constructor(owner){this.owner=owner;this.ctx=owner.ctx;this.env=owner.outer;this.db=this.env.WORLD63_PRIVATE_SIM_DB;this.running=null;this.foreground=false}
 enabled(){
  return this.env.WORLD63_ISOLATED_CONTINUOUS_WALK===walkGate&&this.env.WORLD63_EXCLUSIVE_FAST_WALK==='latency-fenced-v1'&&
   this.env.WORLD63_EXCLUSIVE_ROLLOUT==='single-pilot-isolated-v1'&&!this.env.XILE_DB&&
   !!this.env[isolatedD1ClockAuthority]&&!!this.db?.prepare&&typeof this.ctx?.waitUntil==='function'&&typeof this.owner.fastStep==='function';
 }
 q(sql,...v){return this.db.prepare(sql).bind(...v)}
 row(id){return this.q(`SELECT *,${wallSQL} AS wall_ms FROM isolated_continuous_walk_jobs WHERE job_id=?`,id).first()}
 active(){return this.db.prepare("SELECT *, "+wallSQL+" AS wall_ms FROM isolated_continuous_walk_jobs WHERE status IN ('active','awaiting-auth','paused')").first()}
 cursor(a,digest){return this.q(cursorSQL,...identityArgs(a,digest)).first()}
 async finish(id,status){
  await this.q(`UPDATE isolated_continuous_walk_jobs SET status=?,pending=0 WHERE job_id=? AND status IN ('active','awaiting-auth','paused') RETURNING job_id`,status,id).first();
  return this.row(id);
 }
 async reap(){
  // A cold DO no longer holds the original raw authentication envelope.
  // The database has atomically advanced both cursors if a prior step did
  // commit. Never replay a pending operation on a new owner lifetime.
  if(this.running)return;
  await this.db.prepare(`UPDATE isolated_continuous_walk_jobs
   SET status='timeout',pending=0 WHERE status IN ('active','awaiting-auth','paused') AND deadline_wall_ms<=${wallSQL}`).run()
 }
 async blocksOtherMutation(){
  if(!this.enabled())return false;
  await this.reap();return !!await this.active()
 }
 owns(j,a,digest){return j&&j.domain===a.domain&&j.uid===a.uid&&j.cid===a.cid&&j.generation===a.generation&&j.session_hash===digest}
 async named(a,digest,id){
  const j=await this.row(id);return this.owns(j,a,digest)?j:null
 }
 async auth(req){
  if(!this.enabled()||!await this.owner.init())return null;
  const raw=token(req);if(!raw)return null;
  const digest=await hash(raw),a=this.owner.a;
  // Check the original session before admitting the job, independently of
  // fastStep, which verifies it again in its own actual physical write.
  const s=await this.q("SELECT user_id FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')",digest,a.uid).first();
  return s?{a,digest,raw}:null
 }
 async start(auth,intent){
  const {a,digest,raw}=auth;
  await this.reap();
  // A real signed independent clock read initializes only the already
  // approved isolated anchor if necessary; no artificial physical sample.
  const sampled=await this.env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
  if(!sampled.ok)return fail('walk-clock-unavailable');
  const c=await this.cursor(a,digest);if(!c||![c.seq,c.x,c.y,c.motion_ms,c.wall_ms,c.first_due,c.world_version].every(nat))return fail('walk-cursor-unavailable');
  const old=await this.q(`SELECT * FROM isolated_continuous_walk_jobs WHERE domain=? AND uid=? AND cid=? AND generation=? AND epoch=? AND request_id=?`,
   a.domain,a.uid,a.cid,a.generation,c.epoch,intent.request).first();
  if(old)return this.owns(old,a,digest)&&old.direction===intent.direction&&old.requested===intent.steps?
   snapshot(old,this.running?.id!==old.job_id):fail('walk-request-conflict');
  if(await this.active())return fail('walk-active');
  const id=crypto.randomUUID();
  // Everything in the job, including original cursor, deadline and
  // session digest, is read/bound server-side, not supplied by the client.
  let saved;
  try{saved=await this.q(`WITH cursor AS (${cursorSQL})
   INSERT INTO isolated_continuous_walk_jobs(${jobFields})
   SELECT ?6,?7,domain,uid,cid,generation,epoch,topology,revision,world_version,?5,
    ?8,?9,0,seq,seq,receipt,x,y,motion_ms,wall_ms,wall_ms+25000,max(wall_ms,first_due),0,0,'active'
   FROM cursor WHERE (SELECT count(*) FROM isolated_continuous_walk_jobs)<512
   RETURNING job_id`,...identityArgs(a,digest),id,intent.request,intent.direction,intent.steps).first()}
  catch(e){return fail('walk-active-or-conflict')}
  if(!saved)return fail('walk-start-unavailable');
  const j=await this.row(id);
  this.launch(j,raw);
  return snapshot(j)
 }
 async resume(auth,id){
  await this.reap();const j=await this.named(auth.a,auth.digest,id);
  if(!j)return fail('walk-job-unavailable',404);
  if(!['active','awaiting-auth','paused'].includes(j.status))return snapshot(j);
  if(this.running)return this.running.id===id?snapshot(j):fail('walk-active');
  // Same still-valid original session is mandatory. Any role, epoch,
  // topology, version, receipt or cursor change ends this exact job.
  if(!current(j,await this.cursor(auth.a,auth.digest)))return snapshot(await this.finish(id,'conflict'));
  await this.q(`UPDATE isolated_continuous_walk_jobs SET status='active',pending=0
   WHERE job_id=? AND status IN ('active','awaiting-auth','paused') RETURNING job_id`,id).first();
  const resumed=await this.row(id);this.launch(resumed,auth.raw);
  return snapshot(resumed)
 }
 async pause(auth,id){
  const j=await this.named(auth.a,auth.digest,id);
  if(!j)return fail('walk-job-unavailable',404);
  if(this.running?.id===id){this.running.pause=true;await this.running.promise}
  return snapshot(await this.finish(id,'paused'))
 }
 async stop(auth,id){
  const j=await this.named(auth.a,auth.digest,id);
  if(!j)return fail('walk-job-unavailable',404);
  if(this.running?.id===id){
   // Stop before admission of another edge. An edge already inside its
   // atomic physical write may finish, then the reply reports that cursor.
   this.running.stop=true;await this.running.promise;
  }
  return snapshot(await this.finish(id,'stopped'))
 }
 launch(job,raw){
  if(this.running)throw Error('walk-runner-conflict');
  const run={id:job.job_id,stop:false,pause:false,promise:null};this.running=run;
  // Raw cookie is retained only in this bounded in-memory closure and is
  // never saved or logged. Every edge uses #385's authentic session check.
  const req=new Request(internal+'/api/world/world63/society/private-motion-pilot',{method:'POST',headers:{
   cookie:'__Host-xile_session='+raw,origin:internal,'content-type':'application/json','X-Xile-Map-Mode':'national-63'}});
  run.promise=this.pump(run,job,req).catch(()=>this.finish(run.id,'unavailable').catch(()=>null))
   .finally(()=>{if(this.running===run)this.running=null});
  this.ctx.waitUntil(run.promise);
 }
 async pump(run,job,req){
  for(;;){
   const j=await this.row(run.id);
   if(!j||j.status!=='active')return;
   if(run.stop||run.pause){await this.finish(run.id,run.stop?'stopped':'paused');return}
   if(j.wall_ms>=j.deadline_wall_ms){await this.finish(run.id,'timeout');return}
   if(j.due_wall_ms>j.wall_ms){await delay(Math.min(j.due_wall_ms-j.wall_ms,500));continue}
   if(this.owner.fencedBusy||this.foreground){await delay(100);continue}
   const c=await this.cursor(this.owner.a,job.session_hash);
   if(!c){
    const s=await this.q("SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')",job.session_hash,job.uid).first();
    await this.finish(run.id,s?'conflict':'session-ended');return
   }
   if(!current(j,c)){await this.finish(run.id,'conflict');return}
   if(run.stop||run.pause){await this.finish(run.id,run.stop?'stopped':'paused');return}
   const pending=await this.q(`UPDATE isolated_continuous_walk_jobs SET pending=1
    WHERE job_id=? AND status='active' AND pending=0 AND seq=? AND receipt=? AND ${wallSQL}>=due_wall_ms
    AND ${wallSQL}<deadline_wall_ms RETURNING job_id`,run.id,j.seq,j.receipt).first();
   if(!pending){const latest=await this.row(run.id);if(latest?.wall_ms>=latest.deadline_wall_ms){await this.finish(run.id,'timeout');return}
    await this.finish(run.id,'conflict');return}
   if(run.stop||run.pause){await this.finish(run.id,run.stop?'stopped':'paused');return}
   // A concurrent read-only owner call can be in progress while the
   // plan waits. Do not overlap it with the physical owner.
   while(this.foreground||this.owner.fencedBusy){
    const waiting=await this.row(run.id);
    if(!waiting||waiting.wall_ms>=waiting.deadline_wall_ms){await this.finish(run.id,'timeout');return}
    if(run.stop||run.pause){await this.finish(run.id,run.stop?'stopped':'paused');return}
    await delay(100)
   }
   if(run.stop||run.pause){await this.finish(run.id,run.stop?'stopped':'paused');return}
   this.owner.fencedBusy=true;
   let result;try{result=await (await this.owner.fastStep(req,{op:'step',direction:j.direction,sequence:j.seq+1})).json()}
   catch{result={ok:false,code:'walk-step-fence'}}
   finally{this.owner.fencedBusy=false}
   const after=await this.row(run.id);
   if(!after)return;
   if(after.completed===j.completed+1&&after.seq===j.seq+1&&after.pending===0){
    // Both cursors advanced atomically in the original physical receipt.
    // Even an absent response can never cause replay of this edge.
    if(after.status==='completed')return;
    continue
   }
   if(run.stop||run.pause){await this.finish(run.id,run.stop?'stopped':'paused');return}
   if(after.wall_ms>=after.deadline_wall_ms){await this.finish(run.id,'timeout');return}
   if(after.seq!==j.seq||after.receipt!==j.receipt||result?.ok){await this.finish(run.id,'conflict');return}
   if(['isolated-step-traffic-wait','isolated-step-deadline-or-race'].includes(result?.code)){
    // A collision or late candidate is not a movement. Recheck a fresh
    // physical sample later. Bound retries and never compress lost frames.
    await this.q(`UPDATE isolated_continuous_walk_jobs SET pending=0,waits=waits+1,
     due_wall_ms=${wallSQL}+450,status=CASE WHEN waits+1>=6 THEN 'blocked' ELSE 'active' END
     WHERE job_id=? AND status='active' AND pending=1 AND seq=? RETURNING job_id`,run.id,j.seq).first();
    continue
   }
   await this.finish(run.id,result?.code==='isolated-step-blocked'?'blocked':'unavailable');return
  }
 }
 async fetch(req){
  const u=new URL(req.url);
  if(!this.enabled()||u.origin!==internal||u.pathname!==continuousWalkPath||u.search||
   req.headers.get('X-Xile-Map-Mode')!=='national-63')return fail('not-open',404);
  try{
   const auth=await this.auth(req);if(!auth)return fail('walk-auth-required',401);
   if(req.method==='GET'){
    await this.reap();
    const {a,digest}=auth;
    const j=await this.q(`SELECT * FROM isolated_continuous_walk_jobs WHERE domain=? AND uid=? AND cid=? AND generation=? AND session_hash=?
     ORDER BY created_wall_ms DESC,job_id DESC LIMIT 1`,...identityArgs(a,digest)).first();
    return snapshot(j,this.running?.id!==j?.job_id)
   }
   const i=await parse(req);
   if(matches(i,['op','request','direction','steps'])&&i.op==='walkStart'&&nonce(i.request)&&directions.includes(i.direction)&&nat(i.steps)&&i.steps>=1&&i.steps<=64)
    return await this.start(auth,i);
   if(matches(i,['op','jobId'])&&nonce(i.jobId)){
    if(i.op==='walkResume')return await this.resume(auth,i.jobId);
    if(i.op==='walkStop')return await this.stop(auth,i.jobId);
    if(i.op==='walkPause')return await this.pause(auth,i.jobId)
   }
   return fail('invalid-walk-intent',400)
  }catch{return fail('walk-unavailable',503)}
 }
}

// Independent opt-in dispatch wrapper. The root may compose it around the
// existing shared owner; all other mutation paths are locked out while a
// job is active/awaiting authentication. It does not change other handlers.
export function continuousIsolatedWalkDispatch(owner){
 const walk=new ContinuousIsolatedWalk(owner);let busy=false;
 return {walk,async fetch(req){
  if(busy)return fail('isolated-owner-in-use');busy=true;
  try{
   const u=new URL(req.url);
   if(req.method!=='GET'&&u.pathname!==lakePath&&await blocksOtherSimulationMotion(owner.outer))return fail('simulation-command-active');
   if(u.origin===internal&&u.pathname===continuousWalkPath)return await walk.fetch(req);
   if(req.method!=='GET'&&await walk.blocksOtherMutation())return fail('walk-active');
   walk.foreground=true;try{return await owner.fetch(req)}finally{walk.foreground=false}
  }catch{return fail('walk-dispatch-unavailable',503)}
  finally{busy=false}
 },async alarm(){if(!await blocksOtherSimulationMotion(owner.outer)&&!await walk.blocksOtherMutation())return owner.alarm()}}
}
