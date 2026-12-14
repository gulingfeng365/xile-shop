// Private prepublication only. The upstream World service signs a gapless
// C38 lifecycle-only stream exported from the census epoch through the exact
// cutoff. It must not derive its witness from this projection. No signer,
// synthetic fallback, HTTP handler, live poll or user query lives here.
import {npcV2ProfileDocumentHash as hash} from './npc-v2-frozen-profile-source.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
const F=Object.freeze,H=/^[a-f0-9]{64}$/,S=/^[a-f0-9]{128}$/;
const need=(v,m)=>{if(!v)throw Error('national-lifecycle:'+m);};
const nat=n=>Number.isSafeInteger(n)&&n>=0&&n<=253402271999999;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const enc=new TextEncoder(),digest=v=>hash(JSON.stringify(v));
const prefix='xile-c38-world-lifecycle';
const coverageFields=['id','basisDigest','clockRevision','anchorWorldMs','anchorServerMs','cutoffWorldMs',
 'sourceSnapshotRoot','sourceThroughWorldMs','sourceHighWater','appliedHighWater','birthHighWater','eventHighWater',
 'projectionRoot','attestation','issuedAtUtcMs','expiresAtUtcMs'];
const joinFields=['id','registry','basisDigest','lifecycleDigest','identityRoot','snapshotRoot'];
function wire(type,keyId,v,fields){
 need(is(/^[A-Za-z0-9_-]{1,64}$/,keyId)&&exact(v,fields),'evidence-format');
 return enc.encode(JSON.stringify([prefix+'/'+type+'/1','production','national-referendum',keyId,...fields.map(k=>v[k])]));
}
export const lifecycleCoverageBytes=(keyId,v)=>wire('complete-cutoff',keyId,v,coverageFields);
export const lifecycleBindingBytes=(keyId,v)=>wire('bind-authority',keyId,v,joinFields);
const main=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const stmt=(db,sql,...a)=>db.prepare(sql).bind(...a);
const hex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const readHead=`SELECT w.revision,w.rate,w.anchor_server_ms,w.anchor_world_ms,w.world_ms,w.server_ms,r.real_ms AS real_utc_ms,
 (SELECT coalesce(max(seq),0) FROM xile_c38_civic_births) born,
 (SELECT coalesce(max(seq),0) FROM xile_c38_civic_events) events FROM xile_world_now w CROSS JOIN xile_real_instant r`;
const births=`SELECT seq,birth_event_id event_id,birth_world_ms world_ms,clock_revision,district,station,source_root
 FROM xile_c38_civic_births WHERE seq BETWEEN ? AND ? ORDER BY seq`;
const events=`SELECT seq,event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root
 FROM xile_c38_civic_events WHERE seq BETWEEN ? AND ? ORDER BY seq`;
// The source signs its EXPECTED projection, including each fact's content;
// equal counts alone never suffice. Only sparse deltas are read, in private
// freeze jobs, not on player requests. Reject over-budget exports as a whole.
async function replay(p,f){
 need(f.birthHighWater+f.eventHighWater<=8192,'checkpoint-job-required');
 let root=await digest([prefix+'/projection/1',f.censusManifest,f.censusAdapter]);
 for(const [kind,sql,n] of [['birth',births,f.birthHighWater],['event',events,f.eventHighWater]]){
  for(let from=1;from<=n;from+=256){
   const end=Math.min(from+255,n),page=await stmt(p,sql,from,end).all();
   need(page?.success===true&&Array.isArray(page.results)&&page.results.length===end-from+1,'projection-gap');
   const facts=page.results.map((r,i)=>{
    need(r.seq===from+i&&r.clock_revision<=f.clockRevision&&r.world_ms<=f.cutoffWorldMs&&
      is(H,r.source_root)&&is(/^[A-Za-z0-9_-]{1,64}$/,r.event_id),'projection-range');
    return [r.seq,r.event_id,r.world_ms,r.clock_revision,r.kind??'birth',r.ordinal??null,r.cid??null,r.district,r.station,r.source_root];
   });
   root=await digest([prefix+'/page/1',root,kind,from,facts]);
  }
 }
 return root;
}
export function createLifecycleGate({env,lifecycleAuthority}={}){
 const db=env?.XILE_WORLD_DB,{keyId,publicKey,readCoverage,readBinding}=lifecycleAuthority??{};
 need(db?.prepare&&db!==env.XILE_ELECTION_DB&&db!==env.XILE_DB&&is(H,publicKey)&&
  is(/^[A-Za-z0-9_-]{1,64}$/,keyId)&&typeof readCoverage==='function'&&typeof readBinding==='function','unconfigured');
 const key=crypto.subtle.importKey('raw',hex(publicKey),'Ed25519',false,['verify']);
 async function signed(answer,bytes){
  need(exact(answer,['keyId','body','signature'])&&answer.keyId===keyId&&is(S,answer.signature),'unsigned');
  const v=F({...answer.body}),raw=bytes(keyId,v);
  need(await crypto.subtle.verify('Ed25519',await key,hex(answer.signature),raw),'signature');
  return {v,raw};
 }
 async function verify(f,d,{storedDigest,authority}={}){
  const id=f?.contestId,p=main(db);
  need(d?.id===id&&d.clockRevision===f.clockRevision&&d.opensAtGameMs>f.cutoffWorldMs&&
    is(H,f.basisDigest)&&await c38EligibilityBasisDigest(f)===f.basisDigest,'draft');
  const first=storedDigest===undefined;
  need(!first||!authority,'unfrozen-review');
  const {v,raw}=await signed(await readCoverage(F({id,fence:f})),lifecycleCoverageBytes);
  const n=f.eventHighWater+f.birthHighWater;
  need(v.id===id&&v.basisDigest===f.basisDigest&&v.clockRevision===f.clockRevision&&v.cutoffWorldMs===f.cutoffWorldMs&&
   v.sourceThroughWorldMs===f.cutoffWorldMs&&v.eventHighWater===f.eventHighWater&&v.birthHighWater===f.birthHighWater&&
   v.sourceHighWater===n&&v.appliedHighWater===n&&v.attestation===(n?'complete':'explicit-no-changes')&&
   is(H,v.projectionRoot)&&is(H,v.sourceSnapshotRoot)&&!['0'.repeat(64),v.projectionRoot,f.censusManifest,f.censusAdapter,
    '4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274'].includes(v.sourceSnapshotRoot),'coverage');
  const lifecycleDigest=await hash(new TextDecoder().decode(raw));
  need(first||is(H,storedDigest)&&storedDigest===lifecycleDigest,'changed-witness');
  const observed=async()=>{
   const c=await p.prepare(readHead).first();
   need(c?.revision===f.clockRevision&&c.rate===50&&c.anchor_world_ms===v.anchorWorldMs&&c.anchor_server_ms===v.anchorServerMs&&
    [c.anchor_world_ms,c.anchor_server_ms,c.world_ms,c.server_ms,c.real_utc_ms,v.issuedAtUtcMs,v.expiresAtUtcMs].every(nat)&&
    c.world_ms===c.anchor_world_ms+50*(c.server_ms-c.anchor_server_ms)&&c.world_ms>=v.cutoffWorldMs,'clock');
   const at=v.anchorServerMs+(v.cutoffWorldMs-v.anchorWorldMs)/50;
   need(Number.isSafeInteger(at)&&at>=v.anchorServerMs&&v.issuedAtUtcMs>=at&&v.issuedAtUtcMs<=c.real_utc_ms&&
    v.issuedAtUtcMs-at<=120000&&(!first||c.real_utc_ms-at<=120000)&&v.expiresAtUtcMs>c.real_utc_ms&&
    v.expiresAtUtcMs>=Date.parse(d.opensAt)&&c.world_ms<d.opensAtGameMs,'stale');
   need(c.born>=f.birthHighWater&&c.events>=f.eventHighWater&&
    (!first||c.born===f.birthHighWater&&c.events===f.eventHighWater),'not-current');
  };
  await observed();
  // The two immutable gapless projection tables are the only local sources.
  // Replays read the stored digest and fresh source attestation instead of
  // rescanning them. Later lifecycle arrivals belong to the next contest.
  if(first){
   need(await replay(p,f)===v.projectionRoot,'projection-root');
   await observed();
  }
  if(authority){
   const {registry,identityRoot,snapshotRoot}=authority;
   need(authority.verified===true&&authority.id===id&&authority.worldMs===v.cutoffWorldMs&&
    authority.population===f.population&&authority.sourceContext?.clockRevision===v.clockRevision&&
    [registry,identityRoot,snapshotRoot].every(x=>is(H,x)),'authority');
   const join=F({id,registry,basisDigest:f.basisDigest,lifecycleDigest,identityRoot,snapshotRoot});
   const proof=await signed(await readBinding(join),lifecycleBindingBytes);
   need(joinFields.every(k=>proof.v[k]===join[k]),'snapshot-mismatch');
  }
  return lifecycleDigest;
 }
 return F({verify});
}
