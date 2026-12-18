// Dormant UI timing gate. No routing, POST, dispatch or synthetic outcome.
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const tag='world63-owned-game-call-foreground-v1';
const reasons=new Set(['现场险情','财物纠纷','请求协助']);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
function packet(value){
 const c=value?.call;
 if(value?.tag!==tag||!hex(value.pin)||!hex(value.scope)||!positive(value.version)||!natural(c?.at)||
    !reasons.has(c.reason)||typeof c.locationAttached!=='boolean')return null;
 const {at,reason,status,locationAttached}=c,call={at,reason,status,locationAttached};
 if(status==='review-assigned'){
  if(!locationAttached||!natural(c.assignedAt)||c.assignedAt<at)return null;
  call.assignedAt=c.assignedAt;
 }else if(status==='review-completed'){
  if(!locationAttached||!natural(c.completedAt)||c.completedAt<at)return null;
  call.completedAt=c.completedAt;
 }else if(status!=='awaiting-review')return null;
 return {pin:value.pin,scope:value.scope,version:value.version,call}
}

// Integration must call accept() only after a successful authenticated owned
// read for the visible panel, not after ordinary world/transport snapshots.
export function createWorld63GameCallForeground({visible,scope,read,hide,apply,prompt}){
 let proof=null,held=null,hiddenCycle=false,sequence=0;
 const current=()=>{const x=scope();return hex(x)?x:null};
 function reset(){
  sequence++;proof=held=null;hiddenCycle=false;
 }
 function accept(raw){
  if(hiddenCycle||!visible())return false;
  sequence++;
  const stamped=packet(raw),own=current();
  proof=stamped&&own===stamped.scope?{...stamped,own}:null;
  return !!proof;
 }
 function suspend(){
  if(hiddenCycle)return;
  sequence++;hiddenCycle=true;held=proof;proof=null;hide();
 }
 async function resume(){
  if(!hiddenCycle||!visible())return false;
  const expected=held,own=current(),n=++sequence;
  hiddenCycle=false;held=null;
  if(!own||expected?.own!==own){prompt();return false}
  let raw;
  try{raw=await read()}catch{}
  if(sequence!==n||hiddenCycle||!visible())return false;
  if(current()!==own){prompt();return false}
  const now=packet(raw);
  if(!now||now.scope!==own||now.pin!==expected.pin||now.version<expected.version||
    now.call.at!==expected.call.at||now.call.reason!==expected.call.reason||
    now.call.locationAttached!==expected.call.locationAttached){prompt();return false}
  proof={...now,own};apply(now.call);return true
 }
 return {accept,suspend,resume,reset}
}
