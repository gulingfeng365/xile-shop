export default async()=>{// Existing metro2 ticket owner; bind *new accepted* source receipts only.
function createMetro2ActualReceipt(){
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

function replaceMetroActualAnchors(host){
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
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';const d=await cloudflare.request({method:'GET',path:p+'/deployments'}),v=d.result.deployments[0].versions;const raw=await cloudflare.request({method:'GET',path:p+'/content/v2'}),t=typeof raw==='string'?raw:new TextDecoder().decode(raw),b=t.slice(0,t.indexOf('\r\n')),parts=t.split(b).filter(q=>/name="[^"]+"/.test(q)).map(q=>{let i=q.indexOf('\r\n\r\n');return{name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}}),main=parts.find(q=>q.name==='worker.js');const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');const parent=await sha(main.code);if(v.length!==1||v[0].percentage!==100||!['711fa1cfd3296938b8160ea6b0a934e20c92768009fb9ff52996f1ca0d837b2f','006c383905f903248291876a0024930e88bb3784e304c4e28040e0249f3fe422'].includes(parent)||parts.length!==52)throw Error('wrong active verified parent');const {output:candidate,edits}=replaceMetroActualAnchors(main.code);let inverse=candidate;for(const [a,b] of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('inverse drift');inverse=inverse.replace(b,()=>a)}if(inverse!==main.code)throw Error('inverse mismatch');const slots=s=>new Map([...s.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));const a=slots(main.code),z=slots(candidate);if(a.size!==z.size||[...a].some(([n,g])=>z.get(n)!==g))throw Error('assets changed');return {active:v[0].version_id,parent,candidate:await sha(candidate),edits:edits.length,inverseExact:true,assets:a.size,parts:parts.length,modules:await Promise.all(parts.map(async q=>[q.name,await sha(q===main?candidate:q.code)])),writes:0}}
