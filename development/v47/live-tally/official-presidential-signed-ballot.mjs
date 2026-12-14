import {readNpcPartyFacts} from './official-npc-party-policy.mjs';

export const PRESIDENTIAL_PACKAGE='xile-president-ballot/1';
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/, H=/^[a-f0-9]{64}$/, S=/^[a-f0-9]{128}$/, UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const valid=(r,x)=>typeof x==='string'&&r.test(x), nat=x=>Number.isSafeInteger(x)&&x>=0, need=(v,s)=>{if(!v)throw Error('president:'+s);};
const te=new TextEncoder(), asHex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=x=>Uint8Array.from(x.match(/../g),n=>parseInt(n,16));
const hash=async s=>asHex(await crypto.subtle.digest('SHA-256',te.encode(s)));
const shapes=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k.slice().sort().join(',');
const text=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>=1&&s.length<=max&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(s);
const roles=['owner','auditor'];
export function presidentialApprovalBytes({contestId,packageDigest,ownerUid,role,keyId}={}){
 need(valid(ID,contestId)&&valid(H,packageDigest)&&valid(ID,ownerUid)&&roles.includes(role)&&valid(ID,keyId),'approval-shape');
 return te.encode(JSON.stringify([PRESIDENTIAL_PACKAGE,'separate-federal-presidential-ballot',contestId,packageDigest,ownerUid,role,keyId]));
}
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const routeResult=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const denied=(code,status)=>({ok:false,code,status});
const pinQuery=`SELECT contest_id contestId,package_digest packageDigest,roster_digest rosterDigest,owner_uid ownerUid,
 frozen_world_ms frozenWorldMs,opens_utc_ms opensAt,closes_utc_ms closesAt,authorization_expires_utc_ms expiresAt
 FROM xile_presidential_ballot_pin WHERE contest_id=?`;
const revokedQuery='SELECT 1 revoked FROM xile_presidential_ballot_revocation WHERE contest_id=?';
export function createPresidentialBallotService({db,ownerUid,keys,readPrivatePackage,readCurrentUtcMs,readVerifiedMember,ownerControls,
 readPartyFacts=(ids,t)=>readNpcPartyFacts(db,ids,t)}={}){
 need(db?.prepare&&valid(ID,ownerUid)&&[readPrivatePackage,readCurrentUtcMs,readVerifiedMember,readPartyFacts].every(f=>typeof f==='function'),'service-unbound');
 need(Array.isArray(keys)&&keys.length===2&&roles.every(r=>keys.some(k=>k?.role===r))&&
  ['officialId','keyId','publicKey'].every(field=>keys[0][field]!==keys[1][field]),'distinct-owner-and-auditor-required');
 for(const k of keys){
  need(valid(ID,k.officialId)&&valid(ID,k.keyId)&&valid(H,k.publicKey)&&nat(k.notBeforeUtcMs)&&nat(k.notAfterUtcMs)&&k.notBeforeUtcMs<k.notAfterUtcMs&&
   (k.role!=='owner'||k.officialId===ownerUid),'invalid-presidential-key');
 }
 const trust=keys.map(k=>Object.freeze({...k}));
 const one=(sql,...v)=>primary(db).prepare(sql).bind(...v).first();
 const all=async(sql,...v)=>{const r=await primary(db).prepare(sql).bind(...v).all();need(r?.success&&Array.isArray(r.results),'database-read');return r.results;};
 async function load(id){
  if(!valid(ID,id))return null;
  const p=await one(pinQuery,id),now=await readCurrentUtcMs();
  if(!p||p.ownerUid!==ownerUid||!nat(now)||now>=p.expiresAt||await one(revokedQuery,id))return null;
  need(trust.every(k=>k.notBeforeUtcMs<=now&&now<k.notAfterUtcMs),'key-expired');
  const doc=await readPrivatePackage({contestId:id,kind:'presidential-ballot',digest:p.packageDigest,maxBytes:200000});
  need(typeof doc?.json==='string'&&te.encode(doc.json).length<=200000&&await hash(doc.json)===p.packageDigest&&
   Array.isArray(doc.signatures)&&doc.signatures.length===2,'invalid-signed-presidential-package');
  for(const k of trust){
   const sig=doc.signatures.find(v=>v?.keyId===k.keyId)?.signature;
   need(valid(S,sig)&&await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify']),
    bytes(sig),presidentialApprovalBytes({contestId:id,packageDigest:p.packageDigest,ownerUid,role:k.role,keyId:k.keyId})),'unverified-presidential-signature');
  }
  const a=JSON.parse(doc.json);
  need(JSON.stringify(a)===doc.json&&shapes(a,['format','contestId','ownerUid','frozenWorldMs','rosterDigest','opensAt','closesAt','choices'])&&
   a.format===PRESIDENTIAL_PACKAGE&&['contestId','ownerUid','frozenWorldMs','rosterDigest','opensAt','closesAt'].every(k=>a[k]===p[k])&&
   a.closesAt>a.opensAt&&Array.isArray(a.choices)&&a.choices.length>=2&&a.choices.length<=40,'mismatched-presidential-release');
  const sealed=await all('SELECT candidate_id id,party_id partyId FROM xile_presidential_candidate WHERE contest_id=?',id);
  const known=new Map(sealed.map(v=>[v.id,v.partyId]));
  const used=new Set();
  need(known.size===a.choices.length&&a.choices.every(c=>shapes(c,['id','label','partyId','program'])&&valid(ID,c.id)&&known.has(c.id)&&known.get(c.id)===c.partyId&&
    !used.has(c.id)&&used.add(c.id)&&text(c.label,100)&&text(c.program,1500)&&(c.partyId===null||valid(ID,c.partyId))),'candidate-not-on-frozen-ballot');
  const parties=[...new Set(a.choices.flatMap(c=>c.partyId===null?[]:[c.partyId]))];
  const basis=parties.length?await readPartyFacts(parties,a.frozenWorldMs):[];
  need(basis.length===parties.length&&parties.every(id=>basis.some(v=>v.id===id)),'party-ineligible-before-freeze');
  need(!await one(revokedQuery,id),'revoked-after-check');
  return {p,a,now};
 }
 async function list(){
  const ids=await all('SELECT contest_id id FROM xile_presidential_ballot_pin ORDER BY opens_utc_ms DESC LIMIT 20');
  const vetted=await Promise.allSettled(ids.map(async x=>{const action=(await ownerControls?.status("presidential",x.id))?.action;if(action==="delete")return null;const verified=await load(x.id);if(!verified)return null;if(action==="cancel")return {canceled:x.id};return verified;}));
  const visible=[];
  for(const {value} of vetted){if(!value)continue;
   if(value.canceled){visible.push({contestId:value.canceled,stage:"canceled",choices:[]});continue;}
   const {a,now}=value;
   // Never expose choices until signed; never expose counts before closing.
   const counts=now<a.closesAt?null:await all('SELECT candidate_id id,COUNT(*) votes FROM xile_presidential_anonymous_ballot WHERE contest_id=? GROUP BY candidate_id',a.contestId);
   const votes=counts&&new Map(counts.map(v=>[v.id,v.votes]));
   visible.push({contestId:a.contestId,stage:now<a.opensAt?'scheduled':now>=a.closesAt?'closed':'open',
    opensAt:a.opensAt,closesAt:a.closesAt,choices:a.choices.map(c=>({...c,votes:votes?(votes.get(c.id)??0):null}))});
  }
  return {ok:true,contests:visible};
 }
 async function readNpcPartyBasis(id,kind){
  if(kind!=='presidential'||await ownerControls?.status('presidential',id))return null;
  const now=await load(id);if(!now)return null;
  return {contestId:id,kind:'presidential',frozenWorldMs:now.a.frozenWorldMs,rosterDigest:now.a.rosterDigest,
   ballotDigest:now.p.packageDigest,opensAtUtcMs:now.a.opensAt,closesAtUtcMs:now.a.closesAt,choices:now.a.choices.map(x=>({id:x.id,kind:'presidential-candidate',partyId:x.partyId}))};
 }
 // The trusted roster provider authenticates the actual principal and verifies
 // membership in the pinned roster. It derives a contest-local opaque voter tag.
 async function cast(id,input,session){
  if(!session)return denied('AUTHENTICATION_REQUIRED',401);
  if(!shapes(input,['candidateId','requestId'])||!valid(ID,input.candidateId)||!valid(UUID,input.requestId))return denied('INVALID_PRESIDENTIAL_BALLOT',400);
  if(await ownerControls?.status('presidential',id))return denied('PRESIDENTIAL_VOTING_CLOSED',409);
  const v=await load(id);if(!v)return denied('PRESIDENTIAL_BALLOT_UNAVAILABLE',404);
  if(!v.a.choices.some(c=>c.id===input.candidateId))return denied('INVALID_PRESIDENTIAL_CANDIDATE',400);
  const member=await readVerifiedMember({contestId:id,rosterDigest:v.a.rosterDigest,frozenWorldMs:v.a.frozenWorldMs,session});
  if(member?.verified!==true||member.contestId!==id||member.rosterDigest!==v.a.rosterDigest||member.frozenWorldMs!==v.a.frozenWorldMs||!valid(H,member.voterTag))
   return denied('PRESIDENTIAL_MEMBER_UNVERIFIED',403);
  const fp=await hash(JSON.stringify([PRESIDENTIAL_PACKAGE,id,member.voterTag,input.requestId,input.candidateId]));
  const find=()=>one('SELECT fingerprint FROM xile_presidential_receipt WHERE contest_id=? AND voter_tag=?',id,member.voterTag);
  const existing=await find();
  if(existing)return existing.fingerprint===fp?{ok:true,replayed:true}:denied('PRESIDENTIAL_ALREADY_VOTED',409);
  if(v.now<v.a.opensAt||v.now>=v.a.closesAt)return denied('PRESIDENTIAL_VOTING_CLOSED',409);
  try{
   await primary(db).prepare('INSERT INTO xile_presidential_cast(contest_id,voter_tag,fingerprint,ballot_nonce,candidate_id) VALUES (?,?,?,?,?)')
    .bind(id,member.voterTag,fp,crypto.randomUUID(),input.candidateId).run();
  }catch(e){
   if(!/presidential_vote_ineligible|formal_contest_stopped|UNIQUE constraint/i.test(String(e)))throw e;
  }
  const saved=await find();
  return saved?.fingerprint===fp?{ok:true,replayed:false}:denied(saved?'PRESIDENTIAL_ALREADY_VOTED':'PRESIDENTIAL_VOTING_CLOSED',409);
 }
 return Object.freeze({list,cast,readNpcPartyBasis});
}
export function createPresidentialBallotHttp({service,origin,currentSession}={}){
 need(service?.list&&service?.cast&&typeof currentSession==='function'&&typeof origin==='string'&&new URL(origin).origin===origin,'route-unbound');
 return async function route(req){
  const url=new URL(req.url);
  if(url.origin!==origin||url.pathname!=='/api/world/presidential-election'||url.search)return routeResult({ok:false,code:'NOT_FOUND'},404);
  try{
   if(req.method==='GET')return routeResult(await service.list());
   if(req.method!=='POST')return routeResult({ok:false,code:'METHOD_NOT_ALLOWED'},405);
   if(req.headers.get('Origin')!==origin)return routeResult({ok:false,code:'INVALID_ORIGIN'},403);
   if(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return routeResult({ok:false,code:'INVALID_CONTENT_TYPE'},415);
   const reader=req.body?.getReader();if(!reader)return routeResult({ok:false,code:'INVALID_BODY'},400);
   let len=0, raw='';const dec=new TextDecoder('utf-8',{fatal:true});
   try{
    for(;;){const x=await reader.read();if(x.done)break;len+=x.value.length;
     if(len>1024){await reader.cancel();return routeResult({ok:false,code:'BODY_TOO_LARGE'},413);}
     raw+=dec.decode(x.value,{stream:true});}
    raw+=dec.decode();
   }catch{return routeResult({ok:false,code:'INVALID_BODY'},400);}
   let x;try{x=JSON.parse(raw);}catch{return routeResult({ok:false,code:'INVALID_BODY'},400);}
   if(!shapes(x,['contestId','candidateId','requestId'])||!valid(ID,x.contestId))return routeResult({ok:false,code:'INVALID_BALLOT'},400);
   const result=await service.cast(x.contestId,{candidateId:x.candidateId,requestId:x.requestId},await currentSession(req));
   return routeResult(result,result.ok?result.replayed?200:201:result.status);
  }catch{return routeResult({ok:false,code:'PRESIDENTIAL_BALLOT_UNAVAILABLE'},503);}
 };
}
