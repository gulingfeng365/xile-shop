// Source-only candidate, not imported by the Worker or client.
// Existing authentication, transaction ordering, CSRF, CAS and nonce stay in force.

export const FENCE_SCHEMA='world63-action-fence-v1';
const int=x=>Number.isSafeInteger(x)&&x>0;
const opaque=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const isScope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const actor=a=>opaque(a?.actor)&&opaque(a.cid)&&int(a.generation);
const same=(a,b)=>actor(a)&&actor(b)&&opaque(a.epoch)&&a.epoch===b.epoch&&a.actor===b.actor&&a.cid===b.cid&&a.generation===b.generation;
const boundary=x=>actor(x)&&opaque(x.epoch)&&int(x.version)&&Number.isSafeInteger(x.processedMs)&&x.processedMs>=0;

/**
 * In the trusted formal POST transaction, record the actual accepted base,
 * receipt version, and version used to construct the exact projection. A
 * postcommit projection query may verify, but not manufacture, those values.
 * Nothing is published for a missing epoch, native CID, or durable receipt.
 */
export async function buildActionFence({
 formal=false,post=false,base,projection,outcome,witness,authorityScope
}={}){
 if(!formal||!post||!boundary(base)||!boundary(projection)||!boundary(witness)||
   !same(base,projection)||!same(projection,witness)||projection.version!==witness.version||
   projection.processedMs!==witness.processedMs||typeof authorityScope!=='function')return null;
 if(!outcome||!['new','replay'].includes(outcome.kind)||typeof outcome.batchCommitted!=='boolean'||
   !opaque(outcome.request)||!int(outcome.receiptVersion)||outcome.snapshotVersion!==projection.version||
   outcome.receiptVersion>projection.version)return null;
 const {version}=projection;
 if(outcome.kind==='new'){
  if(!outcome.batchCommitted||outcome.receiptVersion!==version||version!==base.version+1)return null;
 }else if(outcome.receiptVersion>base.version||version!==base.version+(outcome.batchCommitted?1:0))return null;
 const rec=witness.receipt;
 if(rec?.exactCommandMatch!==true||rec.request!==outcome.request||rec.version!==outcome.receiptVersion||rec.actor!==projection.actor)return null;
 // Legacy receipts lack immutable actor generation/world issuance binding.
 // Never turn a current role into false historical proof about an old replay.
 if(outcome.kind==='replay'&&!same(rec.originalBinding,projection))return null;
 let scope;
 try{scope=await authorityScope(projection,witness)}catch{return null;}
 if(!isScope(scope))return null;
 return Object.freeze({schema:FENCE_SCHEMA,visualReturnScope:scope,generation:projection.generation,
   snapshotVersion:version,receiptVersion:outcome.receiptVersion,replay:outcome.kind==='replay'});
}

/** Local consumer only. Does not authorize or submit anything. */
export function createFenceConsumer(){
 let life=null,head=null;
 function open({visualReturnScope,generation,worldVersion,ready,clockVerified,paused}={}){
  head=int(worldVersion)?worldVersion:null;
  life=ready===true&&clockVerified===true&&paused===false&&isScope(visualReturnScope)&&int(generation)&&head!=null
   ?Object.freeze({visualReturnScope,generation}):null;
  return life!=null;
 }
 const revoke=()=>{life=null;head=null};
 function apply(ticket,{status=200,kind,snapshot,clockVerified=false}={}){
  // Opening or reconnecting creates a distinct identity even for the same scope.
  if(!life||ticket!==life)return false;
  if(status===401||status===403){revoke();return false;}
  if(status!==200||clockVerified!==true||!snapshot||!['read','action'].includes(kind))return false;
  const proof=kind==='action'?snapshot.actionFence:snapshot;
  if(!proof||proof.visualReturnScope!==life.visualReturnScope||proof.generation!==life.generation)return false;
  const version=kind==='read'?proof.worldVersion:proof.snapshotVersion;
  if(!int(version)||version<head)return false;
  if(kind==='action'&&(proof.schema!==FENCE_SCHEMA||!int(proof.receiptVersion)||
    proof.receiptVersion>version||typeof proof.replay!=='boolean'||(!proof.replay&&proof.receiptVersion!==version)))return false;
  head=version;return true;
 }
 return Object.freeze({open,revoke,context:()=>life,apply,observedVersion:()=>head});
}

export async function selfTest(){
 const {default:assert}=await import("node:assert/strict");
 const scopeA='a'.repeat(64),scopeB='b'.repeat(64);
 const before={actor:'fiction-A',cid:'fixture-X',generation:1,epoch:'fixture-world-lifetime',version:17,processedMs:200};
 const after={...before,version:18,processedMs:250};
 const record={actor:after.actor,request:'fixture-opaque-receipt',version:18,exactCommandMatch:true};
 const args={formal:true,post:true,base:before,projection:after,
  outcome:{kind:'new',batchCommitted:true,request:record.request,receiptVersion:18,snapshotVersion:18},
  witness:{...after,receipt:record},authorityScope:async()=>scopeA};
 const safe=async p=>buildActionFence({...args,...p});
 const bridge=await safe({});
 assert.deepEqual(bridge,{schema:FENCE_SCHEMA,visualReturnScope:scopeA,generation:1,snapshotVersion:18,receiptVersion:18,replay:false});
 assert(!JSON.stringify(bridge).includes('fiction-A'));assert(!JSON.stringify(bridge).includes(record.request));
 for(const p of [
  {post:false},{formal:false},{outcome:{...args.outcome,batchCommitted:false}},
  {witness:{...args.witness,version:19}},{witness:{...args.witness,generation:2}},
  {witness:{...args.witness,epoch:'reset-world'}},{witness:{...args.witness,cid:'different-role'}},
  {witness:{...args.witness,receipt:{...record,exactCommandMatch:false}}},
  {witness:{...args.witness,receipt:{...record,version:17}}},
  {witness:{...args.witness,receipt:{...record,actor:'other'}}},
  {projection:{...after,processedMs:251}},
  {authorityScope:async()=>null},{authorityScope:async()=>{throw Error('not available')}}
 ])assert.equal(await safe(p),null);

 const oldRecord={...record,version:12,originalBinding:before};
 const reread={...args.outcome,kind:'replay',batchCommitted:false,receiptVersion:12,snapshotVersion:18};
 const replayOpts={base:after,outcome:reread,witness:{...after,receipt:oldRecord}};
 const replay=await safe(replayOpts);
 assert.equal(replay.receiptVersion,12);assert.equal(replay.snapshotVersion,18);assert.equal(replay.replay,true);
 assert.deepEqual(await safe({...replayOpts,base:before,outcome:{...reread,batchCommitted:true}}),replay);
 assert.equal(await safe({...replayOpts,witness:{...after,receipt:{...oldRecord,originalBinding:null}}}),null);
 assert.equal(await safe({...replayOpts,witness:{...after,receipt:{...oldRecord,originalBinding:{...before,epoch:'old-world'}}}}),null);

 const client=createFenceConsumer();
 const first={visualReturnScope:scopeA,generation:1,worldVersion:17,ready:true,clockVerified:true,paused:false};
 for(const p of [{paused:true},{clockVerified:false},{ready:false}])assert.equal(client.open({...first,...p}),false);
 client.open(first);const old=client.context();
 const action=actionFence=>({clockVerified:true,kind:'action',snapshot:{actionFence}});
 const read=worldVersion=>({clockVerified:true,kind:'read',snapshot:{...first,worldVersion}});
 assert.equal(client.apply(old,action(null)),false);
 assert.equal(client.apply(old,action(bridge)),true);
 assert.equal(client.apply(old,action({...bridge,receiptVersion:19})),false);
 assert.equal(client.apply(old,action(replay)),true);
 assert.equal(client.apply(old,read(17)),false);
 assert.equal(client.apply(old,{...read(18),clockVerified:false}),false);
 assert.equal(client.observedVersion(),18);
 const second={...first,visualReturnScope:scopeB,generation:2,worldVersion:19};
 client.open(second);
 assert.equal(client.apply(old,{status:401}),false);
 assert.equal(client.apply(old,action(bridge)),false);
 const switched=client.context();
 assert.equal(client.apply(switched,action(bridge)),false);
 client.open(second);const reconnected=client.context();
 assert.equal(client.apply(switched,{status:401}),false);
 assert.equal(client.apply(reconnected,{clockVerified:true,kind:'read',snapshot:second}),true);
 assert.equal(client.apply(reconnected,{status:401}),false);
 assert.equal(client.context(),null);
 assert.equal(client.apply(reconnected,{clockVerified:true,kind:'read',snapshot:second}),false);
 return {native:'pass',newCAS:bridge.snapshotVersion,replayReceipt:replay.receiptVersion,replaySnapshot:replay.snapshotVersion,
  laterHeadWasRejected:true,forgedOrLegacyReceiptWasRejected:true,roleSwitchAndReconnectWasRejected:true,clockAndAdmissionWerePreservedInFixture:true,schedulerEnabled:false};
}
if(typeof process==="object"&&process.argv[1]?.endsWith('world63-action-fence-contract.mjs'))console.log(JSON.stringify(await selfTest()));
