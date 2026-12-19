import {readWorld63LakeSafetyFooting} from './world63-lake-exposure-candidate.mjs';

// Isolated game-state preview only: no HTTP handler, persisted receipt, or
// official environment. Neither client coordinates nor presence can be a source.
export const isolatedLakeSafetyPreview=Object.freeze({mode:'isolated-game-preview'});
const key=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(v);
const natural=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const sameLife=(a,b)=>!!a&&!!b&&a.actor===b.actor&&a.cid===b.cid&&a.generation===b.generation&&
 a.epochId===b.epochId&&a.epochAt===b.epochAt;
const sameFrame=(a,b)=>sameLife(a,b)&&a.version===b.version&&a.clockRevision===b.clockRevision&&a.now===b.now;
const waiting=()=>Object.freeze({mode:'pending-proof',visible:false,text:'等待核对游戏内水域状态。',canAsk:false,helpPending:false,temporarilyDown:false});
const downFrames=3; // game-play beats used by this isolated test; not wall time or a real-world model.

function context(head){
 const {actorKey,actor,epoch,version,clock}=head??{};
 const generation=actor?.generation??1;
 if(!key(actorKey)||!key(actor?.cid)||!natural(generation,1)||
    !key(epoch?.id)||!natural(epoch.at)||!natural(version,1)||
    clock?.paused!==false||!natural(clock.worldMs,epoch.at)||!natural(clock.revision)||
    actor?.deceased===true||actor?.lifeStatus==='deceased'||actor?.incident?.stage==='dead'||actor?.health===0)return null;
 return Object.freeze({actor:actorKey,cid:actor.cid,generation,epochId:epoch.id,epochAt:epoch.at,
  version,clockRevision:clock.revision,now:clock.worldMs});
}

function skill(head,who,from){
 const proof=head?.actor?.swimming;
 if(proof?.actorCid!==who.cid||proof.generation!==who.generation||
    !natural(proof.certifiedAt,who.epochAt,from)||typeof proof.trained!=='boolean')return 'unknown';
 return proof.trained?'trained':'untrained';
}

function present(state){
 const {region,enteredWater,helpPending,temporarilyDown,capability}=state;
 const v=(mode,text,visible=true)=>Object.freeze({mode,visible,text,canAsk:region==='deep'&&!helpPending,
  helpPending,temporarilyDown,capability});
 if(region==='dry')return enteredWater?v('safe-shore','已回到岸上。'):v('dry','',false);
 if(region==='shore')return v(enteredWater?'safe-shallows':'shallows',enteredWater?'已离开深水，当前在浅水。':'湖边浅水。');
 if(temporarilyDown)return v('temporarily-down',helpPending?'角色暂时倒地，游戏内求助待处理。':'角色暂时倒地，可请求游戏内协助。');
 if(helpPending)return v('awaiting-help','已登记游戏内求助，脱险尚未确认。');
 if(capability==='unknown')return v('deep-unknown','湖中深水 · 游泳资格未核实。');
 if(capability==='trained')return v('deep-trained','湖中深水 · 已核实游泳资格。');
 return v('deep-danger','湖中深水 · 当前面临游戏内危险。');
}

export function createWorld63LakeSafetyPreview({policy,officialWorld,readHead,lookup}={}){
 if(policy!==isolatedLakeSafetyPreview||typeof officialWorld?.at!=='function'||
    typeof readHead!=='function'||typeof lookup!=='function')throw Error('private isolated frame source required');
 let prior=null,operation=0;
 const clearOther=who=>{if(prior&&!sameLife(prior.who,who))prior=null};
 async function observe(frameId){
  if(!key(frameId))return waiting();
  const active=++operation;
  let head,who,settled,frame,foot;
  try{
   head=await readHead();who=context(head);
   if(active!==operation||!who)return waiting();
   frame=await lookup(Object.freeze({...who,op:'lake-safety-frame',frameId}));
   settled=await readHead();if(active!==operation)return waiting();
   const current=context(settled);clearOther(current);
   if(!sameFrame(who,current)||frame?.op!=='lake-safety-frame'||frame.frameId!==frameId||
      !sameFrame(who,frame.scope)||!natural(frame.sequence,1)||frame.motion?.at!==who.now||
      !natural(frame.motion?.from,who.epochAt,who.now-1))return waiting();
   if(prior&&sameLife(prior.who,who)){
    if(prior.frameId===frameId&&prior.sequence===frame.sequence&&sameFrame(prior.who,who))return present(prior);
    if(prior.frameId===frameId||frame.sequence<=prior.sequence||frame.motion.at<=prior.at||
       frame.motion.from<prior.at||who.version<prior.who.version||who.clockRevision<prior.who.clockRevision)return waiting();
   }
   foot=readWorld63LakeSafetyFooting(officialWorld,frame.motion);
  }catch{return waiting()}
  if(!foot)return waiting();
  const capability=skill(settled,who,frame.motion.from);
  const {region}=foot,isDeep=region==='deep',old=prior;
  const adjacentTime=!!old&&old.at===frame.motion.from;
  const joined=!!old&&old.end.every((n,i)=>n===foot.start[i]);
  const linked=adjacentTime&&joined&&old.who.clockRevision===who.clockRevision;
  // Each path is checked on its own; it must also start where the prior
  // accepted path ended. A fresh deep sample after a time gap starts a new
  // exposure only at that same footing. It cannot certify an earlier exit.
  if(old&&(adjacentTime||old.region==='deep')&&!joined)return waiting();
  if(old?.region==='deep'&&!isDeep&&!linked)return waiting();
  const contiguous=linked&&old.region==='deep'&&old.capability==='untrained'&&old.sequence+1===frame.sequence;
  const exposure=isDeep&&foot.completeDeep&&capability==='untrained'?(contiguous?old.exposure:0)+1:0;
  const enteredWater=isDeep||old?.region==='deep'||
   region==='shore'&&old?.region==='shore'&&old.enteredWater===true||
   region==='dry'&&(old?.region==='shore'||old?.region==='dry'&&old.enteredWater===true);
  prior={who,frameId,sequence:frame.sequence,at:frame.motion.at,end:foot.end,region,enteredWater,capability,exposure,
   helpPending:isDeep&&old?.region==='deep'&&old.helpPending===true,
   temporarilyDown:isDeep&&(old?.region==='deep'&&old.temporarilyDown===true||exposure>=downFrames)};
  return present(prior);
 }
 async function requestHelp(){
  const active=++operation;
  let who;
  try{who=context(await readHead())}catch{return waiting()}
  if(active!==operation)return waiting();
  clearOther(who);
  if(!prior||!sameFrame(who,prior.who))return waiting();
  if(prior.region==='deep'&&!prior.helpPending)prior={...prior,helpPending:true};
  return present(prior);
 }
 return Object.freeze({observe,requestHelp});
}

// Optional isolated-game presentation. It consumes the private projection,
// and does not post, call, dispatch outside the game or drive the character.
export function bindWorld63LakeSafetyPreview({panel,notice,help},loop){
 let renderVersion=0;
 const paint=state=>{
  panel.hidden=!state.visible;notice.textContent=state.text;
  help.disabled=!state.canAsk;help.hidden=!state.canAsk&&!state.helpPending;
 };
 const update=async read=>{
  const token=++renderVersion,result=await read();
  if(token===renderVersion)paint(result);
  return result;
 };
 help.addEventListener('click',()=>update(()=>loop.requestHelp()));
 return frameId=>update(()=>loop.observe(frameId));
}
