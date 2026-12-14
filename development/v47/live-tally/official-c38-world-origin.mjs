// No HTTP endpoint, generic signer, historical backfill or bound-ballot writer.
// Only the private world service is allowed to hold this key and call activate.
import {npcC38WorldEventBytes} from './c38-world-event-publisher.mjs';
import {bornC38Cid,c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {npcV2ProfileDocumentHash as hash} from './npc-v2-frozen-profile-source.mjs';
import {lifecycleCoverageBytes,lifecycleBindingBytes} from './official-r-launch-lifecycle.mjs';
const F=Object.freeze,utf8=new TextEncoder(),str=new TextDecoder();
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,ID=/^[A-Za-z0-9_-]{1,64}$/;
const need=(x,c)=>{if(!x)throw Error('c38-world-origin:'+c);};
const fit=(r,x)=>typeof x==='string'&&r.test(x);
const asHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const raw=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
const pub=h=>crypto.subtle.importKey('raw',raw(h),'Ed25519',false,['verify']);
const sha=x=>hash(JSON.stringify(x));
const pins=F({schema:'c38-census-1',total:25000000,sourceCount:37881356,shardSize:50000,
 manifestDigest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
 adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',
 publicWorkerBlockSha256:'3ee6db7647cbfb2d72e97ba977fb97b69a67949731c60b7992921ea1d9d4bb76',
 purpose:'signed-fictional-census-baseline-only',liveState:false,officialVoting:false});
export const c38CatalogIdentityRoot='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274';
const dom='xile-c38-world-origin/1',project='xile-c38-world-lifecycle';
const query=(p,s,...args)=>args.length?p.prepare(s).bind(...args):p.prepare(s);
const one=(p,s,...args)=>query(p,s,...args).first();
const clockSQL=`SELECT revision,anchor_world_ms,anchor_server_ms,world_ms,server_ms,rate,
 (SELECT coalesce(max(seq),0) FROM xile_c38_source) AS head,
 (SELECT coalesce(max(seq),0) FROM xile_c38_civic_events) AS events,
 (SELECT coalesce(max(seq),0) FROM xile_c38_civic_births) AS born FROM xile_world_now`;
const clock=async p=>{
 const c=await one(p,clockSQL);
 need(c?.rate===50&&c.server_ms>=c.anchor_server_ms&&c.world_ms===c.anchor_world_ms+50*(c.server_ms-c.anchor_server_ms)
  &&c.head===c.events+c.born,'clock-or-lag');
 return c;
};
const fromRow=r=>({format:'xile-c38-game-lifecycle/1',scope:'fictional-world-lifecycle',kind:r.kind,eventId:r.event_id,
 cid:r.cid,ordinal:r.ordinal,district:r.district,station:r.station,worldMs:r.world_ms,clockRevision:r.revision,sourceRoot:r.source_root});
const currentSql='SELECT * FROM xile_c38_origin WHERE singleton=1';
export async function createC38WorldOrigin({db,source,keyId,publicKey,signingKey,publishers=[],readBoundDraft,readBoundSnapshot}={}){
 need(typeof db?.prepare==='function'&&typeof source?.read==='function'&&
  Object.keys(pins).every(k=>source.pins?.[k]===pins[k])&&fit(ID,keyId)&&fit(H,publicKey)&&
  signingKey?.type==='private'&&signingKey.algorithm.name==='Ed25519'&&!signingKey.extractable&&signingKey.usages.includes('sign')&&
  Array.isArray(publishers)&&publishers.length<=8,'bindings');
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const self=await pub(publicKey),keys=new Map(),seen=new Set([publicKey]);
 for(const x of publishers){
  need(fit(ID,x.keyId)&&x.keyId!==keyId&&fit(H,x.publicKey)&&!keys.has(x.keyId)&&!seen.has(x.publicKey),'publisher');
  keys.set(x.keyId,await pub(x.publicKey));seen.add(x.publicKey);
 }
 const sign=async bytes=>{
  const sig=await crypto.subtle.sign('Ed25519',signingKey,bytes);
  need(await crypto.subtle.verify('Ed25519',self,sig,bytes),'signer-mismatch');return asHex(sig);
 };
 const base=r=>[dom,'activation-no-backfill',keyId,publicKey,pins,c38CatalogIdentityRoot,r.revision,r.world_ms,r.server_ms];
 async function origin(p){
  const r=await one(p,currentSql);
  need(r&&fit(SIG,r.signature)&&r.root===await sha(base(r))&&await crypto.subtle.verify('Ed25519',self,raw(r.signature),
   utf8.encode(JSON.stringify(base(r)))),'missing-or-invalid-genesis');
  const segment=await one(p,'SELECT rate,anchor_world_ms,anchor_server_ms FROM xile_world_segments WHERE revision=?',r.revision);
  need(segment?.rate===50&&r.server_ms>=segment.anchor_server_ms&&
    r.world_ms===segment.anchor_world_ms+50*(r.server_ms-segment.anchor_server_ms),'invalid-origin-clock');
  return r;
 }
 async function readWater(){
  const p=primary(),r=await origin(p),c=await clock(p);
  return F({genesisRoot:r.root,genesisWorldMs:r.world_ms,genesisServerMs:r.server_ms,genesisRevision:r.revision,
   censusManifest:pins.manifestDigest,catalogIdentityRoot:c38CatalogIdentityRoot,basePopulation:pins.total,
   clockRevision:c.revision,worldMs:c.world_ms,sourceHighWater:c.head,birthHighWater:c.born,eventHighWater:c.events,
   appliedHighWater:c.born+c.events});
 }
 async function activate(){
  const p=primary();
  if(!await one(p,currentSql)){
   const c=await clock(p);
   need(c.head===0,'existing-state');
   for(const [i,id] of [[1,'PN000000003'],[12500000,'PN018941667'],[25000000,'PN037881356']]){
    const a=await source.read(i,c.world_ms);
    need(a?.ordinal===i&&a.uid===id&&a.worldMs===c.world_ms&&a.profile.cid===id&&a.profile.censusTier==='political','catalog');
   }
   const root=await sha(base(c)),signature=await sign(utf8.encode(JSON.stringify(base(c))));
   try{await query(p,'INSERT INTO xile_c38_origin VALUES(1,?,?,?,?,?)',c.revision,c.world_ms,c.server_ms,root,signature).run();}
   catch(e){if(!await one(p,currentSql))throw e;}
  }
  return readWater();
 }
 async function verified(body,issuer,sig){
  need(keys.has(issuer)&&fit(SIG,sig)&&await crypto.subtle.verify('Ed25519',keys.get(issuer),raw(sig),
    npcC38WorldEventBytes(body,issuer)),'invalid-world-event');
 }
 async function publish(x){
  const {keyId:issuer,signature}=x,b=F({...x.body});
  await verified(b,issuer,signature);
  const p=primary(),o=await origin(p);
  const prior=()=>one(p,'SELECT * FROM xile_c38_source WHERE event_id=?',b.eventId);
  const receipt=(r,replayed)=>{
   need(r?.publisher===issuer&&r.signature===signature&&Object.keys(b).every(k=>fromRow(r)[k]===b[k]),'event-conflict');
   return F({committed:true,replayed,sequence:r.seq,ordinal:b.ordinal??pins.total+r.birth_water,cid:b.cid??bornC38Cid(r.birth_water)});
  };
  const old=await prior();if(old)return receipt(old,true);
  if(b.ordinal!==null&&b.ordinal<=pins.total){
   const actor=await source.read(b.ordinal,b.worldMs);
   need(actor?.ordinal===b.ordinal&&actor.uid===b.cid&&actor.profile?.cid===b.cid,'wrong-cid');
  }
  const c=await clock(p);
  need(c.revision===b.clockRevision&&b.worldMs>=o.world_ms&&b.worldMs<=c.world_ms,'event-clock');
  try{
   await query(p,`INSERT INTO xile_c38_source(seq,event_id,kind,ordinal,cid,district,station,world_ms,revision,
     source_root,publisher,signature,birth_water,event_water) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,c.head+1,b.eventId,b.kind,
    b.ordinal,b.cid,b.district,b.station,b.worldMs,b.clockRevision,b.sourceRoot,issuer,signature,
    c.born+Number(b.kind==='birth'),c.events+Number(b.kind!=='birth')).run();
  }catch(e){const row=await prior();if(row)return receipt(row,true);throw e;}
  return receipt(await prior(),false);
 }
 // Rebuild the expected projection exclusively from the authoritative, signed
 // upstream records. Never sign a count or content read from the projection.
 async function roots(p,f,o,n){
  need(n<=8192,'checkpoint-job-required');
  let root=await sha([dom,'source',o.root,f.clockRevision,f.cutoffWorldMs,n]);
  let projection=await sha([project+'/projection/1',pins.manifestDigest,pins.adapterSha256]);
  const births=[],events=[];
  for(let i=1;i<=n;i+=256){
   const end=Math.min(n,i+255),rows=await query(p,'SELECT * FROM xile_c38_source WHERE seq BETWEEN ? AND ? ORDER BY seq',i,end).all();
   need(rows?.success&&rows.results.length===end-i+1,'source-gap');
   const documents=[];
   for(const r of rows.results){
    const b=fromRow(r);
    need(r.seq===births.length+events.length+1&&r.world_ms>=o.world_ms&&r.world_ms<=f.cutoffWorldMs&&r.revision<=f.clockRevision,'source-cursor');
    await verified(b,r.publisher,r.signature);
    documents.push([r.seq,r.publisher,r.signature]);
    const list=r.kind==='birth'?births:events;
    list.push([list.length+1,r.event_id,r.world_ms,r.revision,r.kind,r.ordinal,r.cid,r.district,r.station,r.source_root]);
    need(r.birth_water===births.length&&r.event_water===events.length,'watermark');
   }
   root=await sha([dom,'page',root,i,documents]);
  }
  need(f.birthHighWater===births.length&&f.eventHighWater===events.length,'prefix');
  for(const [kind,rows] of [['birth',births],['event',events]])
   for(let i=0;i<rows.length;i+=256)projection=await sha([project+'/page/1',projection,kind,i+1,rows.slice(i,i+256)]);
  return {sourceSnapshotRoot:root,projectionRoot:projection};
 }
 async function accepted(p,basisDigest){
  const r=await one(p,'SELECT * FROM xile_c38_exports WHERE basis=?',basisDigest);
  if(!r)return null;
  const body=F(JSON.parse(r.body)),bytes=lifecycleCoverageBytes(keyId,body);
  need(body.basisDigest===basisDigest&&r.digest===await hash(str.decode(bytes))&&fit(SIG,r.signature)&&
   await crypto.subtle.verify('Ed25519',self,raw(r.signature),bytes),'invalid-export');
  return F({keyId,body,signature:r.signature});
 }
 async function readCoverage({id,fence}){
  const f=F({...fence,districts:F([...fence.districts])});
  need(f.contestId===id&&/^c38-ref-[a-f0-9-]{36}$/.test(id)&&f.districts.length===8&&f.districts.every((d,i)=>d===i)&&
   f.basisDigest===await c38EligibilityBasisDigest(f)&&typeof readBoundDraft==='function','scope');
  const p=primary(),o=await origin(p),d=await readBoundDraft(id),c=await clock(p);
  need(d?.id===id&&d.kind==='referendum'&&d.clockRevision===c.revision&&d.opensAtGameMs>c.world_ms&&
   f.clockRevision===c.revision&&f.cutoffWorldMs>=Math.max(o.world_ms,c.anchor_world_ms)&&
   f.cutoffWorldMs<=c.world_ms&&(f.cutoffWorldMs-c.anchor_world_ms)%50===0,'draft-clock');
  const old=await accepted(p,f.basisDigest);
  if(old)return old;
  need(c.born===f.birthHighWater&&c.events===f.eventHighWater&&c.world_ms-f.cutoffWorldMs<=6000000,'water-changed');
  const rootsAt=await roots(p,f,o,c.head),expiresAtUtcMs=Date.parse(d.closesAt);
  need(Number.isSafeInteger(expiresAtUtcMs)&&expiresAtUtcMs>Date.parse(d.opensAt)&&Date.parse(d.opensAt)>c.server_ms,'window');
  const body={id,basisDigest:f.basisDigest,clockRevision:c.revision,anchorWorldMs:c.anchor_world_ms,anchorServerMs:c.anchor_server_ms,
   cutoffWorldMs:f.cutoffWorldMs,...rootsAt,sourceThroughWorldMs:f.cutoffWorldMs,sourceHighWater:c.head,appliedHighWater:c.head,
   birthHighWater:f.birthHighWater,eventHighWater:f.eventHighWater,attestation:c.head?'complete':'explicit-no-changes',
   issuedAtUtcMs:c.server_ms,expiresAtUtcMs};
  const bytes=lifecycleCoverageBytes(keyId,body),signature=await sign(bytes),digest=await hash(str.decode(bytes));
  try{await query(p,'INSERT INTO xile_c38_exports VALUES(?,?,?,?,?,?,?,?)',f.basisDigest,id,f.cutoffWorldMs,c.revision,c.head,
   digest,JSON.stringify(body),signature).run();}
  catch(e){if(!await accepted(p,f.basisDigest))throw e;}
  const out=await accepted(p,f.basisDigest);
  need(out?.body.id===id&&out.body.sourceSnapshotRoot===rootsAt.sourceSnapshotRoot,'uncommitted');
  return out;
 }
 async function readBinding(input){
  const {id,registry,basisDigest,lifecycleDigest,identityRoot,snapshotRoot}=input;
  const body=F({id,registry,basisDigest,lifecycleDigest,identityRoot,snapshotRoot});
  need([registry,basisDigest,lifecycleDigest,identityRoot,snapshotRoot].every(x=>fit(H,x))&&
   typeof readBoundSnapshot==='function','snapshot-required');
  const p=primary();await origin(p);
  const x=await accepted(p,basisDigest),v=x?.body,c=await clock(p);
  need(v?.id===id&&v.clockRevision===c.revision&&v.expiresAtUtcMs>c.server_ms&&
   await hash(str.decode(lifecycleCoverageBytes(keyId,v)))===lifecycleDigest,'coverage-required');
  // Fetch using ONLY the contest id, never echo the caller's candidate roots.
  const approved=await readBoundSnapshot(id);
  need(approved?.verified===true&&Object.keys(body).every(k=>approved[k]===body[k])&&
   approved.clockRevision===v.clockRevision&&approved.worldMs===v.cutoffWorldMs&&
   approved.population===pins.total+v.birthHighWater,'unbound-snapshot');
  return F({body,keyId,signature:await sign(lifecycleBindingBytes(keyId,body))});
 }
 return F({activate,readWater,publish,lifecycleAuthority:F({keyId,publicKey,readCoverage,readBinding})});
}
