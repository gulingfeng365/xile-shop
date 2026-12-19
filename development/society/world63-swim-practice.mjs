import {createWorld63SwimTrainingCandidate,isolatedSwimTrainingPolicy} from './world63-swim-training-candidate.mjs';
import {sceneCondition} from './player-scene-condition.mjs';

// A local game-only stage. Its grid is not the live city's map or movement authority.
export const isolatedSwimPracticePolicy=Object.freeze({mode:'isolated-swim-practice'});
const op='swim-training-result';
const stage=Object.freeze({stageId:'lake-practice-switches',issuerId:'isolated-practice-engine'});
const cells=Object.freeze(['.A~..','S~#~E','.~.B.']);
const labels=Object.freeze({'.':'空格',A:'检查点 A',B:'检查点 B',S:'起点','~':'练习水格','#':'阻挡',E:'终点'});
const direction=Object.freeze({up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]});
const allowed=new Set(['start','leave',...Object.keys(direction)]);
const initial=Object.freeze({x:0,y:1,progress:0});
const venue='practice';
// These fixed synthetic identities are the only choices. The formal site,
// its sessions and its account store are deliberately not dependencies.
const fake=(key,cid,generation,tag)=>Object.freeze({actor:Object.freeze({key,cid,generation}),scope:tag.repeat(64)});
const fixtures=Object.freeze({
 A:fake('practice-account-A','practice-CID-A',1,'a'),
 B:fake('practice-account-B','practice-CID-B',1,'b'),
 A_NEXT:fake('practice-account-A','practice-CID-A',2,'c')
});
const trustedPracticeSessions=new WeakMap(),sealedReceipts=new WeakSet();
const practiceEpoch=Object.freeze({id:'practice-epoch-A',at:1000});
const sameActor=(a,b)=>a?.key===b.key&&a.cid===b.cid&&a.generation===b.generation;
export function isWorld63PracticeFixture(actor,epoch){
 return epoch?.id===practiceEpoch.id&&epoch.at===practiceEpoch.at&&
  Object.values(fixtures).some(f=>sameActor(actor,f.actor));
}
export const isSealedWorld63PracticeReceipt=receipt=>sealedReceipts.has(receipt);

export function createWorld63SwimPractice(policy,fixtureId='A',ledger){
 if(policy!==isolatedSwimPracticePolicy||!Object.hasOwn(fixtures,fixtureId))throw Error('isolated game practice only');
 if(ledger!==undefined&&(!ledger||typeof ledger.read!=='function'||typeof ledger.record!=='function'||
    typeof ledger.revoke!=='function'))throw Error('isolated receipt ledger required');
 const {actor,scope}=fixtures[fixtureId];
 const epoch=practiceEpoch;
 const person=Object.freeze({cid:actor.cid,generation:actor.generation,health:74,fitness:50,
  vitals:Object.freeze({natural:19}),possessions:Object.freeze({keepsake:1})});
 let head={state:{now:epoch.at,people:{[actor.key]:person}},version:1,epoch,actorKey:actor.key,
  clock:{worldMs:epoch.at,revision:1}};
 function observed(){
  if(!ledger)return head;
  const saved=ledger.read(actor,epoch);
  const worldMs=Math.max(head.clock.worldMs,saved.latestMs);
  const {swimming:discard,...without}=head.state.people[actor.key];
  const living=saved.proof?{...without,swimming:saved.proof}:without;
  return {...head,clock:{...head.clock,worldMs},state:{...head.state,now:worldMs,
   people:{...head.state.people,[actor.key]:living},isolatedSwimTrainingReceipts:saved.receipts}};
 }
 const events=new Map();
 const propose=createWorld63SwimTrainingCandidate({policy:isolatedSwimTrainingPolicy,stage,
  readHead:observed,lookup:query=>events.get(query.eventId)});
 let run={...initial,phase:'ready',eventId:null},busy=false,message='按顺序点亮 A、B，再走到终点。';
 const scene=()=>{
  const source=observed();
  return Object.freeze({readOnly:true,visualReturnScope:scope,me:Object.freeze({cid:actor.cid,
   generation:actor.generation,sceneCondition:sceneCondition(source.state.people[actor.key],source.clock.worldMs)})});
 };
 const read=()=>{
  const source=observed(),current=source.state.people[actor.key];
  const receipts=Object.values(source.state.isolatedSwimTrainingReceipts??{});
  const trained=sceneCondition(current,source.clock.worldMs).swimTrained;
  const last=receipts.at(-1);
  return {venue,fixtureCharacter:actor.cid,grid:cells.map(s=>Array.from(s,c=>({symbol:c,label:labels[c]}))),
   phase:run.phase,position:{x:run.x,y:run.y},checkpoints:run.progress,qualification:trained?'trained':'unknown',
   health:current.health,shield:current.vitals.natural,message,
   receipt:last?{id:last.receiptId,outcome:last.outcome}:null,receiptCount:receipts.length};
 };
 function advance(){
  const prev=observed(),now=prev.clock.worldMs+1;
  head={...prev,version:prev.version+1,state:{...prev.state,now},clock:{...prev.clock,worldMs:now}};
 }
 async function seal(outcome){
  const {eventId}=run;
  if(!events.has(eventId))events.set(eventId,Object.freeze({eventId,op,...stage,
   actor,epoch,completedAt:head.clock.worldMs,verification:'verified',outcome}));
  const existing=events.get(eventId);
  if(existing.outcome!==outcome)throw Error('practice event already finalized');
  const proposal=await propose(eventId);
  if(proposal.proposed&&proposal.expectedVersion===head.version&&proposal.fence.actor.cid===actor.cid&&
    proposal.fence.actor.generation===actor.generation&&proposal.fence.epoch.id===epoch.id){
   sealedReceipts.add(proposal.receipt);
   if(ledger)ledger.record(proposal.receipt);
   head={...head,version:head.version+1,state:proposal.state};
  }else if(!proposal.replay)throw Error('practice qualification was not saved');
  run={...run,phase:outcome==='passed'?'passed':'incomplete'};
  message=outcome==='passed'?'演练完成，游戏内泳资已确认。':'本次演练未完成，不签发新泳资。';
  return read();
 }
 async function perform(action){
  if(!allowed.has(action))return {ok:false,state:read()};
  if(busy)return {ok:false,state:read()};
  if(action==='start'){
   if(run.phase==='active')return {ok:true,state:read()};
   run={...initial,phase:'active',eventId:'practice-'+fixtureId+'-'+crypto.randomUUID()};
   advance();message='先去检查点 A。';
   return {ok:true,state:read()};
  }
  if(run.phase!=='active')return {ok:true,state:read()};
  busy=true;
  try{
   if(action==='leave'){
    advance();return {ok:true,state:await seal('incomplete')};
   }
   const [dx,dy]=direction[action],x=run.x+dx,y=run.y+dy,tile=cells[y]?.[x];
   if(!tile||tile==='#'){
    message='这个格子走不过。';return {ok:true,state:read()};
   }
   const progress=tile==='A'&&run.progress===0?1:tile==='B'&&run.progress===1?2:run.progress;
   run={...run,x,y,progress};
   advance();
   if(tile==='E'&&progress===2)return {ok:true,state:await seal('passed')};
   message=tile==='E'?'还要按顺序完成 A、B。':progress===0?'先去检查点 A。':progress===1?'A 已完成，去检查点 B。':'A、B 已完成，去终点。';
   return {ok:true,state:read()};
  }finally{busy=false}
 }
 const ledgerScope=()=>ledger?.revoke(actor,epoch,observed().clock.worldMs);
 return Object.freeze({read,scene,perform,revokeQualification:ledgerScope});
}

// Test harness only. It creates and revokes opaque in-process fake sessions;
// no path lets HTTP callers select a fixture by posting a UID or character ID.
export function createWorld63SwimPracticeSessions(policy,{ledger}={}){
 if(policy!==isolatedSwimPracticePolicy)throw Error('isolated game practice only');
 const practices=new Map(),tokens=new Map(),prefix='practice_role=';
 const handle=Object.freeze({
  open(fixtureId){
   if(!Object.hasOwn(fixtures,fixtureId))throw Error('unregistered practice role');
   if(!practices.has(fixtureId))practices.set(fixtureId,createWorld63SwimPractice(policy,fixtureId,ledger));
   const token=crypto.randomUUID();
   tokens.set(token,practices.get(fixtureId));
   return token;
  },
  revoke(token){return tokens.delete(token)},
  revokeQualification(fixtureId){
   if(!ledger||!Object.hasOwn(fixtures,fixtureId))throw Error('isolated persistent fixture required');
   if(!practices.has(fixtureId))practices.set(fixtureId,createWorld63SwimPractice(policy,fixtureId,ledger));
   return practices.get(fixtureId).revokeQualification();
  }
 });
 trustedPracticeSessions.set(handle,req=>{
  const matching=(req.headers.get('cookie')??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(prefix));
  return matching.length===1?tokens.get(matching[0].slice(prefix.length)):null;
 });
 return handle;
}

// The only JSON input is an arrow/start/leave action; completion and identity
// are selected by the isolated simulator, never supplied in a request body.
export function createWorld63SwimPracticeHandler({html,sessions,ledger}){
 if(typeof html!=='string'||!html.includes('data-isolated-swim-practice'))throw Error('explicit practice page required');
 const resolve=sessions===undefined?null:trustedPracticeSessions.get(sessions);
 if(sessions!==undefined&&(!resolve||ledger!==undefined))throw Error('isolated fixture sessions required');
 const demo=resolve?null:createWorld63SwimPractice(isolatedSwimPracticePolicy,'A',ledger);
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
 const json=(body,status=200)=>Response.json(body,{status,headers});
 return async function handle(req){
  const url=new URL(req.url);
  if(req.method==='GET'&&url.pathname==='/practice')return new Response(html,{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  const reads=req.method==='GET'&&['/practice/state','/practice/scene-condition'].includes(url.pathname);
  const action=req.method==='POST'&&url.pathname==='/practice/action';
  if(!reads&&!action)return json({ok:false},404);
  const practice=resolve?resolve(req):demo;
  if(!practice)return json({ok:false},401);
  if(reads){
   if(url.pathname==='/practice/state')return json(practice.read());
   return resolve?json(practice.scene()):json({ok:false},404);
  }
  if(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/json'))
   return json({ok:false},403);
  let body;
  try{
   const raw=await req.text();if(raw.length>256)return json({ok:false},413);body=JSON.parse(raw);
  }catch{return json({ok:false},400)}
  if(!body||typeof body!=='object'||Object.keys(body).length!==1||!allowed.has(body.action))
   return json({ok:false},400);
  try{
   const result=await practice.perform(body.action);
   return json(result,result.ok?200:409);
  }catch{return json({ok:false},503)}
 };
}
