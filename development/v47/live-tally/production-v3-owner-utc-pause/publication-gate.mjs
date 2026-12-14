// Isolated, read-only administrative gate. No public route or write authority.
// Dependency contracts: use authenticated server authorization, persisted approved
// canon and independently verified sealed electorate/custody witnesses, not forms.
const FORMAT='xile-official-publication-gate/1';
const RULE='xile-next-referendum-equal-v1';
const CLOCK='xile_world_now';
const CAPACITY=Object.freeze({federal:[500,150],state:[250,100],city:[150,50],district:[50,20]});
const TIERS=Object.keys(CAPACITY);
const SCOPES=['player','political-npc','certifier'];
const ROLES=['election-auditor','key-custodian'];
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HASH=/^[a-f0-9]{64}$/;
const LATEST=253_402_271_999_999, NPC_MIN=25_000_000, NPC_MAX=100_000_000;
const is=(x,re)=>typeof x==='string'&&re.test(x);
const n=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const encode=new TextEncoder();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const reject=(...codes)=>Object.freeze({ready:false,codes:Object.freeze(codes)});
const distinct=a=>new Set(a).size===a.length;

export function newCanonicalPublicationClock(db){
 if(typeof db?.prepare!=='function')throw new TypeError('authoritative world database required');
 return async()=>{
  const session=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const x=await session.prepare(`SELECT w.revision, w.anchor_server_ms, w.anchor_world_ms, w.rate, w.server_ms, w.world_ms, r.real_ms AS real_utc_ms
FROM xile_world_now w CROSS JOIN xile_real_instant r`).first();
  return x&&{source:CLOCK,revision:x.revision,anchorServerMs:x.anchor_server_ms,
   anchorWorldMs:x.anchor_world_ms,rate:x.rate,serverMs:x.server_ms,worldMs:x.world_ms,utcNowMs:x.real_utc_ms};
 };
}
function clockGood(c){
 return c?.source===CLOCK&&c.rate===50&&n(c.revision,1)
  &&[c.anchorServerMs,c.anchorWorldMs,c.serverMs,c.worldMs].every(v=>n(v,0,LATEST))
  &&n(wallUtc(c),0,LATEST)&&c.serverMs>=c.anchorServerMs&&c.worldMs===c.anchorWorldMs+(c.serverMs-c.anchorServerMs)*50;
}
// serverMs tracks the game projection and can stay frozen. UTC constraints
// use the separately read real instant; offline legacy callers still work.
const wallUtc=c=>c.utcNowMs??c.serverMs;
const opensUtc=(p,c)=>c.anchorServerMs+Math.ceil((p.opensAt-c.anchorWorldMs)/50);
const clockPin=c=>[c.revision,c.anchorServerMs,c.anchorWorldMs,c.rate];

function territoryGood(p,t){
 const index=TIERS.indexOf(p.tier);
 if(index<0||t?.official!==true||t.root!==p.territoryRoot||!is(t.root,HASH)
   ||!n(t.version,1)||!Array.isArray(t.lineage)||t.lineage.length!==index+1)return false;
 return t.lineage.every((x,i)=>x?.tier===TIERS[i]&&is(x.id,ID)
   &&x.parentId===(i===0?null:t.lineage[i-1].id))
  &&distinct(t.lineage.map(x=>x.id))&&t.lineage[index].id===p.territoryId
  &&Array.isArray(t.capacities)&&t.capacities.length===2
  &&t.capacities.every((x,i)=>x===CAPACITY[p.tier][i]);
}
function lawGood(p,law){
 if(!law||law.approved!==true||law.official!==true||law.digest!==p.lawDigest||!is(law.digest,HASH))return false;
 if(p.kind==='referendum'){
  return law.id===RULE&&law.playerWeight===1&&law.politicalNpcWeight===1
    &&law.validBallots==='yes+no'&&law.outcome==='strict-majority-of-combined-valid'
    &&law.tie==='not-passed'&&law.zeroValid==='no-result';
 }
 return is(law.id,ID)&&law.id!==RULE&&law.tier===p.tier
  &&law.ballotFormat==='one-of-two-v1'&&law.playerWeight===1&&law.politicalNpcWeight===1
  &&is(law.franchise,HASH)&&is(law.nomination,HASH)
  &&is(law.tally,HASH)&&is(law.tieVacancy,HASH)&&is(law.terms,HASH);
}
function rosterGood(p,r,c){
 if(r?.verified!==true||r.frozen!==true||r.registry!==p.registry||r.commitment!==p.commitment
   ||r.pollId!==p.id||r.clockRevision!==c.revision||!n(r.frozenAt,0,c.worldMs)
   ||r.eligibilityDigest!==p.eligibilityDigest
   ||r.scope!==(p.kind==='assembly'?p.territoryId:p.scopeId))return false;
 const a=r.player,b=r.politicalNpc,parts=b?.parts;
 if(a?.namespace!=='account-uid'||b?.namespace!=='political-cid'
   ||![a,b].every(x=>is(x.root,HASH)&&n(x.registered,0,NPC_MAX)&&x.distinct===x.registered)
   ||(p.kind==='referendum'&&!n(a.registered,1,1000))
   ||a.root===b.root||!n(b.population,NPC_MIN,NPC_MAX)||!is(b.identityRoot,HASH)
   ||!Array.isArray(parts)||!n(parts.length,1,10_000))return false;
 let cursor=1,total=0;
 const roots=[];
 for(const q of parts){
  if(!q||q.first!==cursor||!n(q.count,1,50_000)||!n(q.registered,0,q.count)||!is(q.root,HASH))return false;
  cursor+=q.count;total+=q.registered;roots.push(q.root);
 }
 return distinct(roots)&&cursor-1===b.population&&total===b.registered&&a.registered+b.registered>0;
}
async function keyGood(p,custody,c,ownerUid,actor){
 const keys=custody?.keys, approvals=custody?.approvals;
 if(custody?.approved!==true||custody.contestId!==p.id||custody.commitment!==p.commitment
   ||!Array.isArray(keys)||keys.length!==SCOPES.length)return null;
 const closeUtc=c.anchorServerMs+Math.ceil((p.closesAt-c.anchorWorldMs)/50);
 const ordered=SCOPES.map(scope=>keys.find(k=>k?.scope===scope));
 if(!ordered.every(k=>k&&is(k.keyId,ID)&&is(k.publicKey,HASH)&&k.algorithm==='Ed25519'
   &&k.active===true&&k.revoked===false&&k.privateInCustody===true&&is(k.notBeforeEvidence,HASH)
   &&n(k.notBefore,0,wallUtc(c))&&n(k.notAfter,closeUtc+1,LATEST)
   &&is(k.custodianId,ID))
   ||!distinct(ordered.map(k=>k.keyId))||!distinct(ordered.map(k=>k.publicKey))
   ||!distinct(ordered.map(k=>k.custodianId)))return null;
 const keyHash=await hash([FORMAT,'key-custody',p.id,p.commitment,
   ordered.map(k=>[k.scope,k.keyId,k.publicKey,k.notBefore,k.notAfter,k.notBeforeEvidence])]);
 if(p.kind==='referendum'&&ownerUid!==undefined){
  // Approval is a persisted, verified, contest-bound decision by the actual
  // login authority. It does not replace three technical custody identities.
  const a=custody.ownerApproval;
  if(custody.approvalMode!=='single-owner-v1'||custody.ownerUid!==ownerUid||actor?.officialId!==ownerUid
     ||a?.officialId!==ownerUid||a.role!=='referendum-owner'||a.status!=='approved'||a.verified!==true
     ||a.keyHash!==keyHash||!is(a.digest,HASH)||!n(a.approvedAt,0,wallUtc(c)))return null;
  return {keyHash,approvalPins:[a.digest]};
 }
 if(custody.approvalMode==='single-owner-v1'||!Array.isArray(approvals)||approvals.length!==ROLES.length)return null;
 const signed=ROLES.map(role=>approvals.find(a=>a?.role===role));
 if(!signed.every(a=>a&&a.status==='approved'&&a.verified===true&&a.keyHash===keyHash&&is(a.officialId,ID)
   &&is(a.digest,HASH)&&n(a.approvedAt,0,wallUtc(c)))||!distinct(signed.map(a=>a.officialId)))return null;
 return {keyHash,approvalPins:signed.map(a=>a.digest)};
}
// Exported for the distinct approval role to hash the canonical public key set.
// Caller never supplies keys to the readiness check; the custody reader does.
export function publicationKeyDigest(p,keys){
 return hash([FORMAT,'key-custody',p.id,p.commitment,SCOPES.map(scope=>{
  const k=keys.find(x=>x.scope===scope);
  return [k.scope,k.keyId,k.publicKey,k.notBefore,k.notAfter,k.notBeforeEvidence];
 })]);
}

export function newAdministrativePublicationGate({authorize,readProposal,readClock,readLaw,readTerritory,
 readVerifiedRosters,readSigningCustody,ownerUid}={}){
 if(ownerUid!==undefined&&!is(ownerUid,ID))throw new TypeError('verified owner configuration required');
 if(![authorize,readProposal,readClock,readLaw,readTerritory,readVerifiedRosters,readSigningCustody].every(f=>typeof f==='function'))
  throw new TypeError('trusted publication services required');
 async function check(contestId,session){
  if(!is(contestId,ID))return reject('invalid-contest');
  let actor;try{actor=await authorize(session);}catch{return reject('permission-unverified');}
  if(actor?.verified!==true||actor.role!=='superadmin'||!Array.isArray(actor.allowed))return reject('permission-denied');
  let p;try{p=await readProposal(contestId);}catch{return reject('proposal-source-unavailable');}
  if(!p||p.id!==contestId||!['referendum','assembly'].includes(p.kind))return reject('unresolved-approved-proposal');
  if(!actor.allowed.includes('publish-'+p.kind))return reject('permission-denied');
  if(p.status!=='approved'||p.preview!==false||!is(p.approvalPin,HASH)||!is(p.registry,HASH)||!is(p.commitment,HASH)
     ||!is(p.eligibilityDigest,HASH)||!is(p.lawDigest,HASH))return reject('unresolved-approved-proposal');

  let before;try{before=await readClock();}catch{return reject('clock-source-unavailable');}
  if(!clockGood(before))return reject('canonical-50x-clock-required');
  if(p.clockRevision!==before.revision||p.clockAnchorServerMs!==before.anchorServerMs
    ||p.clockAnchorWorldMs!==before.anchorWorldMs)return reject('proposal-clock-revision-changed');

  try{
   const [law,t,roll,custody]=await Promise.all([readLaw(p.lawDigest),
     p.kind==='assembly'?readTerritory(p.tier,p.territoryId):Promise.resolve(null),
     readVerifiedRosters(p.id),readSigningCustody(p.id)]);
   const codes=[];
   if(!n(p.opensAt,before.worldMs+1,LATEST)||!n(p.closesAt,p.opensAt+1,LATEST)||opensUtc(p,before)<=wallUtc(before))codes.push('invalid-future-game-window');
   if(!lawGood(p,law))codes.push(p.kind==='referendum'?'referendum-rule-not-approved-equal-vote':'assembly-election-law-unproven');
   if(p.kind==='assembly'&&!territoryGood(p,t))codes.push('official-tier-territory-unproven');
   if(p.kind==='referendum'&&!is(p.scopeId,ID))codes.push('referendum-scope-invalid');
   if(!rosterGood(p,roll,before))codes.push('source-rosters-not-frozen-unique-and-complete');
   const approval=codes.includes('invalid-future-game-window')?null:await keyGood(p,custody,before,ownerUid,actor);
   if(!approval)codes.push('signing-key-custody-unapproved');
   const after=await readClock();
   if(!clockGood(after)||JSON.stringify(clockPin(before))!==JSON.stringify(clockPin(after))
     ||after.serverMs<before.serverMs||after.worldMs<before.worldMs||wallUtc(after)<wallUtc(before))codes.push('clock-changed-during-readiness-check');
   if(clockGood(after)&&n(p.opensAt)&&(p.opensAt<=after.worldMs||opensUtc(p,after)<=wallUtc(after)))codes.push('publication-window-already-open');
   if(codes.length)return reject(...codes);
   const planDigest=await hash([FORMAT,p.id,p.kind,p.approvalPin,p.registry,p.commitment,p.eligibilityDigest,p.lawDigest,
     p.kind==='assembly'?[p.tier,p.territoryId,t.root,t.version]:p.scopeId,
     clockPin(before),p.opensAt,p.closesAt,roll.player.root,roll.player.registered,roll.politicalNpc.root,
     roll.politicalNpc.registered,roll.politicalNpc.population,roll.politicalNpc.identityRoot,
     roll.politicalNpc.parts.map(b=>[b.first,b.count,b.registered,b.root]),approval.keyHash,approval.approvalPins]);
   return Object.freeze({ready:true,scope:'readiness-only',contestId:p.id,planDigest,kind:p.kind,
    clockRevision:before.revision,rule:law.id,playerRegistered:roll.player.registered,
    politicalNpcRegistered:roll.politicalNpc.registered,politicalNpcPopulation:roll.politicalNpc.population});
  }catch{return reject('authoritative-evidence-unavailable');}
 }
 return Object.freeze({check,
   // The eventual writer must also check these pins against the same transaction
   // or equivalent CAS at commit; this guard intentionally writes no state.
   async recheck(ticket,session){
    if(ticket?.ready!==true||!is(ticket.planDigest,HASH))return reject('invalid-readiness-ticket');
    const latest=await check(ticket.contestId,session);
    if(!latest.ready)return latest;
    return latest.planDigest===ticket.planDigest?latest:reject('readiness-plan-changed');
   }});
}
