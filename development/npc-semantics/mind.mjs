// SHARK-03: internal only. LIFE supplies a server-witnessed event, not browser JSON.
// The caller resolves both Actor bindings and the session on each invocation.
// No new entity table, raw speech log, public roster mutation or AI call.
import {projectRelationship} from '../freedom/mind/relationship.mjs';
import {readState,writeState} from '../society/storage.mjs';
import {hash} from '../society/worker.mjs';
import {profile} from '../../site/city2d-reactions.js';
import {identity} from '../../site/city2d-routine.js';
const check=(ok,why)=>{if(!ok)throw Error('mind:'+why)};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x);
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const text=(x,n)=>typeof x==='string'&&[...x].length<=n&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(x);

async function scope({uid,viewer,npc,clock}){
 check(id(uid)&&id(viewer?.actorId)&&id(npc?.actorId)&&id(viewer.personId)&&id(npc.personId)
  &&viewer.personId!==npc.personId&&uid!==viewer.personId&&uid!==npc.personId
  &&viewer.actorId!==npc.actorId&&viewer.controller==='human'&&npc.controller==='npc'
  &&viewer.pending===false&&npc.pending===false,'binding');
 check(natural(clock?.worldMs)&&natural(clock.revision)&&typeof clock.paused==='boolean'
  &&(clock.rate===50||clock.paused&&clock.rate===0),'clock');
 return 'mind:'+await hash(JSON.stringify([viewer.personId,npc.personId]))+':'
}
async function latest({db,uid},key){
 const row=await db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id>=? AND request_id<? ORDER BY version DESC LIMIT 1')
  .bind(uid,key,key+'~').first();
 return row?JSON.parse(row.command).mind:null
}
export async function recall(ctx){
 const last=await latest(ctx,await scope(ctx));
 check(!last||last.worldMs<=ctx.clock.worldMs,'clock-behind');return last
}

// Utterance-only shape from c199435 src/meaning.mjs. No model output may
// supply trust, permissions, a world action, or a commitment.
function validate(e,ctx){
 check(e?.version===1&&natural(e.sourceRevision)&&e.sourceRevision>0&&id(e.eventId)
  &&natural(e.worldMs)&&e.worldMs<=ctx.clock.worldMs&&e.visibility==='private'
  &&e.personId===ctx.npc.personId&&e.peerId===ctx.viewer.personId&&id(e.scene),'witness');
 const m=e.meaning;
 check(m?.id===e.eventId&&Object.keys(m).length===5&&['clear','unclear'].includes(m.state)
  &&['request','offer','feedback','refusal','statement','unknown'].includes(m.intent)
  &&text(m.subject,100)&&text(m.condition,140)
  &&(m.state==='unclear'||m.subject.trim()&&m.intent!=='unknown'),'meaning');
 return hash(JSON.stringify([e.version,e.sourceRevision,e.worldMs,e.scene,m.state,m.intent,m.subject,m.condition]))
}
export async function remember(ctx,e){
 const key=await scope(ctx),{db,uid,npc,clock}=ctx;
 check(!clock.paused,'paused');
 const digest=await validate(e,ctx),request=key+e.eventId;
 const resident=identity(npc.personId);
 check(resident,'unmapped-resident');
 for(let i=0;i<5;i++){
  const row=await readState(db);
  check(row.state&&row.state.now<=clock.worldMs&&row.state.people[uid],'world');
  const seen=await db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,request).first();
  if(seen){
   const old=JSON.parse(seen.command);check(old.digest===digest,'event-conflict');return old.mind
  }
  const prev=await latest(ctx,key);
  check(!prev||prev.worldMs<=e.worldMs&&prev.sourceRevision<=e.sourceRevision,'stale');
  const m=e.meaning,uncertain=m.state==='unclear'||m.condition.trim()!=='';
  const bond=row.state.people[uid].streetBonds?.[npc.personId];
  const trust=prev?.relation??bond?.trust??0;
  check(Number.isInteger(trust)&&trust>=-5&&trust<=10,'relation');
  const relation=Math.min(10,trust+Number(!uncertain&&m.intent==='offer'));
  const intent=uncertain?'clarify':m.intent==='refusal'?'respect-boundary':
   m.intent==='request'&&relation<2&&profile(resident).impulse<.32?'consider':'acknowledge';
  // Existing receipt lookup deduplicates all prior event IDs, not only the
  // immediately previous event. Unclear speech does not update the profile.
  const relationship=uncertain?prev?.relationship:projectRelationship(prev?.relationship,{
   eventId:e.eventId,from:npc.personId,to:ctx.viewer.personId,worldMs:e.worldMs,kind:'conversation'});
  const mind={version:1,sourceRevision:e.sourceRevision,eventId:e.eventId,worldMs:e.worldMs,
   personId:npc.personId,visibility:'private',relation,intent,...(relationship?{relationship}:{})};
  const version=row.version+1;
  try{
   await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
    .bind(uid,request,JSON.stringify({digest,mind}),0,version,clock.worldMs),
    ...writeState(db,row.state,version,row.previous)]);
   return mind
  }catch(err){if(!/society_conflict|UNIQUE constraint failed: society_receipts/.test(err.message))throw err}
 }
 throw Error('mind:retry')
}
