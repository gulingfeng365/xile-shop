// R492 dedicated fresh own-position confirmation. No all-world POST rewrite.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const baseHash='9cbb0ef7624da19794ece9fc9ee22a94d92177712950ecde600ddf3f703b43b5';
const oldMapHash='517127a2ca2cb2d0c7baca6ac0d25918c1633a9fae8c998489de131399524058',oldOnlineHash='f0641687ba4d4df4974c3d9d9e23f79290a3ed0248bf5a8caea457d57d46dd38';
const once=(s,from,to)=>{if(s.split(from).length!==2)throw Error('anchor missing or ambiguous '+from.slice(0,70));return s.replace(from,()=>to)};
export const confirmQuery=`WITH RECURSIVE canonical_firm_slot(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM canonical_firm_slot WHERE i<755)
 SELECT u.id AS uid,b.deposit,b.frozen,w.version,json_extract(w.body,'$.now') AS processed_ms,
 COALESCE(json_extract(w.body,'$.lawRevision'),0) AS law_revision,json_extract(w.body,'$.format') AS format,
 NOT EXISTS(SELECT 1 FROM canonical_firm_slot n LEFT JOIN society_entities f
 ON f.kind='firms' AND f.entity_id=CAST(n.i AS TEXT)
 WHERE f.entity_id IS NULL OR json_extract(f.body,'$.city') IS NOT n.i/12 OR json_extract(f.body,'$.sector') IS NOT n.i%12) AS valid_nation,
 json_extract(p.body,'$.cid') AS cid,json_extract(p.body,'$.generation') AS generation,
 json_extract(p.body,'$.armory.case') AS legal,
 p.entity_id AS actor_id,a.room,a.x,a.y,a.vehicle,a.seen,json_extract(o.detail,'$._deskPresenceProof') AS receipt,\n (SELECT json_extract(site.value,'$.phase') FROM json_each(w.body,'$.development') site WHERE site.key=substr(a.room,1,length(a.room)-2)) AS desk_phase,\n (SELECT json_object('id',request_id,'worldMs',world_ms) FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) AS desk_epoch
 FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id LEFT JOIN society_world w ON w.singleton=1
 LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id
 LEFT JOIN society_presence a ON a.actor=u.id LEFT JOIN society_outfits o ON o.actor=u.id
 WHERE u.id=?`;
const entry='const _xileProtectedPopPilot=_xileCreatePopPilotGateway({authorize:A2});';
function gate(){
 return `async function _xileReadDeskPresence(request,e,t){
  let c,r;
  for(let i=0;i<2;i++){
   try{c=await m2(e);r=await e.XILE_DB.prepare(${JSON.stringify(confirmQuery)}).bind(t).first()}catch{return e9()}
   if(!r||r.uid!==t||!N7(r.version)||r.version===0||r.format!==2||r.valid_nation!==1||!N7(r.processed_ms)||!N7(r.law_revision)||r.deposit!=null&&(!N7(r.deposit)||![0,1].includes(r.frozen)))return e9();
   if(r.processed_ms>c.worldMs){if(!i)continue;return e9()}break
  }
  if(c.paused)return j0("世界时钟已暂停。",409);
  if(r.actor_id!==t||typeof r.cid!=="string"||!r.cid||!Number.isSafeInteger(r.generation)||r.generation<1)return j0("当前角色身份尚未核实。",409);
  if(E4(JSON.parse(r.legal||"null")))return j0("当前羁押状态不支持该位置确认。",409);
  const age=Date.now()-r.seen,q=r.receipt,epoch=JSON.parse(r.desk_epoch||"null");
  if(!Number.isSafeInteger(r.seen)||!Number.isSafeInteger(age)||age<0||age>5000||r.vehicle!==0||typeof r.room!=="string"||!/^road-[a-z0-9-]+:1$/.test(r.room)||r.desk_phase!=="open"||!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||Math.hypot(r.x-420,r.y-250)>=84||typeof q!=="string"||!epoch||!N7(epoch.worldMs)||q!==await w1(JSON.stringify(["xile-desk-presence-proof-v1",t,r.cid,r.generation,epoch.id,epoch.worldMs,r.room,r.x,r.y,r.seen])))return j0("当前正式位置尚未确认。",409);
  const scope=await H3(e.XILE_DB,t,{generation:r.generation},{request_id:epoch.id,world_ms:epoch.worldMs});if(!scope)return e9();
  const ageNow=Date.now()-r.seen;if(ageNow<0||ageNow>5000)return j0("当前正式位置尚未确认。",409);
  return Response.json({source:"world63-own-presence-receipt-v1",cid:r.cid,generation:r.generation,room:r.room,x:r.x,y:r.y,vehicle:false,ageMs:ageNow,scope},{headers:_7})
 }`;
}
export function patchOwnPresenceConfirm(main,expected=baseHash){
 if(sha(main)!==expected)throw Error('wrong active main');
 let s=main;
 // Only formal, actually processed first-floor walking heartbeats acquire
 // the receipt; it is tied to server identity and exact persisted position.
 s=once(s,"json_extract(e.body,'$.generation') AS generation,\n  json_extract(e.body,'$.social') AS social,p.seen,","json_extract(e.body,'$.generation') AS generation,json_extract(e.body,'$.cid') AS cid,(SELECT json_object(\'id\',request_id,\'worldMs\',world_ms) FROM society_receipts WHERE actor=\'\' AND delta=0 AND command=\'initial-national-world\' AND ((request_id=\'national-initial-world.formal.v1\' AND version=1) OR (request_id=\'national-initial-world.formal.v2\' AND version=2)) ORDER BY version DESC LIMIT 1) AS deskEpoch,\n  json_extract(e.body,'$.social') AS social,p.seen,");
 const insert='let h=await e.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)';
 s=once(s,insert,'if(!d&&!l&&n.vehicle!==!0&&/^road-[a-z0-9-]+:1$/.test(s)&&Math.hypot(a-420,A-250)<84&&typeof c?.cid==="string"&&c.cid&&Number.isSafeInteger(c.generation)&&c.generation>0&&typeof c.deskEpoch==="string"){let epoch=JSON.parse(c.deskEpoch);if(epoch&&N7(epoch.worldMs))m._deskPresenceProof=await w1(JSON.stringify(["xile-desk-presence-proof-v1",t,c.cid,c.generation,epoch.id,epoch.worldMs,s,a,A,r]));}'+insert);
 s=once(s,'let{onlineSince:j,drive:X,...W}=JSON.parse(E||"{}"),J={...S,...W};',
 'let{onlineSince:j,drive:X,_deskPresenceProof:discardPrivateDeskProof,...W}=JSON.parse(E||"{}"),J={...S,...W};');
 s=once(s,entry,gate()+entry);
 const dispatch='if(s&&r.method==="GET")return n.fetch(r,o);if(r.method!=="POST")return j0(';
 s=once(s,dispatch,'if(a&&r.method==="GET"&&i.searchParams.getAll("confirm").length===1&&i.searchParams.get("confirm")==="1"&&Array.from(i.searchParams.keys()).length===1){try{let uid=await A2(r,o);if(typeof uid!=="string")return uid;return await _xileReadDeskPresence(r,o,uid)}catch{return e9()}}'+dispatch);
 const packed=txt=>new Map([...txt.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]])),a=packed(main);
 const edits={
 '/city2d-online.js':{hash:oldOnlineHash,patch:text=>{
  text=once(text,' function refresh(){\n  const run=chain.then(()=>refreshOnce(),()=>refreshOnce());',` async function confirmCurrentPosition(identity){
  const scope=currentScope(),sample=position(),sent=performance.now();
  if(document.hidden||!enabled()||!scope||sample.vehicle||!identity?.cid||!Number.isSafeInteger(identity.generation)||identity.generation<1)return false;
  try{
   const response=await fetch(endpoint+'?confirm=1',{method:'GET',headers:{'X-Xile-Map-Mode':'national-63'},cache:'no-store',signal:AbortSignal.timeout(3000)});
   if(!response.ok)return false;
   const proof=await response.json(),now=position(),elapsed=performance.now()-sent;
   return !document.hidden&&enabled()&&currentScope()===scope&&proof?.source==='world63-own-presence-receipt-v1'&&proof.scope===scope&&
    proof.cid===identity.cid&&proof.generation===identity.generation&&proof.vehicle===false&&!now.vehicle&&
    sample.room===proof.room&&sample.x===proof.x&&sample.y===proof.y&&now.room===sample.room&&now.x===sample.x&&now.y===sample.y&&
    Number.isSafeInteger(proof.ageMs)&&proof.ageMs>=0&&elapsed>=0&&proof.ageMs+elapsed<=5000;
  }catch{return false}
 }
 function refresh(){
  const run=chain.then(()=>refreshOnce(),()=>refreshOnce());`);
  return once(text,'refresh,walkingFresh,confirmedFooting,farmCrop:','refresh,walkingFresh,confirmedFooting,confirmCurrentPosition,farmCrop:');
 }},
 '/city2d.js':{hash:oldMapHash,patch:text=>once(text,'let located=false,timer;try{located=await Promise.race([online.refresh(),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),8000)})])===true}catch{}finally{clearTimeout(timer)}',
 `let located=false,timer;const me=cached()?.me;
     const identity={cid:me?.cid,generation:me?.generation};
     const sameRole=()=>cached()?.me?.cid===identity.cid&&cached()?.me?.generation===identity.generation;
     // Directly read the server's actual recent position receipt, not a
     // cached scene projection. Fall back to the unchanged real heartbeat
     // if the receipt cannot establish this exact live character and spot.
     if(typeof online.confirmCurrentPosition==='function'&&identity.cid&&Number.isSafeInteger(identity.generation))
      located=await online.confirmCurrentPosition(identity)&&sameRole();
     if(!located&&live()&&actions.firstElementChild===first){
      try{located=await Promise.race([online.refresh(),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),8000)})])===true}catch{}finally{clearTimeout(timer)}
      if(!located&&live()&&actions.firstElementChild===first&&typeof online.confirmCurrentPosition==='function'&&identity.cid&&Number.isSafeInteger(identity.generation))
       located=await online.confirmCurrentPosition(identity)&&sameRole();
     }
     if(!sameRole())located=false;`)}
 };
 for(const [path,{hash,patch}] of Object.entries(edits)){
  const old=a.get(path),raw=gunzipSync(Buffer.from(old,'base64')).toString();
  if(sha(raw)!==hash)throw Error('asset changed '+path);
  const newer=gzipSync(patch(raw),{level:9}).toString('base64');
  s=once(s,JSON.stringify(path)+':'+JSON.stringify(old),JSON.stringify(path)+':'+JSON.stringify(newer));
 }
 const b=packed(s);
 if(a.size!==b.size||[...a].some(([k,v])=>!Object.hasOwn(edits,k)&&b.get(k)!==v)||main.slice(main.indexOf('async function j7('),main.indexOf('var dc={async scheduled'))!==s.slice(s.indexOf('async function j7('),s.indexOf('var dc={async scheduled')))throw Error('unexpected asset or economy CAS delta');
 return {main:s,report:{base:sha(main),candidate:sha(s),changedAssets:Object.keys(edits),unchangedAssets:a.size-2,worldCASChanged:false}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,out,expected]=process.argv.slice(2),r=patchOwnPresenceConfirm(readFileSync(input,'utf8'),expected||baseHash);
 writeFileSync(out,r.main);console.log(JSON.stringify(r.report));
}
