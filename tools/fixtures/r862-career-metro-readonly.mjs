async()=>{function createCareerPresenceEvidence(digest){
 const proofs=new WeakSet(),entries=new WeakSet();
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 const goodHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const validName=s=>typeof s==='string'&&s.length>0&&s.length<=160;
 const parse=s=>{try{return typeof s==='string'?JSON.parse(s):s??null}catch{return null}};
 const epochOK=e=>e&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(e.id)&&integer(e.worldMs);
 const position=p=>p&&typeof p.room==='string'&&/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(p.room)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&[0,1].includes(p.vehicle);
 const rowKey=p=>position(p)?JSON.stringify([p.room,p.x,p.y,p.vehicle]):null;
 const phase=c=>{
  if(!c||c.paused!==false||!integer(c.worldMs)||![50,1.5].includes(c.rate))return null;
  if(c.protocol==='world63-dual-phase-v1'&&integer(c.revision)&&integer(c.motionMs))return {protocol:c.protocol,revision:c.revision,rate:c.rate,motionMs:c.motionMs};
  if(c.protocol===undefined&&c.motionMs===undefined&&c.rate===50&&(c.revision===null||integer(c.revision)))return {protocol:'legacy-50',revision:c.revision,rate:50,motionMs:null};
  return null;
 };
 const phaseOK=p=>p&&((p.protocol==='legacy-50'&&p.rate===50&&p.motionMs===null&&(p.revision===null||integer(p.revision)))||(p.protocol==='world63-dual-phase-v1'&&[50,1.5].includes(p.rate)&&integer(p.revision)&&integer(p.motionMs)));
 const markOK=m=>m&&m.v===1&&goodHash(m.scope)&&integer(m.seen)&&m.seen>0&&integer(m.worldAt)&&integer(m.startWorld)&&m.startWorld<=m.worldAt&&typeof m.row==='string'&&phaseOK(m.phase);
 async function scope(actor,person,epoch){
  const x=parse(epoch);
  if(!validName(actor)||!validName(person?.cid)||!integer(person.generation)||!person.generation||!epochOK(x)||!integer(person.firm)||!integer(person.role))return null;
  try{const h=await digest(JSON.stringify(['formal-career-presence-v2',actor,person.cid,person.generation,x.id,x.worldMs,person.firm,person.role]));return goodHash(h)?h:null}catch{return null}
 }
 async function next(actor,person,epoch,oldRow,oldRaw,newRow,clock){
  const k=rowKey(newRow),p=phase(clock),owner=await scope(actor,person,epoch);
  if(!k||!p||!owner||!integer(newRow.seen)||newRow.seen===0)return null;
  const old=parse(oldRaw),gap=oldRow&&integer(oldRow.seen)?newRow.seen-oldRow.seen:-1;
  // Bind continuity to the exact previously committed position row, not merely
  // a timestamp from an outfit which can lag the separate presence write.
  const continuous=markOK(old)&&old.scope===owner&&old.seen===oldRow?.seen&&old.row===rowKey(oldRow)&&oldRow.room===newRow.room&&oldRow.vehicle===newRow.vehicle&&gap>0&&gap<5000&&
   old.phase.protocol===p.protocol&&old.phase.revision===p.revision&&old.phase.rate===p.rate&&
   (p.motionMs===null||p.motionMs>=old.phase.motionMs)&&clock.worldMs>=old.worldAt&&
   clock.worldMs-old.worldAt<=p.rate*(gap+1000);
  return {v:1,scope:owner,seen:newRow.seen,row:k,worldAt:clock.worldMs,startWorld:continuous?old.startWorld:clock.worldMs,phase:p};
 }
 function paired(row,raw,now){
  const m=parse(raw);
  return markOK(m)&&integer(now)&&m.seen<=now&&now-m.seen<5000&&row?.seen===m.seen&&rowKey(row)===m.row?m:null;
 }
 async function capture(query,actor,now=Date.now){
  if(!validName(actor))return null;
  const started=now(),row=await query(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$._careerPresence') AS careerMark
   FROM society_presence p JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor AND json_type(e.body,'$.work')='object'
   LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?`,actor,started-5000).first(),observed=now();
  if(!paired(row,row?.careerMark,observed))return null;
  const entry=Object.freeze({row,observed,actor});entries.add(entry);return entry;
 }
 async function validate(actor,person,epoch,row,raw,now,clock){
  const m=paired(row,raw,now),p=phase(clock);if(!m||!p||m.worldAt>clock.worldMs)return null;
  const owner=await scope(actor,person,epoch);if(!owner||m.scope!==owner)return null;
  // A later clock revision can consume only the already observed old interval;
  // no interpolation past that actual location sample. Reversed motion rejects.
  if(m.phase.protocol===p.protocol&&m.phase.motionMs!==null&&p.motionMs<m.phase.motionMs)return null;
  const proof=Object.freeze({startWorld:m.startWorld,throughWorld:m.worldAt,scope:owner,room:row.room,vehicle:row.vehicle,observedRealMs:m.seen,firm:person.firm,role:person.role});proofs.add(proof);return proof;
 }
 async function validateAtPulse(actor,person,epoch,row,raw,now,clock,entry){
  const proof=await validate(actor,person,epoch,row,raw,now,clock);
  if(proof)return proof;
  // A later fresh position can be ahead of this request's already sampled
  // world clock; use only the earlier fresh ingress observation in the SAME
  // uninterrupted chain. Missing/stale/current contradictory presence denies.
  const current=paired(row,raw,now),initial=entry&&entries.has(entry)&&paired(entry.row,entry.row.careerMark,entry.observed);
  if(!current||!initial||entry.actor!==actor||now<entry.observed||now-entry.observed>30000||
   current.scope!==initial.scope||JSON.parse(current.row)[0]!==JSON.parse(initial.row)[0]||current.startWorld!==initial.startWorld||current.seen<initial.seen||
   current.phase.protocol!==initial.phase.protocol||current.phase.revision!==initial.phase.revision||current.phase.rate!==initial.phase.rate||
   current.worldAt<=clock?.worldMs)return null;
  return validate(actor,person,epoch,entry.row,entry.row.careerMark,entry.observed,clock);
 }
 function accumulate(work,evidence,worldNow,shiftLimit){
  if(!evidence||!proofs.has(evidence)||!work||!integer(work.elapsed)||!integer(work.last)||!integer(worldNow)||!integer(shiftLimit)||work.elapsed>=shiftLimit||
   !integer(evidence?.startWorld)||!integer(evidence?.throughWorld)||evidence.startWorld>evidence.throughWorld||evidence.throughWorld>worldNow)return 0;
  const start=Math.max(work.last,evidence.startWorld),through=evidence.throughWorld;
  if(through<=start)return 0;
  const credited=Math.min(shiftLimit-work.elapsed,through-start);
  work.elapsed+=credited;
  // Advance to exactly the last observed world time, not to delayed processing
  // time. CAS/replay retain the existing single-write semantics.
  work.last=through;
  return credited;
 }
 function startRecord(person,request,worldNow,evidence){
  if(!evidence||!proofs.has(evidence)||evidence.vehicle!==0||evidence.firm!==person?.firm||evidence.role!==person?.role||!validName(request)||!integer(worldNow)||evidence.throughWorld>worldNow)return null;
  return {schema:'formal-career-start-v1',request,worldMs:worldNow,scope:evidence.scope,firm:person.firm,role:person.role,observedWorldMs:evidence.throughWorld,observedRealMs:evidence.observedRealMs,worksite:evidence.room.split(':')[0]};
 }
 function startFence(actor,person,epoch,row,raw,evidence){
  const ep=parse(epoch);if(!proofs.has(evidence)||!epochOK(ep)||evidence.vehicle!==0||evidence.firm!==person.firm||evidence.role!==person.role||typeof raw!=='string'||!paired(row,raw,Date.now()))return null;
  return {sql:`EXISTS(SELECT 1 FROM society_presence p JOIN society_outfits o ON o.actor=p.actor JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
    WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=0 AND p.seen=? AND p.seen>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-5000
    AND json_extract(o.detail,'$._careerPresence')=? AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=? AND json_extract(e.body,'$.firm')=? AND json_extract(e.body,'$.role')=?)
    AND (SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)=?
    AND (SELECT world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)=?`,
   bind:[actor,row.room,row.x,row.y,row.seen,raw,person.cid,person.generation,person.firm,person.role,ep.id,ep.worldMs]};
 }
 return {next,validate,capture,validateAtPulse,accumulate,startRecord,startFence};
}

const originalPulse='case"pulse":{let y=m||c.assignment||c.tram;if(!y&&c.habits)return 0;Y(y);let x=m?Math.max(y.last,o?.onlineSince??0):y.last;return e.now>=x&&e.now-x<=12e3*50&&(y.elapsed=Math.min(F,y.elapsed+e.now-x)),y.last=e.now,0}';
function replaceCareerArrivalAnchors(host){
 const edits=[];const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique career pulse anchor: '+a.slice(0,90));edits.push([a,b]);return s.replace(a,()=>b)};
 const before='async function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){';
 let s=once(host,before,'const _xlCareerPresenceV1=('+createCareerPresenceEvidence.toString()+')(w1);\n'+before.replace('xileFormalParking=false','xileFormalParking=false,careerClock=null'));
 s=once(s,"p.seen,json_extract(o.detail,'$.drive') AS drive,json_extract(o.detail,'$.onlineSince') AS onlineSince,json_extract(o.detail,'$.registeredMotion') AS registeredMotion",
 "p.seen,json_extract(e.body,'$.firm') AS careerFirm,json_extract(e.body,'$.role') AS careerRole,p.room AS careerPriorRoom,p.x AS careerPriorX,p.y AS careerPriorY,p.vehicle AS careerPriorVehicle,json_extract(o.detail,'$.drive') AS drive,json_extract(o.detail,'$.onlineSince') AS onlineSince,json_extract(o.detail,'$._careerPresence') AS careerPrior,json_extract(o.detail,'$.registeredMotion') AS registeredMotion");
 const online='Number.isSafeInteger(o)&&(m.onlineSince=c?.seen>0&&r-c.seen<5e3?c.onlineSince??o:o),';
 s=once(s,online,online+"xileFormalParking&&Number.isSafeInteger(c?.careerFirm)&&Number.isSafeInteger(c?.careerRole)&&(m._careerPresence=await _xlCareerPresenceV1.next(t,{...c,firm:c.careerFirm,role:c.careerRole},c?.deskEpoch,c&&{seen:c.seen,room:c.careerPriorRoom,x:c.careerPriorX,y:c.careerPriorY,vehicle:c.careerPriorVehicle},c?.careerPrior,{seen:r,room:s,x:a,y:A,vehicle:Number(d)},careerClock)),");
 s=once(s,'let{onlineSince:j,drive:X,_deskPresenceProof:discardPrivateDeskProof','let{onlineSince:j,drive:X,_careerPresence:discardPrivateCareerPresence,_deskPresenceProof:discardPrivateDeskProof');
 s=once(s,'async function wh(e){let{worldMs:t,paused:n,calendar:r}=await m2(e);return{now:t,paused:n,...r?{calendar:r}:{}}}',
 'async function wh(e){const clock=await m2(e),{worldMs:t,paused:n,calendar:r}=clock;return{now:t,paused:n,...r?{calendar:r}:{},_careerClock:clock}}');
 s=once(s,'t[u2]===!0);return G0({...p,...u})}if(a?.type==="camera")','t[u2]===!0,c._careerClock);return G0({...p,...u})}if(a?.type==="camera")');
 s=once(s,'let f,d;const _read=async()=>','let f,d,_careerPulseEntry=null,careerStartFence=null;const _read=async()=>');
 s=once(s,'else{f=await _read();d=await m2(e)}','else{f=await _read();if(e[u2]===!0&&n?.type==="pulse"&&f.state?.people?.[t]?.work)try{_careerPulseEntry=await _xlCareerPresenceV1.capture(l,t)}catch{}d=await m2(e)}');
 const read=`["start","pulse","duty","backup","handover","cancel","deliver"].includes(n.type)&&!_mfgPresenceSnapshot&&(S=await l(\`SELECT p.room,p.x,p.y,json_extract(o.detail,'$.onlineSince') AS onlineSince
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
      WHERE p.actor=? AND p.seen>?\`,t,Date.now()-5e3).first()),`;
 const readNew=`["start","pulse","duty","backup","handover","cancel","deliver"].includes(n.type)&&!_mfgPresenceSnapshot&&(S=await l(e[u2]===!0&&(n.type==="start"||n.type==="pulse"&&h.people[t]?.work)?\`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.onlineSince') AS onlineSince,
      json_extract(o.detail,'$._careerPresence') AS careerMark,
      (SELECT json_object('id',request_id,'worldMs',world_ms) FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) AS careerEpoch
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?\`:\`SELECT p.room,p.x,p.y,json_extract(o.detail,'$.onlineSince') AS onlineSince
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
      WHERE p.actor=? AND p.seen>?\`,t,Date.now()-5e3).first()),e[u2]===!0&&n.type==="pulse"&&h.people[t]?.work&&S&&(S._careerEvidence=await _xlCareerPresenceV1.validateAtPulse(t,h.people[t],S.careerEpoch,S,S.careerMark,Date.now(),d,_careerPulseEntry)),e[u2]===!0&&n.type==="start"&&S&&(S._careerEvidence=await _xlCareerPresenceV1.validate(t,h.people[t],S.careerEpoch,S,S.careerMark,Date.now(),d),careerStartFence=S._careerEvidence?_xlCareerPresenceV1.startFence(t,h.people[t],S.careerEpoch,S,S.careerMark,S._careerEvidence):null,careerStartFence||(S._careerEvidence=null)),`;
 s=once(s,read,readNew);
 s=once(s,originalPulse,originalPulse.replace('Y(y);let x=','Y(y);if(l&&m){const here=!!u&&o?.vehicle===0&&Pe(u,o)===true||m.post&&m.post.until>e.now&&o?.room==="street"&&Math.hypot(o.x-m.post.x,o.y-m.post.y)<=265||_xilePoliceFieldResponseV1.policeFieldAttendance(e,t,o)===true;if(here)_xlCareerPresenceV1.accumulate(y,o?._careerEvidence,e.now,F);return 0}let x='));
 const start='c.work={elapsed:0,last:e.now,done:!1},Je(c.work,u,o,e.now),w=';
 s=once(s,start,'l&&Y(o?.vehicle===0&&Pe(u,o)===true&&o._careerEvidence&&'+ '!!_xlCareerPresenceV1.startRecord(c,n.request,e.now,o._careerEvidence),"请先到现有正式工作地点并同步实际位置"),c.work={elapsed:0,last:e.now,done:!1},l&&(c.work._careerStart=_xlCareerPresenceV1.startRecord(c,n.request,e.now,o._careerEvidence)),Je(c.work,u,o,e.now),w=');
 s=once(s,'const __g10QaReceiptFence1147=__g10QaFence1147??__g10QaArmorFence??parkingFence;','const __g10QaReceiptFence1147=__g10QaFence1147??__g10QaArmorFence??parkingFence??careerStartFence;');
 s=once(s,'if(registeredParkingCommit)throw new d0','if(careerStartFence)throw new d0("实际工作地点位置已变化，未开始班次，请重新同步");if(registeredParkingCommit)throw new d0');
 return {output:s,edits};
}

// Existing metro2 ticket owner; bind *new accepted* source receipts only.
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
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';const d=await cloudflare.request({method:'GET',path:p+'/deployments'}),v=d.result.deployments[0].versions;const raw=await cloudflare.request({method:'GET',path:p+'/content/v2'}),t=typeof raw==='string'?raw:new TextDecoder().decode(raw),b=t.slice(0,t.indexOf('\r\n')),parts=t.split(b).filter(q=>/name="[^"]+"/.test(q)).map(q=>{let i=q.indexOf('\r\n\r\n');return{name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}}),main=parts.find(q=>q.name==='worker.js');const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');const parent=await sha(main.code);if(v.length!==1||v[0].version_id!=='48c33a9a-8ed2-439b-a485-0ededd2dfe8f'||v[0].percentage!==100||parent!=='c2a9ee5e12fb4c9f3ea22934ef3e203b20f4fcf2b54f5cbd28bec56d9adb5747'||parts.length!==57)throw Error('wrong active parking parent');const career=replaceCareerArrivalAnchors(main.code),metro=replaceMetroActualAnchors(career.output),candidate=metro.output,edits=[...career.edits,...metro.edits];let inverse=candidate;for(const [a,b] of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('inverse drift');inverse=inverse.replace(b,()=>a)}if(inverse!==main.code)throw Error('inverse mismatch');const slots=s=>new Map([...s.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));const a=slots(main.code),z=slots(candidate);if(a.size!==z.size||[...a].some(([n,g])=>z.get(n)!==g))throw Error('assets changed');return {active:v[0].version_id,parent,candidate:await sha(candidate),edits:edits.length,inverseExact:true,assets:a.size,parts:parts.length,modules:await Promise.all(parts.map(async q=>[q.name,await sha(q===main?candidate:q.code)])),writes:0}}