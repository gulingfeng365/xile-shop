// Private single-life simulation. Wire sessionActor and the committed foot
// cursor from the same scene as the bus service. No public route, bootstrap,
// position report, client time, browser presence or migration.
import {coreI,coreJ,national,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,lakePace,lakeReturnPoint,parkLakeSurface} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {endurance} from '../../site/city2d-body.js';
import {footGait} from '../../site/city2d-journey-guide.js';
import {sceneCondition} from './player-scene-condition.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {readWaterExposure,waterClockRunning,preserveHeldWaterExposure} from './world63-water-hazard.mjs';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {stageWorld63LakeExposure} from './world63-lake-exposure-candidate.mjs';

const vectors=Object.freeze({north:[0,-1],south:[0,1],east:[1,0],west:[-1,0],hold:[0,0],help:[0,0],resume:[0,0]});
const fail=code=>({ok:false,code});
const scope='uid=? AND cid=? AND generation=? AND world_epoch=? AND topology=? AND revision=? AND lease IS NULL';
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const bounded=(p,a)=>p.cid===a.cid&&(p.generation??1)===a.generation&&integer(p.health)&&p.health>=1&&p.health<=100&&
 !p.incident&&!p.deceased&&p.lifeStatus!=='deceased'&&!p.combatKnockdown&&!p.ride&&!p.tram&&!p.busRide&&!p.railJourney&&
 !p.metro2Journey&&!p.coastRide&&!p.serverDrive&&!['custody','criminalHold','sentence'].includes(p.armory?.case?.stage);

export function createLakePatrol({trial,db,world,digest,sessionActor,clearPath,commitFence,allowAdjacent,preparedFoot,observeFailure,observeCommit}={}){
 if(!national||!trial?.uid||!trial.cid||!integer(trial.generation)||!trial.generation||
    !db?.prepare||!db.batch||typeof sessionActor!=='function'||typeof clearPath!=='function'||
    preparedFoot!==undefined&&(typeof preparedFoot!=='function'||typeof commitFence!=='function')||
    !/^[0-9a-f]{64}$/.test(digest)||!world?.at)return null;
 const {uid,cid,generation}=trial;
 const [u,v]=parkLakeSurface,left=(coreI+1)*width,top=streetTop(coreJ+1);
 const lake=world.at(left+u,top+v);
 if(!lake?.lake||lake.x!==left||lake.y!==top||parkLakeSurface.some((n,i)=>lake.water?.[i]!==n))return null;
 const safe=(x,y,final=false)=>{
  const tile=world.at(x,y);
  return !!tile&&!tile.network?.tunnel&&!pedestrianRoadPlace(tile,x,y)&&
   !blocker('street',x,y,world,true,!final);
 };
 // Call from the authoritative movement loop. Only the next direction and
 // expected sequence may come from the steering interface. The host keeps
 // ticking during assistance; a request for help is never proof of injury.
 return async function advance(request,env,intent){
  if(env?.XILE_DB!==db||!integer(intent?.sequence)||Object.keys(intent).length!==2||
     !Object.hasOwn(intent,'sequence')||!Object.hasOwn(intent,'direction')||
     typeof intent.direction!=='string'||!Object.hasOwn(vectors,intent.direction))return fail('invalid-intent');
  const {sequence,direction}=intent;
  let phase='read',sample=null,batchStart=null;
  try{
   const a=await sessionActor(request,env),c=a?.clock;sample=c;
   if(!a?.ok||!integer(a.expectedVersion)||!a.expectedVersion||a.uid!==uid||a.cid!==cid||a.generation!==generation||!a.worldEpoch||
      !waterClockRunning(c)||!integer(c.motionMs)||!integer(a.expectedVersion+1))return fail('trial-inactive');
   // processWorld may simulate a no-op without writing a new world head.
   // Only the server loop supplies that verified evaluation watermark.
   const head=a.lakeTick?.persistedAt??c.worldMs;
   if(!integer(head)||head>c.worldMs||a.lakeTick&&a.lakeTick.evaluatedAt!==c.worldMs)return fail('stale-simulation');
   const keys=[uid,cid,generation,a.worldEpoch,digest,c.revision];
   const cached=preparedFoot?.(a);
   const row=preparedFoot?cached:await db.prepare(`SELECT m.*,e.body AS person FROM world63_bus_motion m
    JOIN society_entities e ON e.kind='people' AND e.entity_id=m.uid
    JOIN society_world w ON w.singleton=1 AND e.revision<=w.version
    WHERE m.uid=? AND m.cid=? AND m.generation=? AND m.world_epoch=? AND m.topology=? AND m.revision=?
    AND m.lease IS NULL AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2`)
    .bind(...keys,a.expectedVersion,head).first();
   if(preparedFoot&&(!row||row.uid!==uid||row.cid!==cid||row.generation!==generation||
      row.world_epoch!==a.worldEpoch||row.topology!==digest||row.revision!==c.revision||row.lease!==null||
      row.version!==a.expectedVersion||row.processed!==head))return fail('prepared-foot-mismatch');
   if(!row||!integer(row.seq)||row.seq+1!==sequence||!integer(row.world_ms)||!integer(row.motion_ms)||
      !integer(row.x)||!integer(row.y))return fail('missing-or-stale-foot');
   const p=JSON.parse(row.person);
   if(!bounded(p,a))return fail('unavailable');
   const dt=c.motionMs-row.motion_ms,elapsed=c.worldMs-row.world_ms;
   // A missed interval is not evidence of swimming. Rebind the exact
   // saved pose without movement, damage or treatment before resuming.
   const resuming=direction==='resume';
   if(dt<100||resuming!==(dt>250)||elapsed<=0||Math.abs(elapsed-dt*c.rate)>c.rate+1)return fail('motion-gap');
   const from=world.at(row.x,row.y),start=lakeFooting(from,row.x,row.y);
   const exposure=readWaterExposure(p),condition=sceneCondition(p,row.world_ms,true);
   const severe=condition.waterRescue==='assisted-return';
   const ongoing=p.sceneHazard?.cid===cid&&p.sceneHazard.generation===generation&&
    p.sceneHazard.lakeAssist?.epoch===a.worldEpoch&&p.sceneHazard.lakeAssist?.receipt===row.receipt;
   if((direction==='help'||ongoing||severe)&&(!start||from!==lake))return fail('not-in-lake');
   // Judge fatigue at the committed foot before granting this step any rest.
   const body=endurance(p,row.world_ms,{...c,worldMs:row.world_ms,motionMs:row.motion_ms});
   const assist=!!start&&(direction==='help'||severe||ongoing||body.winded);
   const pace=footGait({stride:body}).walking*(assist?1:lakePace(start,condition.swimTrained));
   const limit=Math.floor(pace*dt/1000);
   let [dx,dy]=vectors[direction];
   if(assist&&!resuming){
    const land=lakeReturnPoint(lake,row.x,row.y,(x,y,final)=>world.at(x,y)===lake&&safe(x,y,final));
    if(!land)return fail('shore-blocked');
    const scale=Math.min(1,limit/Math.hypot(land.x-row.x,land.y-row.y));
    dx=Math.trunc((land.x-row.x)*scale);dy=Math.trunc((land.y-row.y)*scale);
   }else{
    dx*=limit;dy*=limit;
   }
   const x=row.x+dx,y=row.y+dy,to=world.at(x,y),end=lakeFooting(to,x,y);
   if(from!==lake&&(to!==lake||allowAdjacent)&&
      !allowAdjacent?.({from:{x:row.x,y:row.y},to:{x,y},resuming}))return fail('outside-park');
   if(start&&from!==lake||end&&to!==lake)return fail('outside-park');
   if(!resuming&&!start&&!end&&dx===0&&dy===0)return fail('dry-idle');
   const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)));
   for(let k=0;k<=count;k++)if(!safe(row.x+dx*k/count,row.y+dy*k/count))return fail('blocked');
   phase='clearance';
   if(await clearPath(a,{x:row.x,y:row.y},{x,y})!==true)return fail('occupied');
   const receipt='lake:'+crypto.randomUUID();
   let next=p;
   if(resuming&&a.lakeTick?.preserveHeldExposure===true&&start?.kind==='deep'&&end?.kind==='deep'&&
      x===row.x&&y===row.y&&!assist&&!severe){
    const held=preserveHeldWaterExposure(p,{kind:'exclusive-held-gap',cid,generation,from:row.world_ms,at:c.worldMs,motionGapMs:dt},c,world63LifePolicy);
    if(held.applied)next=held.actor;
   }
   if(!resuming&&start?.kind==='deep'&&end?.kind==='deep'&&!severe){
    const id=crypto.randomUUID();
    const trace={actor:uid,cid,generation,worldVersion:a.expectedVersion,clockRevision:c.revision,
     kind:'continuous-foot-immersion',room:'street',sequence:exposure.sequence+1,
     from:row.world_ms,at:c.worldMs,exposureId:id,segments:[{from:row.world_ms,to:c.worldMs,
      start:[row.x,row.y],end:[x,y],motion:dx||dy?'linear':'held'}]};
    const staged=await stageWorld63LakeExposure({state:{people:{[uid]:p},now:c.worldMs},version:a.expectedVersion},
     {clock:c,exposureId:id,policy:world63LifePolicy},{officialWorld:world,lookup:()=>trace});
    if(!staged.applied)return fail(staged.reason);
    next=staged.state.people[uid];
   }
   const landed=assist&&!end;
   if(landed&&severe){
    const care=applyWorld63SceneVitals(next,{kind:'care',care:'assisted-recovery',cid,generation,
     sequence:(next.sceneHazard.care?.sequence??0)+1,at:c.worldMs},c,world63LifePolicy);
    if(!care.applied)return fail(care.reason);
    next=care.actor;
   }
   const saving=!!end&&(assist||sceneCondition(next,c.worldMs,true).waterRescue==='assisted-return');
   if(saving||landed){
    const prior=next.sceneHazard;
    const hazard={...(prior?.cid===cid&&prior.generation===generation?prior:{}),cid,generation};
    if(saving)hazard.lakeAssist={epoch:a.worldEpoch,receipt};
    else delete hazard.lakeAssist;
    next={...next,sceneHazard:hazard};
   }
   // Single D1 batch. society_guard rejects a concurrent seat, stale
   // cursor, changed player or advanced world before any mutation.
   const version=a.expectedVersion+1;
   const session=a.lakeTick?.session;
   if(a.lakeTick&&(!session||!a.lakeTick.current()))return fail('revoked');
   const sessionCheck=session?' AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>?)':'';
   const sessionArgs=session?[session,uid,new Date().toISOString()]:[];
   // Optional internal isolated writer-clock gate. The existing public
   // candidate retains its original semantics. No HTTP caller can supply
   // this factory capability or any SQL.
   const gate=commitFence?commitFence({a,row,head,version}):{sql:'',args:[]};
   if(!gate||typeof gate.sql!=='string'||!Array.isArray(gate.args))return fail('clock-fence-unavailable');
   phase='commit';
   const nextBody=next===p?row.person:JSON.stringify(next);
   const statements=[
    db.prepare(`INSERT INTO society_receipts VALUES('',?,'tick',0,CASE WHEN
     EXISTS(SELECT 1 FROM world63_bus_motion WHERE `+scope+` AND seq=? AND receipt=? AND x=? AND y=? AND world_ms=? AND motion_ms=?)
     AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)
     AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?)${sessionCheck}${gate.sql}
     THEN ? ELSE -1 END,?)`).bind(receipt,...keys,row.seq,row.receipt,row.x,row.y,row.world_ms,row.motion_ms,
      uid,row.person,a.expectedVersion,head,...sessionArgs,...gate.args,version,c.worldMs),
    db.prepare('UPDATE world63_bus_motion SET seq=?,receipt=?,world_ms=?,motion_ms=?,x=?,y=? WHERE '+scope)
     .bind(sequence,receipt,c.worldMs,c.motionMs,x,y,...keys),
    ...(next===p?[]:[db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people' AND entity_id=?")
     .bind(version,nextBody,uid)]),
    db.prepare('UPDATE society_world SET version=? WHERE singleton=1').bind(version)
   ];
   batchStart=performance.now();
   const batchResults=await db.batch(statements);
   // Observe only after commit, never inside the sample-to-writer window.
   // Telemetry cannot turn a committed action into a reported failure.
   if(typeof observeCommit==='function'){
    try{observeCommit({batchStart,batchMs:Math.round(performance.now()-batchStart),batchResults,
      committedFoot:{seq:sequence,receipt,x,y,world_ms:c.worldMs,motion_ms:c.motionMs,person:nextBody,version}})}catch{}
   }
   return {ok:true,sequence,x,y,zone:end?.kind??'dry',assist:saving?'returning':landed?'ashore':null,
    condition:sceneCondition(next,c.worldMs,true)};
  }catch(error){
   if(typeof observeFailure==='function'){
    const msg=String(error?.message??error);
    const category=/society_conflict/i.test(msg)?'society-conflict':/constraint/i.test(msg)?'constraint':
     /too many|limit/i.test(msg)?'limit':/timeout|timed out/i.test(msg)?'timeout':
     /D1_ERROR|SQLITE|SQL logic/i.test(msg)?'database':'other';
    // Only fixed categories, bounded durations and the same D1 sample wall.
    // Never return an exception string, SQL, credentials or person data.
    try{await observeFailure({phase,category,sample,batchStart,batchMs:batchStart===null?null:Math.round(performance.now()-batchStart)})}catch{}
   }
   return fail('unconfirmed')
  }
 };
}
