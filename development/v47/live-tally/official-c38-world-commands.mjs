// Canonical mutation RPC for the trusted political-world simulator. The
// authoritative event insert and electoral projection share one transaction.
// No historical clock, source root, signing payload or current state from the caller.
import {npcC38WorldEventBytes} from './c38-world-event-publisher.mjs';
import {npcV2ProfileDocumentHash} from './npc-v2-frozen-profile-source.mjs';
const ID=/^[a-zA-Z0-9_-]{16,64}$/,CID=/^PN[0-9]{9}$/;
const need=(x,c)=>{if(!x)throw Error('c38-world-command:'+c);};
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
 Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export async function createC38WorldCommands({db,authority,issuer,signingKey}={}){
 need(typeof db?.prepare==='function'&&typeof authority?.readWater==='function'&&
  typeof authority?.publish==='function'&&typeof issuer==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(issuer)&&
  signingKey?.type==='private'&&signingKey.algorithm?.name==='Ed25519'&&!signingKey.extractable&&
  signingKey.usages.includes('sign'),'unconfigured');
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
  const p=typeof db.withSession==='function'?db.withSession('first-primary'):db;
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
 return Object.freeze({birth:x=>command('birth',x),move:x=>command('residence',x),
  leave:x=>command('outside',x),death:x=>command('deceased',x)});
}
