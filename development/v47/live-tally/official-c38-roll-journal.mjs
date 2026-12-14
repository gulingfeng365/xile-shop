// C38 official prepublication roll: one independently audited shard per call.
// All selections come from an existing frozen draft, not RPC-supplied content.
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {nationalUniquenessBytes} from './official-identity-bind-national.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
const F=Object.freeze,H=/^[a-f0-9]{64}$/,S=/^[a-f0-9]{128}$/,ID=/^c38-ref-[0-9a-f-]{36}$/,CID=/^PN[0-9]{9}$/;
const PART=50_000,BASE=25_000_000,MAX=100_000_000,TRY=2;
const is=(r,x)=>typeof x==='string'&&r.test(x),n=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const need=(x,c)=>{if(!x)throw Error('official-roll-journal:'+c);};
const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
const raw=x=>Uint8Array.from(x.match(/../g),b=>Number.parseInt(b,16));
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const main=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const q=(db,sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
const field=['part','first','count','registered','rollRoot'];
const equal=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const geometry=(p,f)=>{
 const first=p*PART+1;return {part:p,first,count:Math.min(PART,f.population-first+1)};
};
const statements={
 latest:'SELECT * FROM xile_ref_national_roll_parts WHERE election_id=? ORDER BY part DESC LIMIT 1',
 all:'SELECT * FROM xile_ref_national_roll_parts WHERE election_id=? ORDER BY part LIMIT 2001',
 part:'SELECT * FROM xile_ref_national_roll_parts WHERE election_id=? AND part=?',
 lease:'INSERT INTO xile_ref_national_roll_leases(election_id,part,token,until_ms,attempt) VALUES(?,?,?,CAST(unixepoch(\'subsec\')*1000 AS INTEGER)+120000,1)'+
   ' ON CONFLICT(election_id,part) DO UPDATE SET token=excluded.token,until_ms=excluded.until_ms,attempt=attempt+1'+
   ' WHERE until_ms<=CAST(unixepoch(\'subsec\')*1000 AS INTEGER) AND attempt<?',
 lookup:'SELECT token,until_ms,attempt FROM xile_ref_national_roll_leases WHERE election_id=? AND part=?',
 put:'INSERT INTO xile_ref_national_roll_parts(election_id,basis_digest,authority_pin,commitment,part,first_ordinal,person_count,registered,first_cid,last_cid,roll_root,signature,lease_token) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)'
};
const entry=r=>r&&({part:r.part,first:r.first_ordinal,count:r.person_count,registered:r.registered,rollRoot:r.roll_root});
function partBytes(x,p,firstCid,lastCid){
 return bytes(['xile-national-c38-audited-shard/1',x.id,x.fence.basisDigest,x.registry,x.commitment,x.authorityPin,x.identityRoot,x.snapshotRoot,
  p.part,p.first,p.count,p.registered,p.rollRoot,firstCid,lastCid]);
}
function trust(x,id){
 need(is(ID,id)&&x?.id===id&&x.fence?.contestId===id&&n(x.fence?.population,BASE,MAX)&&
  [x.fence?.basisDigest,x.registry,x.commitment,x.authorityPin,x.identityRoot,x.snapshotRoot].every(k=>is(H,k)),'unbound-draft');
 return x;
}
function validRow(r,x,geometryExpected){
 return r?.election_id===x.id&&r.basis_digest===x.fence.basisDigest&&r.authority_pin===x.authorityPin&&r.commitment===x.commitment&&
  equal(entry(r),geometryExpected,['part','first','count'])&&n(r.registered,0,r.person_count)&&is(H,r.roll_root)&&is(S,r.signature)&&
  n(r.first_cid,1,999_999_999)&&n(r.last_cid,r.first_cid+r.person_count-1,999_999_999);
}
export function createC38RollAuditJournal({db,eligibility,readJob,auditorPrivateKey,auditorPublicKey}={}){
 need(typeof db?.prepare==='function'&&typeof eligibility?.readPart==='function'&&typeof readJob==='function'&&
  auditorPrivateKey?.type==='private'&&auditorPrivateKey.extractable===false&&auditorPrivateKey.algorithm?.name==='Ed25519'&&
  auditorPrivateKey.usages.includes('sign')&&auditorPublicKey?.type==='public'&&auditorPublicKey.algorithm?.name==='Ed25519','configuration');
 const verifiedRow=(r,x)=>crypto.subtle.verify('Ed25519',auditorPublicKey,raw(r.signature),
  partBytes(x,entry(r),r.first_cid,r.last_cid));
 async function sign(message){
  const result=await crypto.subtle.sign('Ed25519',auditorPrivateKey,message);
  need(await crypto.subtle.verify('Ed25519',auditorPublicKey,result,message),'key-mismatch');
  return hex(result);
 }
 async function advance(id){
  const x=trust(await readJob(id),id),p=main(db);
  const rows=Math.ceil(x.fence.population/PART);
  const previous=await q(p,statements.latest,id).first();
  if(previous){
   need(n(previous.part,0,rows-1)&&validRow(previous,x,geometry(previous.part,x.fence))&&await verifiedRow(previous,x),'last-part');
   if(previous.part===rows-1)return F({status:'ready',id,parts:rows});
  }
  const i=previous?previous.part+1:0,g=geometry(i,x.fence);
  const now=Date.now(),token=crypto.randomUUID();
  await q(p,statements.lease,id,i,token,TRY).run();
  const lease=await q(p,statements.lookup,id,i).first();
  if(lease?.token!==token)return F({status:lease?.attempt>=TRY&&lease.until_ms<=now?'attempt-limit':'busy',id,part:i});
  // A completed retry must not rescan a shard; one monotone CID proof across
  // every observed identity (including ineligible ones) is enough for uniqueness.
  const committed=await q(p,statements.part,id,i).first();
  if(committed){
   need(validRow(committed,x,g)&&await verifiedRow(committed,x),'divergent-checkpoint');
   return F({status:'checkpointed',id,part:i,parts:rows});
  }
  let scanned=0,lo=null,hi=previous?.last_cid??0;
  const eligibleCids=[];
  const actual=await eligibility.readPart({fence:x.fence,expectedBasis:x.fence.basisDigest,part:i,commitment:x.commitment,visit(row){
   const value=is(CID,row.cid)?Number(row.cid.slice(2)):NaN;
   need(scanned<g.count&&row.ordinal===g.first+scanned&&value>hi&&typeof row.eligible==='boolean','cid-order-or-gap');
   lo??=value;hi=value;scanned++;
   if(row.eligible)eligibleCids.push(row.cid);
  }});
  need(actual?.basisDigest===x.fence.basisDigest&&equal(actual,g,['part','first','count'])&&scanned===g.count&&
   actual.registered===eligibleCids.length&&is(H,actual.rollRoot)&&
   actual.rollRoot===await npcV2FrozenRollRoot({contestId:id,commitment:x.commitment,part:i},eligibleCids),'roll-root');
  const e=F(Object.fromEntries(field.map(k=>[k,actual[k]])));
  const signature=await sign(partBytes(x,e,lo,hi));
  try{await q(p,statements.put,id,x.fence.basisDigest,x.authorityPin,x.commitment,i,g.first,g.count,e.registered,lo,hi,e.rollRoot,signature,token).run();}
  catch(err){if(!await q(p,statements.part,id,i).first())throw err;}
  const read=await q(p,statements.part,id,i).first();
  need(validRow(read,x,g)&&equal(entry(read),e,field)&&read.first_cid===lo&&read.last_cid===hi&&await verifiedRow(read,x),'checkpoint-not-recorded');
  return F({status:'checkpointed',id,part:i,parts:rows});
 }
 async function packageFor(id){
  const x=trust(await readJob(id),id),size=Math.ceil(x.fence.population/PART),p=main(db);
  const a=await q(p,statements.all,id).all();
  need(a?.success===true&&Array.isArray(a.results)&&a.results.length===size,'incomplete-journal');
  let high=0,scanned=0,distinctRegistered=0;
  const parts=[];
  for(const [i,r] of a.results.entries()){
   const g=geometry(i,x.fence);
   need(validRow(r,x,g)&&r.first_cid>high&&await verifiedRow(r,x),'bad-audit-chain');
   high=r.last_cid;scanned+=r.person_count;distinctRegistered+=r.registered;parts.push(entry(r));
  }
  const pkg=await encodeC38RollPackage({...x,fence:x.fence,parts});
  need(scanned===x.fence.population&&distinctRegistered===pkg.registered,'incomplete-audit-chain');
  const proof={id,registry:x.registry,identityRoot:x.identityRoot,manifest:pkg.manifest,commitment:x.commitment,
   basisDigest:x.fence.basisDigest,parts:size,scanned,distinctRegistered};
  return F({packageText:pkg.text,certificate:F({...proof,signature:await sign(nationalUniquenessBytes(proof))})});
 }
 return F({advance,packageFor});
}
