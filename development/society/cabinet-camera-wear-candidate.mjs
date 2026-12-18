// Candidate only: not imported by a game handler or asset. Caller must supply
// a freshly authenticated actor, committed world/loan snapshot and server-read
// condition/receipt. No effect or capture is done here.
const tag='fixture-public-camera-use-v1';
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>uint(n)&&n>0;
const word=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const requestId=s=>typeof s==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(s);
const exam=(f,a)=>a?.epochId===f.epochId&&a?.epochMs===f.epochMs&&a?.firm===f.firm&&a?.tool==='camera';
const validCondition=c=>uint(c?.value)&&positive(c?.max)&&c.value<=c.max;
const fail=code=>({ok:false,code});

export function planPublicCameraUse({state,actor,epoch,proof,id,condition,previous}={}){
 if(!word(actor)||!word(epoch?.request_id)||!uint(epoch.world_ms)||!requestId(id))return fail('no-current-proof');
 const p=Object.hasOwn(state?.people??{},actor)?state.people[actor]:null;
 if(!word(p?.cid)||!positive(p.generation)||p.deceased===true||p.lifeStatus==='deceased'||p.incident?.stage==='dead')
  return fail('no-current-proof');
 const h=p.carried;
 if(!uint(h?.firm)||!positive(h.ticket)||h.tool!=='camera'||(h.packed!==undefined&&h.packed!==false))
  return fail('no-active-loan');
 const f=state.firms?.[h.firm];
 if(h.firm%12!==11||f?.sector!==11||f.city!==Math.floor(h.firm/12)||f.loanTool?.actor!==actor||f.loanTool.ticket!==h.ticket)
  return fail('no-active-loan');
 const bound={epochId:epoch.request_id,epochMs:epoch.world_ms,firm:h.firm,tool:'camera',
  actor,cid:p.cid,generation:p.generation,ticket:h.ticket};
 if(!exam(bound,proof)||proof.actor!==bound.actor||proof.cid!==bound.cid||
    proof.generation!==bound.generation||proof.ticket!==bound.ticket)return fail('no-current-proof');
 if(!exam(bound,condition)||!validCondition(condition))return fail('unknown-condition');
 if(previous!=null){
  if(previous.tag!==tag||previous.id!==id||!exam(bound,previous)||
     previous.actor!==actor||previous.cid!==p.cid||previous.generation!==p.generation||previous.ticket!==h.ticket||
     !validCondition(previous)||previous.max!==condition.max)return fail('different-request-scope');
  // Return the original result, not a fresh capture or a projection of current stock.
  return {ok:true,replay:true,grantCapture:false,outcome:{value:previous.value,max:previous.max}};
 }
 if(condition.value===0)return {ok:false,code:'needs-service',outcome:{value:0,max:condition.max}};
 const value=condition.value-1,max=condition.max;
 return {ok:true,replay:false,grantCapture:true,outcome:{value,max},
  receipt:{tag,id,...bound,value,max}};
}
