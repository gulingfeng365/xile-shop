// Canonical mutation RPC for the trusted political-world simulator. The
// authoritative event insert and electoral projection share one transaction.
// No historical clock, source root, signing payload or current state from the caller.
import {npcC38WorldEventBytes} from './c38-world-event-publisher.mjs';
import {ageAtWorldTime,bornC38Cid} from './c38-eligibility-freeze.mjs';
import {npcV2ProfileDocumentHash} from './npc-v2-frozen-profile-source.mjs';
const TOTAL=25_000_000;
const readStateSql=`WITH moment AS (
 SELECT c.world_ms,c.revision,o.root FROM xile_world_now c CROSS JOIN xile_c38_origin o
 WHERE c.rate=50 AND o.singleton=1
), change AS (
 SELECT e.cid,e.kind,e.world_ms,e.district,e.station,e.seq
 FROM xile_c38_civic_events e CROSS JOIN moment m WHERE e.ordinal=?2
  AND e.world_ms<=m.world_ms AND e.clock_revision<=m.revision
 ORDER BY e.world_ms DESC LIMIT 1
) SELECT m.world_ms,m.revision,m.root,e.cid,e.kind,e.world_ms AS changed_world_ms,e.district AS moved_district,
 e.station AS moved_station,e.seq,b.birth_world_ms,b.district,b.station
 FROM moment m LEFT JOIN change e ON true
 LEFT JOIN xile_c38_civic_births b ON b.seq=?2-25000000 AND b.birth_world_ms<=m.world_ms AND b.clock_revision<=m.revision
 WHERE m.root=?1`;
const ID=/^[a-zA-Z0-9_-]{16,64}$/,CID=/^PN[0-9]{9}$/;
const need=(x,c)=>{if(!x)throw Error('c38-world-command:'+c);};
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
 Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export async function createC38WorldCommands({db,authority,issuer,signingKey,source}={}){
 need(typeof db?.prepare==='function'&&typeof authority?.readWater==='function'&&
  typeof authority?.publish==='function'&&typeof issuer==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(issuer)&&
  signingKey?.type==='private'&&signingKey.algorithm?.name==='Ed25519'&&!signingKey.extractable&&
  signingKey.usages.includes('sign')&&typeof source?.read==='function'&&source?.pins?.total===TOTAL,'unconfigured');
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 async function command(kind,input){
  const newborn=kind==='birth',hasStation=newborn||kind==='residence';
  const keys=['eventId',...newborn?[]:['ordinal','cid'],...hasStation?['district','station']:[]];
  need(exact(input,keys)&&typeof input.eventId==='string'&&ID.test(input.eventId),'command-shape');
  const {eventId}=input,ordinal=newborn?null:input.ordinal,cid=newborn?null:input.cid;
  const district=hasStation?input.district:null,station=hasStation?input.station:null;
  need((newborn||(int(ordinal,1,100000000)&&typeof cid==='string'&&CID.test(cid)))&&
    (!hasStation||(int(district,0,7)&&int(station,district*16,district*16+15))),'subjects');
  const sourceRoot=await npcV2ProfileDocumentHash(JSON.stringify([
   'xile-c38-canonical-world-command/1',issuer,eventId,kind,ordinal,cid,district,station]));
  const p=primary();
  const read=()=>p.prepare('SELECT * FROM xile_c38_source WHERE event_id=?').bind(eventId).first();
  const body=(worldMs,clockRevision)=>({format:'xile-c38-game-lifecycle/1',scope:'fictional-world-lifecycle',
   eventId,kind,worldMs,clockRevision,ordinal,cid,district,station,sourceRoot});
  const replay=r=>{
   need(r.publisher===issuer&&r.source_root===sourceRoot&&r.kind===kind&&r.ordinal===ordinal&&r.cid===cid&&
    r.district===district&&r.station===station,'conflicting-command');
   // Re-verify the persisted original, including the signature and epoch.
   return authority.publish({keyId:issuer,signature:r.signature,body:body(r.world_ms,r.revision)});
  };
  const prior=await read();
  if(prior)return replay(prior);
  const w=await authority.readWater();
  need(int(w?.clockRevision,1,2147483647)&&int(w?.worldMs,w.genesisWorldMs,253402271999999),'clock');
  const fact=body(w.worldMs,w.clockRevision);
  const signature=hex(await crypto.subtle.sign('Ed25519',signingKey,npcC38WorldEventBytes(fact,issuer)));
  try{return await authority.publish({keyId:issuer,signature,body:fact});}
  catch(error){
   // Retry only an identical command. Never mask a lost write or a genuine
   // stale/closed clock fence. Callers may retry unchanged on another tick.
   const committed=await read();
   if(committed)return replay(committed);
   throw error;
  }
 }
 async function readState(input){
  need(exact(input,['ordinal','cid'])&&int(input.ordinal,1,100000000)&&
   typeof input.cid==='string'&&CID.test(input.cid),'state-subject');
  const {ordinal,cid}=input,w=await authority.readWater();
  const r=await primary().prepare(readStateSql).bind(w.genesisRoot,ordinal).first();
  need(r?.root===w.genesisRoot&&r.world_ms>=w.worldMs&&r.revision>=w.clockRevision,'state-clock');
  const clockAt=r.kind==='deceased'?r.changed_world_ms:r.world_ms;
  let age,baseDistrict,baseStation;
  if(ordinal<=TOTAL){
   const npc=await source.read(ordinal,clockAt);
   need(npc?.ordinal===ordinal&&npc.uid===cid&&npc.profile?.cid===cid&&npc.profile.aliveInBaseline,'state-identity');
   ({age,district:baseDistrict,station:baseStation}=npc.profile);
  }else{
   if(r.birth_world_ms===null)return null;
   need(cid===bornC38Cid(ordinal-TOTAL),'state-identity');
   age=ageAtWorldTime(r.birth_world_ms,clockAt);baseDistrict=r.district;baseStation=r.station;
  }
  need((r.cid===null||r.cid===cid)&&Number.isSafeInteger(age),'state-facts');
  const status=r.kind==='deceased'?'deceased':r.kind==='outside'?'outside':'resident';
  const district=r.kind?r.moved_district:baseDistrict,station=r.kind?r.moved_station:baseStation;
  return Object.freeze({ordinal,cid,age,status,district,station,worldMs:r.world_ms,clockRevision:r.revision});
 }
 return Object.freeze({birth:x=>command('birth',x),move:x=>command('residence',x),
  leave:x=>command('outside',x),death:x=>command('deceased',x),readState});
}
