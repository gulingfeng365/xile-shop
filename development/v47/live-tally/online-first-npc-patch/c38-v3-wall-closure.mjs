
import {MAP_VERSION_V3,directoryRootV3} from './official-national-station-v3.mjs';
const DOMAIN='xile-c38-v3-wall-close/1',H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,ID=/^c38-ref-[a-f0-9-]{36}$/,KEY=/^[A-Za-z0-9._:-]{1,120}$/;
const E=new TextEncoder(), n=(x,l=0,h=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const need=(x,m)=>{if(!x)throw Error('wall-close-v3:'+m);};
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=x=>Uint8Array.from(x.match(/../g),y=>parseInt(y,16));
const sha=async o=>hex(await crypto.subtle.digest('SHA-256',E.encode(JSON.stringify(o))));
const roots=['registry','commitment','planDigest','directoryRoot','crosswalkRoot','publicationSealRoot'];
const tuple=(p,close,online,attendance,keyId)=>[DOMAIN,p.id,...roots.map(k=>p[k]),p.publishedAtUtcMs,p.opensAtUtcMs,p.closesAtUtcMs,close,online,attendance,keyId];
const b64eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function validatePlan(p,id){
 need(p?.verified===true&&p.revoked===false&&p.published===true&&p.clock==='wall-utc'&&p.id===id&&ID.test(id)&&
  p.mappingVersion===MAP_VERSION_V3&&roots.every(k=>H.test(p[k]??''))&&p.directoryRoot===await directoryRootV3()&&
  n(p.publishedAtUtcMs)&&n(p.opensAtUtcMs,p.publishedAtUtcMs)&&n(p.closesAtUtcMs,p.opensAtUtcMs+1),'unverified published v3 plan');
 if(p.evidenceDomain==='native-derived-v3')need(H.test(p.npcManifest??'')&&H.test(p.onlineReleaseIssueDigest??'')&&
   n(p.processingExpiresAtUtcMs,p.closesAtUtcMs+1),'exact native closure scope');
 return p;
}
// Trusted storage and proof providers only. The signing callback must stay
// within an independently authorized certifier, never an account or browser.
export function createV3WallClosure({readOfficialPublication,readFrozenParticipation,readNowUtcMs,readSeal,putSeal,trust,activeSigner}={}){
 need([readOfficialPublication,readFrozenParticipation,readNowUtcMs,readSeal,putSeal].every(x=>typeof x==='function')&&Array.isArray(trust),'private bindings');
 const keys=new Map(trust.filter(x=>x.role==='wall-close-certifier'&&KEY.test(x.keyId??'')&&H.test(x.publicKey??'')).map(x=>[x.keyId,x]));
 async function verify(id){
  const p=await validatePlan(await readOfficialPublication(id),id),seal=await readSeal(id),now=await readNowUtcMs();
  if(!seal)return null;
  const k=keys.get(seal.keyId);
  need(k&&n(seal.closedAtUtcMs,p.closesAtUtcMs,now)&&n(seal.closedAtUtcMs,k.notBeforeUtcMs,k.revokedAtUtcMs===null?k.notAfterUtcMs:Math.min(k.notAfterUtcMs,k.revokedAtUtcMs-1))&&
   H.test(seal.onlineSealRoot??'')&&H.test(seal.attendanceRoot??'')&&SIG.test(seal.signature??''),'untrusted closure receipt');
  const wire=tuple(p,seal.closedAtUtcMs,seal.onlineSealRoot,seal.attendanceRoot,seal.keyId);
  const key=await crypto.subtle.importKey('raw',bytes(k.publicKey),{name:'Ed25519'},false,['verify']);
  need(await crypto.subtle.verify('Ed25519',key,bytes(seal.signature),E.encode(JSON.stringify(wire))),'invalid wall closure signature');
  const closureSealRoot=await sha([...wire,seal.signature]);
  need(closureSealRoot===seal.closureSealRoot,'wall closure receipt changed');
  return {verified:true,id,clock:'wall-utc',registry:p.registry,commitment:p.commitment,planDigest:p.planDigest,opensAtUtcMs:p.opensAtUtcMs,closesAtUtcMs:p.closesAtUtcMs,closedAtUtcMs:seal.closedAtUtcMs,closureSealRoot,onlineSealRoot:seal.onlineSealRoot,attendanceRoot:seal.attendanceRoot};
 }
 async function close(id){
  const p=await validatePlan(await readOfficialPublication(id),id);
  const k=keys.get(activeSigner?.keyId);let at=await readNowUtcMs();
  if(await readSeal(id))return verify(id);
  need(k&&typeof activeSigner.signBytes==='function'&&n(at,p.closesAtUtcMs)&&n(at,k.notBeforeUtcMs,k.revokedAtUtcMs===null?k.notAfterUtcMs:Math.min(k.notAfterUtcMs,k.revokedAtUtcMs-1)),'cannot seal open contest or retired signer');
  const ready=await readFrozenParticipation(p);
  need(ready?.verified===true&&ready.id===id&&ready.planDigest===p.planDigest&&ready.closesAtUtcMs===p.closesAtUtcMs&&
    H.test(ready.onlineSealRoot??'')&&H.test(ready.attendanceRoot??''),'immutable closed participation not ready');
  const current=await validatePlan(await readOfficialPublication(id),id);
  if(p.evidenceDomain==='native-derived-v3'){
   need(['evidenceDomain','onlineReleaseIssueDigest','processingExpiresAtUtcMs','npcManifest'].every(k=>current[k]===p[k]),'native closure authorization changed');
   const fresh=await readNowUtcMs();
   need(n(fresh,at,p.processingExpiresAtUtcMs-1)&&n(fresh,k.notBeforeUtcMs,Math.min(k.notAfterUtcMs-1,k.revokedAtUtcMs===null?k.notAfterUtcMs-1:k.revokedAtUtcMs-1)),
    'native closure signing authority expired');
   at=fresh;
  }
  const wire=tuple(p,at,ready.onlineSealRoot,ready.attendanceRoot,k.keyId);
  need(b64eq(wire,tuple(current,at,ready.onlineSealRoot,ready.attendanceRoot,k.keyId)),'official plan changed');
  const signature=await activeSigner.signBytes(E.encode(JSON.stringify(wire)));
  need(SIG.test(signature??''),'invalid signer return');
  const verifyKey=await crypto.subtle.importKey('raw',bytes(k.publicKey),{name:'Ed25519'},false,['verify']);
  need(await crypto.subtle.verify('Ed25519',verifyKey,bytes(signature),E.encode(JSON.stringify(wire))),'certifier returned tampered signature');
  if(p.evidenceDomain==='native-derived-v3'){
   const final=await validatePlan(await readOfficialPublication(id),id),now=await readNowUtcMs();
   need(['evidenceDomain','onlineReleaseIssueDigest','processingExpiresAtUtcMs','npcManifest'].every(k=>final[k]===current[k])&&
     n(now,at,Math.min(p.processingExpiresAtUtcMs-1,k.notAfterUtcMs-1,k.revokedAtUtcMs===null?k.notAfterUtcMs-1:k.revokedAtUtcMs-1))&&
     b64eq(wire,tuple(final,at,ready.onlineSealRoot,ready.attendanceRoot,k.keyId)),'native closure changed or authorization expired before persistence');
  }
  await putSeal({id,keyId:k.keyId,planDigest:p.planDigest,closedAtUtcMs:at,onlineSealRoot:ready.onlineSealRoot,attendanceRoot:ready.attendanceRoot,signature,closureSealRoot:await sha([...wire,signature])});
  return verify(id);
 }
 return {close,readV3WallClose:verify};
}

export function createD1V3WallCloseStore(db){
 need(db?.prepare,'missing private closure store');
 const readSeal=id=>db.prepare(`SELECT election_id id,key_id keyId,plan_digest planDigest,closed_at_utc_ms closedAtUtcMs,online_seal_root onlineSealRoot,
   attendance_root attendanceRoot,signature,closure_seal_root closureSealRoot FROM xile_c38_v3_wall_close WHERE election_id=?`).bind(id).first();
 async function putSeal(x){
  need(ID.test(x.id??'')&&KEY.test(x.keyId??'')&&H.test(x.planDigest??'')&&n(x.closedAtUtcMs)&&H.test(x.onlineSealRoot??'')&&
   H.test(x.attendanceRoot??'')&&SIG.test(x.signature??'')&&H.test(x.closureSealRoot??''),'closure receipt shape');
  await db.prepare(`INSERT INTO xile_c38_v3_wall_close VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(election_id) DO NOTHING`)
    .bind(x.id,x.keyId,x.planDigest,x.closedAtUtcMs,x.onlineSealRoot,x.attendanceRoot,x.signature,x.closureSealRoot).run();
  const saved=await readSeal(x.id);
  need(saved?.planDigest===x.planDigest&&saved.attendanceRoot===x.attendanceRoot&&saved.onlineSealRoot===x.onlineSealRoot,'conflicting saved wall closure');
 }
 const readNowUtcMs=async()=>{const x=await db.prepare("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) n").first();need(n(x?.n),'primary database wall clock');return x.n;};
 return {readSeal,putSeal,readNowUtcMs};
}
