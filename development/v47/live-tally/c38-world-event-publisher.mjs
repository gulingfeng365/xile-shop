// Internal writer for signed fictional life events; not a public endpoint.
import {bornC38Cid} from './c38-eligibility-freeze.mjs';
const CONTRACT='xile-c38-game-lifecycle/1';
const POP=25_000_000, MAX_POP=100_000_000;
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,ID=/^[A-Za-z0-9_-]{1,64}$/,CID=/^PN[0-9]{9}$/;
const F=['format','scope','eventId','kind','worldMs','clockRevision','ordinal','cid','district','station','sourceRoot'];
const good=(r,v)=>typeof v==='string'&&r.test(v);
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const check=(v,c)=>{if(!v)throw Error('c38-world-event:'+c);};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const district=(d,s)=>int(d,0,7)&&int(s,d*16,d*16+15);
const raw=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
function normalized(v){
 check(exact(v,F)&&v.format===CONTRACT&&v.scope==='fictional-world-lifecycle'&&good(ID,v.eventId)&&good(H,v.sourceRoot)
   &&int(v.worldMs,1767225600000,253402271999999)&&int(v.clockRevision,1,2147483647)
   &&['birth','residence','outside','deceased'].includes(v.kind),'bad-fact');
 check(v.kind==='birth'?v.ordinal===null&&v.cid===null&&district(v.district,v.station):
  int(v.ordinal,1,MAX_POP)&&good(CID,v.cid)&&(v.kind==='residence'?district(v.district,v.station):v.district===null&&v.station===null),'bad-fact-subject');
 return Object.freeze(Object.fromEntries(F.map(k=>[k,v[k]])));
}
export function npcC38WorldEventBytes(body,keyId){
 check(good(ID,keyId),'unknown-publisher');
 const stable=normalized(body);
 return new TextEncoder().encode(JSON.stringify([CONTRACT,keyId,...F.map(k=>stable[k])]));
}
export function newC38WorldEventPublisher({db,source,readClock,publishers}={}){
 const pins=source?.pins;
 check(typeof db?.prepare==='function'&&typeof source?.read==='function'&&typeof readClock==='function'
  &&pins?.manifestDigest==='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e'
  &&pins.adapterSha256==='91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e'
  &&Array.isArray(publishers)&&publishers.length>=1&&publishers.length<=8,'unconfigured');
 const keys=new Map(),rawKeys=new Set();
 for(const key of publishers){
  check(good(ID,key?.keyId)&&good(H,key.publicKey)&&!keys.has(key.keyId)&&!rawKeys.has(key.publicKey),'bad-keys');
  keys.set(key.keyId,crypto.subtle.importKey('raw',raw(key.publicKey),'Ed25519',false,['verify']));rawKeys.add(key.publicKey);
 }
 const whereClock="EXISTS(SELECT 1 FROM xile_world_segments WHERE revision=(SELECT max(revision) FROM xile_world_segments) AND revision=? AND rate=50)";
 return async function publish(envelope){
  check(exact(envelope,['keyId','signature','body'])&&good(SIG,envelope.signature)&&keys.has(envelope.keyId),'untrusted-envelope');
  const body=normalized(envelope.body),keyId=envelope.keyId,signature=envelope.signature;
  check(await crypto.subtle.verify('Ed25519',await keys.get(keyId),raw(signature),npcC38WorldEventBytes(body,keyId)),'signature-mismatch');
  const p=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const born=body.kind==='birth';
  const read=()=>born?
    q(p,'SELECT seq,birth_world_ms AS world_ms,clock_revision,district,station,source_root FROM xile_c38_civic_births WHERE birth_event_id=?',body.eventId).first():
    q(p,'SELECT seq,ordinal,cid,kind,world_ms,clock_revision,district,station,source_root FROM xile_c38_civic_events WHERE event_id=?',body.eventId).first();
  function result(row,replayed){
   check(row&&int(row.seq,1,Number.MAX_SAFE_INTEGER)&&row.world_ms===body.worldMs&&row.clock_revision===body.clockRevision
    &&row.district===body.district&&row.station===body.station&&row.source_root===body.sourceRoot
    &&(born||(row.ordinal===body.ordinal&&row.cid===body.cid&&row.kind===body.kind)),'conflicting-or-uncommitted-event');
   return Object.freeze({committed:true,replayed,sequence:row.seq,ordinal:born?POP+row.seq:body.ordinal,cid:born?bornC38Cid(row.seq):body.cid});
  }
  const previous=await read();
  if(previous)return result(previous,true);
  const c=await readClock();
  check(c?.source==='xile_world_now'&&c.rate===50&&c.revision===body.clockRevision&&int(c.worldMs,body.worldMs,253402271999999),'stale-or-future-world-clock');
  if(!born&&body.ordinal<=POP){
   const actor=await source.read(body.ordinal,body.worldMs);
   check(actor?.ordinal===body.ordinal&&actor.uid===body.cid&&actor?.profile?.cid===body.cid,'misbound-c38-subject');
  }
  try{
   const written=born?
    await q(p,`INSERT INTO xile_c38_civic_births(birth_event_id,birth_world_ms,clock_revision,district,station,source_root)
       SELECT ?,?,?,?,?,? WHERE ${whereClock}`,body.eventId,body.worldMs,body.clockRevision,body.district,body.station,body.sourceRoot,body.clockRevision).run():
    await q(p,`INSERT INTO xile_c38_civic_events(event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root)
       SELECT ?,?,?,?,?,?,?,?,? WHERE ${whereClock}`,body.eventId,body.ordinal,body.cid,body.worldMs,body.clockRevision,body.kind,
     body.district,body.station,body.sourceRoot,body.clockRevision).run();
   check(written?.success===true&&written.meta?.changes===1,'write-fence-not-held');
  }catch(e){
   // A completed insert can lose its transport acknowledgment. Recover only
   // the exact same durable event, never a replacement or different payload.
   const committed=await read();
   if(!committed)throw e;
   return result(committed,true);
  }
  return result(await read(),false);
 };
}
