// Managed preview adapter: existing job, presence, marker and wage authority.
// No production routes, lookup or credentials. Never use a persistent DB.
import {hash,readClock} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {readState} from '../development/society/storage.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {cleanerFirm,cleanerRole,cleanerLobbyRoom,cleanerAtLobby,jobAt,shiftMs} from '../site/city2d-jobs.js';
import {createCleanerLobbyShiftEvidence} from './cleaner-lobby-shift-evidence.mjs';
import {cleanerLobbyStain as stain} from './cleaner-lobby-work-order-fixture.mjs';

import {isolatedCleanerSceneReceipt} from './cleaner-scene-receipt.mjs';

export const cleanerDayjobPath='/api/world/society/cleaner-dayjob';
const internalOrigin='https://managed-cleaner-fixture.invalid',api='/api/world/world63/society';
const ink=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail=(reason,status=409)=>ink({error:reason},status);

export function createManagedCleanerDayjob(env,{database,managed,receiptReview=false}={}){
 if(env?.SOCIETY!=='sandbox'||database!==':memory:'||managed!==true||typeof env.db?.location!=='function'||env.db.location()!==null)
  throw Error('Cleaner dayjob requires a managed memory-only preview');
 const db=env.db,app=world63OwnerEntry({});
 const proofEnv={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_DB:env.XILE_DB,WORLD_CLOCK:env.WORLD_CLOCK};
 const receipts=db.prepare(`SELECT request_id,version,world_ms FROM society_receipts
  WHERE actor=? AND delta=0 AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='start'
  ORDER BY version DESC LIMIT 1`);
 const recent=db.prepare('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?');
 const shifts=new Map(),paid=new Map();
 const near=spot=>cleanerAtLobby(spot,true)&&Math.hypot(spot.x-stain.x,spot.y-stain.y)<=26;
 async function auth(req){
  const token=req.headers.get('cookie')?.split(/; */).find(s=>s.startsWith('trial_id='))?.slice(9);
  const actor=token&&db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .get(await hash(token),new Date().toISOString())?.user_id;
  return actor?{actor,token}:null
 }
 async function read(actor){
  const {state}=await readState(env.XILE_DB),person=state?.people[actor],firm=state?.firms[cleanerFirm];
  const members=person?.firm===cleanerFirm&&person?.role===cleanerRole&&firm?.staff.includes(actor)===true;
  const post=jobAt(firm,cleanerRole);
  const ok=post?.cleaning===true&&firm.open===true&&!firm.sealed;
  const work=members?person.work:null;
  const last=work?receipts.get(actor):null;
  return {available:ok,members,work,firm,post,last,generation:person?.generation??1,
   otherJob:person?.firm!=null&&!members,
   spot:recent.get(actor,Date.now()-5000),...await readClock(proofEnv)}
 }
 async function openShift(actor,q){
  if(!q.members||!q.available||!q.work||!q.last||q.work.last<q.last.world_ms)return null;
  const key=q.last.request_id+'@'+q.last.version;
  let data=shifts.get(actor);
  if(data?.key===key)return data;
  const bench=createCleanerLobbyShiftEvidence(async who=>{
   if(who!==actor)return null;
   const s=await read(who);
   if(!s.members||!s.available||!s.last||s.last.request_id+'@'+s.last.version!==key)return null;
   return {firm:cleanerFirm,role:cleanerRole,startReceipt:s.last.request_id,startVersion:s.last.version,active:!!s.work&&!s.work.done}
  });
  data={bench,key,generation:q.generation,observed:-1,duty:'cleaner-duty-'+crypto.randomUUID(),pay:'cleaner-pay-'+crypto.randomUUID()};
  shifts.set(actor,data);paid.delete(actor);return data
 }
 function paidProof(actor,q){
  if(!q.members||q.work)return null;
  const prior=paid.get(actor),data=shifts.get(actor);
  if(!data||data.generation!==q.generation)return null;
  if(prior)return prior;
  const receipt=db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').get(actor,data.pay);
  if(receipt?.delta!==q.post?.pay||!Number.isSafeInteger(receipt?.delta)||receipt.delta<=0)return null;
  const evidence={amount:receipt.delta};paid.set(actor,evidence);return evidence
 }
 async function syncMarker(actor,q){
  const data=await openShift(actor,q);
  if(data&&!q.work.done&&q.spot&&q.worldMs>data.observed){
   const result=await data.bench.sample(actor,{...q.spot,worldMs:q.worldMs,paused:q.paused});
   if(result.ok)data.observed=q.worldMs
  }
  return data
 }
 async function command(identity,type,request,more={}){
  const r=await app.fetch(new Request(internalOrigin+api,{method:'POST',
   headers:{origin:internalOrigin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',
    Cookie:'__Host-xile_session='+identity.token},body:JSON.stringify({type,request,...more})
  }),proofEnv);
  return {status:r.status,data:await r.json()}
 }
 function projection(q,data,receipt){
  return {available:q.available,sameEmployer:q.members===true,otherJob:q.otherJob===true,
   phase:receipt?'paid':q.work?.done?'awaiting-wage':q.work?'on-shift':q.members?'hired':'not-hired',
   near:near(q.spot),ready:q.work?.done===true&&q.work.elapsed===shiftMs,
   paused:q.paused,wage:q.post?.pay??null,
   marker:data?.bench.project(cleanerLobbyRoom)??{target:stain,phase:'available',visible:true},
   ...(receipt?{paid:receipt.amount}:{}),
   venue:'喜乐城营造社 · 一楼入口门厅'};
 }
 return {
  async initializeGuest(actor){
   const {state,version}=await readState(env.XILE_DB);
   if(!state){
    const clock=await readClock(proofEnv),head=create(clock.worldMs);
    head.people[actor]=newBlankPlayer();
    db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(head));
   }else if(!state.people[actor]){
    if(state.format===2)db.prepare("INSERT INTO society_entities VALUES('people',?,?,?)")
     .run(actor,version,JSON.stringify(newBlankPlayer()));
    else{
     state.people[actor]=newBlankPlayer();
     db.prepare('UPDATE society_world SET body=? WHERE singleton=1 AND version=?').run(JSON.stringify(state),version)
    }
   }
  },
  async view(req){
   const identity=await auth(req);
   if(!identity)return null;
   const q=await read(identity.actor),data=await syncMarker(identity.actor,q);
   return projection(q,data,paidProof(identity.actor,q))
  },
  async fetch(req){
   const u=new URL(req.url);
   if(u.pathname!==cleanerDayjobPath||u.search)return ink({},404);
   if(req.method!=='POST'&&req.method!=='GET')return ink({},405);
   const identity=await auth(req);if(!identity)return fail('请先进入受管预览。',401);
   const q=await read(identity.actor),data=await syncMarker(identity.actor,q),previous=paidProof(identity.actor,q);
   if(req.method==='GET'){
    const sceneCompletion=receiptReview===true&&q.members&&q.work&&!q.work.done
     ?await isolatedCleanerSceneReceipt(env,{actor:identity.actor,managed:true}).readCompletion():null;
    return ink({...projection(q,data,previous),...(sceneCompletion?{sceneCompletion}:{})});
   }
   if(req.headers.get('origin')!==u.origin||req.headers.get('content-type')!=='application/json')return ink({},403);
   const raw=await req.text();if(raw.length>100)return ink({},413);
   let op;try{const a=JSON.parse(raw);if(Object.keys(a).length!==1)throw Error();op=a.op}catch{return ink({},400)}
   if(!q.available||q.paused)return fail('门厅或世界时钟暂未开放。');
   let result;
   if(op==='apply'){
    if(q.members||q.otherJob)return fail('已有岗位，不能替换。');
    result=await command(identity,'apply','cleaner-apply-'+crypto.randomUUID(),{firm:cleanerFirm,role:cleanerRole});
   }else if(op==='start'){
    if(!q.members||q.work||!near(q.spot))return fail('请到营造社一楼入口门厅接班。');
    result=await command(identity,'start','cleaner-start-'+crypto.randomUUID());
    if(result.status===200)paid.delete(identity.actor);
   }else if(op==='claim'||op==='complete'){
    if(!data||q.work.done||!near(q.spot))return fail('请先到标记旁完成本班任务。');
    const item=await data.bench.dispatch(identity.actor,stain.id,op);
    if(!item.ok)return fail(item.code==='cleaning-in-progress'?'尚未清理完成，请保持在标记旁。':'工作点或本班回执待核实。');
    if(op==='complete')result=await command(identity,'duty',data.duty);
   }else if(op==='pulse'){
    if(!q.members||!q.work||!cleanerAtLobby(q.spot))return fail('当前不在接班门厅。');
    result=await command(identity,'pulse','cleaner-pulse-'+crypto.randomUUID());
   }else if(op==='pay'){
    if(previous)return ink(projection(q,data,previous));
    if(!data||!q.work.done||q.work.elapsed!==shiftMs||!near(q.spot))return fail('当前没有已完成且可领薪的本班。');
    result=await command(identity,'pay',data.pay);
    if(result.status===200){
     const settled=db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').get(identity.actor,data.pay);
     if(settled?.delta===q.post.pay)paid.set(identity.actor,{amount:settled.delta});
    }
   }else return ink({},400);
   if(result&&result.status!==200)return fail(result.data.error||'原岗位暂不可办理。',result.status);
   const current=await read(identity.actor);
   return ink(projection(current,await syncMarker(identity.actor,current),paidProof(identity.actor,current)))
  }
 }
}
