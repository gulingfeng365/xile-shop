// Independent isolated mapped-target continuous route runner. No old
// private-motion endpoint, production grant, movement ledger or auto-resume.
// Every physical edge is the existing #1271 owner.act with its real receipt.
export const isolatedRouteWalkAuthority=Symbol('isolated route walk controller');
export const isolatedRouteWalkMarker='isolated-route-walk-v1';
const MARK='isolated-formal-interior-owner-v1',ID=/^[a-zA-Z0-9_-]{8,80}$/,N=n=>Number.isSafeInteger(n)&&n>=0;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const wallSQL="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const enc=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const no=(code,status=409)=>({ok:false,code,status,formalMutationEligible:false});
const terminal=['completed','stopped','conflict','timeout','blocked','uncertain'];
const snapshot=(j,cursorCurrent=false)=>j?{ok:true,cursorCurrent,scope:isolatedRouteWalkMarker,formalMutationEligible:false,jobId:j.job_id,state:j.status,target:j.target,requested:j.requested,completed:j.completed,seq:j.seq,room:j.room,x:j.x,y:j.y}:no('job-unavailable',404);
export const isolatedRouteWalkDDL=`
CREATE TABLE isolated_route_walk_job_v1(job_id TEXT PRIMARY KEY,request_id TEXT NOT NULL UNIQUE,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,epoch TEXT NOT NULL,epoch_at INTEGER NOT NULL,session_hash TEXT NOT NULL,plot TEXT NOT NULL,target TEXT NOT NULL,requested INTEGER NOT NULL CHECK(requested BETWEEN 1 AND 64),completed INTEGER NOT NULL DEFAULT 0 CHECK(completed>=0 AND completed<=requested),seq INTEGER NOT NULL,receipt TEXT NOT NULL,room TEXT NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,deadline INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN('active','paused','awaiting-auth','completed','stopped','conflict','timeout','blocked','uncertain')),pending TEXT UNIQUE);
CREATE UNIQUE INDEX isolated_route_walk_single_v1 ON isolated_route_walk_job_v1(uid) WHERE status IN('active','paused','awaiting-auth');
`;
export function createIsolatedRouteWalkController({authority,env,db,interiorOwner,authorize,subject,readTarget,waitUntil}={}){
 if(authority!==isolatedRouteWalkAuthority||env?.WORLD63_FORMAL_INTERIOR_FIXTURE!==MARK||env?.WORLD63_ISOLATED_ROUTE_WALK_FIXTURE!==isolatedRouteWalkMarker||env?.XILE_DB!==db||
    !subject||!ID.test(subject.uid)||!subject.cid||!N(subject.generation)||subject.generation<1||typeof subject.epochId!=='string'||!N(subject.epochAt)||!subject.plotId||
    !Array.isArray(subject.targets)||!subject.targets.length||!interiorOwner?.act||[authorize,readTarget,waitUntil].some(f=>typeof f!=='function'))return null;
 const one=(q,...v)=>db.prepare(q).bind(...v).first(),run=(q,...v)=>db.prepare(q).bind(...v).run();
 async function authenticate(req){
  const token=(req.headers.get('cookie')??'').split(/;\s*/).filter(s=>s.startsWith('__Host-xile_session='));
  if(token.length!==1||token[0].length<28||await authorize(req,env)!==subject.uid)return null;
  return sha(token[0].slice('__Host-xile_session='.length));
 }
 async function cursor(){
  return one(`SELECT h.seq,h.last_request receipt,f.room_after room,f.to_x x,f.to_y y,f.plot_id plot,f.operation,f.real_ms,f.lease_until
    FROM world63_formal_motion_heads h JOIN world63_formal_interior_frame_v1 f ON (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)
    JOIN world63_formal_motion_receipts r ON (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)=(r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)
    WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=? AND f.cid=h.cid AND f.generation=h.generation AND r.payload_hash=f.payload_hash AND h.seq=f.expected_seq+1`,subject.epochId,subject.epochAt,subject.uid,subject.cid,subject.generation);
 }
 const job=id=>one('SELECT *, '+wallSQL+' wall FROM isolated_route_walk_job_v1 WHERE job_id=?',id);
 const active=()=>one("SELECT *, "+wallSQL+" wall FROM isolated_route_walk_job_v1 WHERE uid=? AND status IN('active','paused','awaiting-auth')",subject.uid);
 const matches=(j,c)=>c&&j.seq===c.seq&&j.receipt===c.receipt&&j.room===c.room&&j.x===c.x&&j.y===c.y&&j.plot===c.plot;
 const snap=async j=>{
  const current=!!j&&matches(j,await cursor()),v=snapshot(j,current);
  if(j&&current){const t=await readTarget(j.plot,j.target);v.atTarget=!!t&&t.room===j.room&&t.position?.[0]===j.x&&t.position?.[1]===j.y}
  if(v.state==='completed')v.completionReason=v.atTarget?'destination':'step-limit';
  return v;
 };
 const owns=(j,d)=>j&&j.uid===subject.uid&&j.cid===subject.cid&&j.generation===subject.generation&&j.epoch===subject.epochId&&j.epoch_at===subject.epochAt&&j.session_hash===d;
 let running=null,serial=false;
 async function settle(id,status){await run("UPDATE isolated_route_walk_job_v1 SET status=?,pending=NULL WHERE job_id=? AND status IN('active','paused','awaiting-auth')",status,id);return await job(id)}
 // Explicitly reconcile durable original receipt, not the owner response or
 // client coordinates. Cold pending never retries a physical request.
 async function recover(j){
  if(!j||!j.pending)return j;
  const c=await cursor();
  if(c?.receipt===j.pending&&c.seq===j.seq+1&&c.room===j.room&&c.plot===j.plot&&['walk','hold'].includes(c.operation)){
   await run("UPDATE isolated_route_walk_job_v1 SET seq=?,receipt=?,room=?,x=?,y=?,completed=completed+?,pending=NULL,status='awaiting-auth' WHERE job_id=? AND pending=?",c.seq,c.receipt,c.room,c.x,c.y,Number(c.operation==='walk'),j.job_id,j.pending);
   return job(j.job_id);
  }
  return settle(j.job_id,'uncertain');
 }
 async function reap(){
  if(running)return;
  let j=await active();if(j&&j.deadline<=j.wall){j=await recover(j);if(!terminal.includes(j.status))await settle(j.job_id,'timeout')}
 }
 async function read(req){
  const d=await authenticate(req);if(!d)return no('not-authorized',403);
  let j=await active();if(!j)j=await one('SELECT *, '+wallSQL+' wall FROM isolated_route_walk_job_v1 WHERE uid=? ORDER BY rowid DESC LIMIT 1',subject.uid);
  if(!owns(j,d))return no('job-unavailable',404);
  // GET is observation only, never launches or mutates motion/job.
  const v=await snap(j);if(j.status==='active'&&running?.id!==j.job_id)v.state='awaiting-auth';return v;
 }
 async function pump(r,req){
  for(;;){
   let j=await job(r.id);if(!j||terminal.includes(j.status))return;
   if(r.stop||r.pause){await settle(r.id,r.stop?'stopped':'paused');return}
   if(j.deadline<=j.wall){await settle(r.id,'timeout');return}
   if(await authenticate(req)!==j.session_hash){await settle(r.id,'conflict');return}
   let c=await cursor();if(!matches(j,c)||c.lease_until>j.wall){await settle(r.id,'conflict');return}
   const target=await readTarget(j.plot,j.target);
   if(!target||target.room!==j.room||!Array.isArray(target.position)){await settle(r.id,'blocked');return}
   if(c.x===target.position[0]&&c.y===target.position[1]||j.completed>=j.requested){await settle(r.id,'completed');return}
   // Ordinary #1271 speed and temporal/physical gate unchanged. A stale
   // frame only gets a genuine stationary hold; never artificial catch-up.
   const op=j.wall-c.real_ms>1950?'hold':'walk';
   await pause(Math.max(125,op==='walk'?1100-(j.wall-c.real_ms):125));
   if(r.stop||r.pause){await settle(r.id,r.stop?'stopped':'paused');return}
   j=await job(r.id);c=await cursor();if(!matches(j,c)||j.status!=='active'||j.wall+1000>=j.deadline){await settle(r.id,'timeout');return}
   const id='route-'+crypto.randomUUID();
   const pending=await one("UPDATE isolated_route_walk_job_v1 SET pending=? WHERE job_id=? AND status='active' AND pending IS NULL AND seq=? AND receipt=? RETURNING job_id",id,r.id,j.seq,j.receipt);
   if(!pending){await settle(r.id,'conflict');return}
   const v=await interiorOwner.act(req,env,{op,requestId:id,expectedSeq:j.seq,plotId:j.plot,...(op==='walk'?{target:j.target}:{})});
   const after=await cursor();
   if(v?.code==='fresh-hold-required'&&matches(j,after)){
    await run("UPDATE isolated_route_walk_job_v1 SET pending=NULL WHERE job_id=? AND pending=?",r.id,id);continue;
   }
   if(v?.ok!==true||after?.receipt!==id||after.seq!==j.seq+1||after.room!==j.room||after.plot!==j.plot||after.operation!==op){
    // If there is a matching committed frame despite a lost response,
    // reconcile exactly once but never start another edge without consent.
    if(after?.receipt===id&&after.seq===j.seq+1){await recover(await job(r.id));return}
    await settle(r.id,'blocked');return;
   }
   const updated=await one("UPDATE isolated_route_walk_job_v1 SET seq=?,receipt=?,room=?,x=?,y=?,completed=completed+?,pending=NULL WHERE job_id=? AND pending=? AND status='active' RETURNING job_id",after.seq,after.receipt,after.room,after.x,after.y,Number(op==='walk'),r.id,id);
   if(!updated)return;
  }
 }
 function launch(id,req){const r={id,stop:false,pause:false};running=r;r.promise=pump(r,req).catch(()=>settle(id,'uncertain')).finally(()=>{if(running===r)running=null});waitUntil(r.promise)}
 async function command(req,intent){
  if(serial)return no('busy');serial=true;
  try{
   const d=await authenticate(req);if(!d)return no('not-authorized',403);
   if(!intent||!['start','pause','resume','stop'].includes(intent.op))return no('invalid-intent',400);
   const fields=intent.op==='start'?['op','requestId','target','steps']:['op','jobId'];
   if(Object.keys(intent).length!==fields.length||!fields.every(k=>Object.hasOwn(intent,k)))return no('invalid-intent',400);
   if(intent.op==='start'){
    if(!ID.test(intent.requestId)||!subject.targets.includes(intent.target)||!N(intent.steps)||intent.steps<1||intent.steps>64)return no('invalid-intent',400);
    const existing=await one('SELECT * FROM isolated_route_walk_job_v1 WHERE request_id=?',intent.requestId);
    if(existing)return owns(existing,d)&&existing.target===intent.target&&existing.requested===intent.steps?snap(existing):no('request-conflict');
    await reap();if(await active())return no('active-job');
    const c=await cursor(),t=await readTarget(subject.plotId,intent.target);
    if(!c||c.plot!==subject.plotId||c.room==='street'||c.room!==t?.room||c.lease_until>Date.now())return no('actual-interior-required');
    const id=crypto.randomUUID();
    await run('INSERT INTO isolated_route_walk_job_v1(job_id,request_id,uid,cid,generation,epoch,epoch_at,session_hash,plot,target,requested,seq,receipt,room,x,y,deadline,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, '+wallSQL+"+25000,'active')",
      id,intent.requestId,subject.uid,subject.cid,subject.generation,subject.epochId,subject.epochAt,d,subject.plotId,intent.target,intent.steps,c.seq,c.receipt,c.room,c.x,c.y);
    launch(id,req);return snap(await job(id));
   }
   if(!ID.test(intent.jobId))return no('invalid-intent',400);
   let j=await job(intent.jobId);if(!owns(j,d))return no('job-unavailable',404);
   if(terminal.includes(j.status))return snap(j);
   if(intent.op==='pause'||intent.op==='stop'){
    if(running?.id===j.job_id){running[intent.op]=true;await running.promise}
    return snap(await settle(j.job_id,intent.op==='stop'?'stopped':'paused'));
   }
   if(running)return snap(j);
   j=await recover(j);if(terminal.includes(j.status))return snap(j);
   if(j.deadline<=j.wall||!matches(j,await cursor()))return snap(await settle(j.job_id,'conflict'));
   await run("UPDATE isolated_route_walk_job_v1 SET status='active' WHERE job_id=?",j.job_id);launch(j.job_id,req);return snap(await job(j.job_id));
  }catch{return no('unavailable')}finally{serial=false}
 }
 return Object.freeze({read,command,blocksOtherMutation:async()=>{await reap();return !!await active()},scope:isolatedRouteWalkMarker,formalMutationEligible:false});
}
