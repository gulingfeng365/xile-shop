// Scope-bound original metro2 receipt metadata only; no route/price/seat change.
import {createHash} from 'node:crypto';
// Existing metro2 ticket owner; bind *new accepted* source receipts only.
export function createMetro2ActualReceipt(){
 const text=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim();
 const n=x=>Number.isSafeInteger(x)&&x>=0;
 const bound=j=>!!j&&(Object.hasOwn(j,'cid')||Object.hasOwn(j,'worldScope')||Object.hasOwn(j,'boardRequest'));
 const same=(j,p,scope)=>bound(j)&&text(p?.cid)&&n(p.generation)&&p.generation>0&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&j.cid===p.cid&&j.generation===p.generation&&j.worldScope===scope&&text(j.boardRequest)&&n(j.boardedWorldMs)&&n(j.boardedMotionMs);
 function prepare(person,command,receipt,scope,clock,formal,now){
  if(command?.type!=='metro2')return {ok:true,next:null,prior:null};
  const active=bound(person?.metro2Journey)?person.metro2Journey:null;
  const history=receipt&&bound(person?.metro2History)&&(command.op==='board'?person.metro2History.boardRequest===command.request:person.metro2History.arrivalRequest===command.request)?person.metro2History:null;
  if(active&&!same(active,person,scope)||history&&!same(history,person,scope))return {ok:false};
  if(receipt)return {ok:true,next:null,prior:null}; // original replay never creates new metadata
  const dual=clock?.protocol==='world63-dual-phase-v1'&&clock.paused===false&&n(clock.motionMs)&&n(now);
  if(formal&&command.op==='board'&&dual){
   if(!text(person?.cid)||!n(person.generation)||person.generation<1||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||!text(command.request))return {ok:false};
   return {ok:true,next:{cid:person.cid,generation:person.generation,worldScope:scope,boardRequest:command.request,boardedWorldMs:now,boardedMotionMs:clock.motionMs},prior:null};
  }
  if(command.op==='arrive'&&active){
   if(!formal||!dual||!same(active,person,scope)||active.id!==command.service)return {ok:false};
   return {ok:true,next:null,prior:{...active}};
  }
  // Legacy unbound receipts keep their original historical owner path;
  // never infer a current role or new evidence from old generation alone.
  return {ok:true,next:null,prior:null};
 }
 function commit(person,command,prepared,clock,now){
  if(command?.type!=='metro2'||!prepared)return true;
  if(prepared.next){
   const j=person?.metro2Journey;
   if(!j||j.id!==command.service||j.from!==command.from||j.to!==command.to||j.generation!==prepared.next.generation||j.motionProtocol!=='world63-dual-phase-v1'||!n(j.depart)||!n(j.until)||j.until<=j.depart)return false;
   Object.assign(j,prepared.next);return true;
  }
  if(prepared.prior){
   const h=person?.metro2History,j=prepared.prior;
   if(!h||person.metro2Journey||h.id!==j.id||h.to!==j.to||h.at!==now||!n(clock?.motionMs)||clock.motionMs*50<j.until||!text(command.request))return false;
   Object.assign(h,{cid:j.cid,generation:j.generation,worldScope:j.worldScope,boardRequest:j.boardRequest,boardedWorldMs:j.boardedWorldMs,boardedMotionMs:j.boardedMotionMs,from:j.from,depart:j.depart,until:j.until,motionProtocol:j.motionProtocol,arrivalRequest:command.request,confirmedMotion:clock.motionMs});return true;
  }
  return true;
 }
 return {bound,prepare,commit};
}

export function replaceMetroActualAnchors(host){
 const edits=[];const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique metro owner anchor '+a);edits.push([a,b]);return s.replace(a,()=>b)};
 const marker='function xa(e,t,n,r,o,i=null){';
 let s=once(host,marker,'const _xlMetroActual=('+createMetro2ActualReceipt.toString()+')();\n'+marker);
 const before='if(R){if(f.version<R.version)continue;H=!0;if(__g10QaProof1147';
 s=once(s,before,`const _metroRole=n.type==='metro2'?h.people[t]:null;
 let _metroActual=null;
 if(_metroRole){
  const _scope=e[u2]===!0?await H3(A,t,_metroRole):null;
  _metroActual=_xlMetroActual.prepare(_metroRole,n,R,_scope,d,e[u2]===!0,u);
  if(!_metroActual.ok)throw new d0("地铁行程不属于当前正式角色或世界，请重新同步");
 }
 `+before);
 const commit='__g10Rail58Commit(h.people[t],n,__g10R58Binding),r0&&Wt';
 s=once(s,commit,'__g10Rail58Commit(h.people[t],n,__g10R58Binding),_metroActual&&!_xlMetroActual.commit(h.people[t],n,_metroActual,d,u)&&(()=>{throw new d0("地铁正式回执尚未核实，未保存本次操作")})(),r0&&Wt');
 return {output:s,edits};
}
export const verifiedMetroParents=Object.freeze(['711fa1cfd3296938b8160ea6b0a934e20c92768009fb9ff52996f1ca0d837b2f','006c383905f903248291876a0024930e88bb3784e304c4e28040e0249f3fe422']);
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeMetroActual(host,expected){
 if(!verifiedMetroParents.includes(expected)||sha(host)!==expected)throw Error('wrong exact verified formal Worker');
 const {output,edits}=replaceMetroActualAnchors(host);let inverse=output;
 for(const [a,b]of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('inverse drift');inverse=inverse.replace(b,()=>a)}
 if(inverse!==host)throw Error('inverse mismatch');
 return {output,before:expected,after:sha(output),edits:edits.length,inverseExact:true};
}
