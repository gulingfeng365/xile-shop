// Source-only exact j7 commit capture overlay. No sharing or deployment.
// Host proof stays a literal null; no runtime switch enables it.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
const sha=s=>createHash('sha256').update(s).digest('hex');
const pins=new Set(["96424faf2d4d07d325a649164d72b0e859d72bd628be1326174d32428dde256f","a3d0a51af682972ae39ff17c766b0c6a495185a6c9bba034934970a382044814"]);
export const captureHooks=Object.freeze([
  {
    "before": "async function j7(e,t=null,n=null,r,o=!1){",
    "after": "// Source-only issue #29 seam. A trusted persistent world-lifetime and\n// request-role adapter must be wired by the host before this may emit proof.\n// No environment flag, client header or query parameter can activate it.\nconst _xlWorld63CommitProofHost=null;\nasync function _xlOpenCommitProof({db,actor,command,version,snapshot}){\n const host=_xlWorld63CommitProofHost,role=snapshot?.people?.[actor];\n if(!host||!command||!actor||typeof role?.cid!=='string'||!role.cid||!Number.isSafeInteger(role.generation)||role.generation<1||\n  !Number.isSafeInteger(version)||version<1)return null;\n try{\n  const proof=await host.open({db,actor,command,version,processedMs:snapshot.now,cid:role.cid,generation:role.generation});\n  return proof?.actor===actor&&proof.cid===role.cid&&proof.generation===role.generation&&proof.version===version&&\n   proof.processedMs===snapshot.now&&typeof proof.epoch==='string'&&!!proof.epoch?proof:null;\n }catch{return null;}\n}\nasync function _xlFinishCommitProof({db,actor,command,base,snapshot,receiptVersion,snapshotVersion,replay,committed}){\n const host=_xlWorld63CommitProofHost,role=snapshot?.people?.[actor];\n if(!host||!base||!command||typeof role?.cid!=='string'||!role.cid||!Number.isSafeInteger(role.generation)||role.generation<1||\n  !Number.isSafeInteger(receiptVersion)||receiptVersion<1||!Number.isSafeInteger(snapshotVersion)||snapshotVersion<receiptVersion)return null;\n try{\n  const proof=await host.finish({db,actor,command,base,cid:role.cid,generation:role.generation,processedMs:snapshot.now,\n   receiptVersion,snapshotVersion,replay,committed});\n  if(proof?.schema!=='world63-action-fence-v1'||typeof proof.visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(proof.visualReturnScope)||\n   proof.generation!==role.generation||proof.receiptVersion!==receiptVersion||proof.snapshotVersion!==snapshotVersion||proof.replay!==replay)return null;\n  return Object.freeze({schema:proof.schema,visualReturnScope:proof.visualReturnScope,generation:role.generation,\n   receiptVersion,snapshotVersion,replay});\n }catch{return null;}\n}\nasync function j7(e,t=null,n=null,r,o=!1){"
  },
  {
    "before": "let {worldMs:u,paused:m,calendar:p}=d;",
    "after": "let _xlFenceReceiptVersion=null,_xlFenceSnapshotVersion=f.version,_xlFenceCommitted=false;\n const _xlFenceBase=e[u2]===!0&&n&&_xlWorld63CommitProofHost?await _xlOpenCommitProof({db:A,actor:t,command:n,version:f.version,snapshot:f.state}):null;\n let {worldMs:u,paused:m,calendar:p}=d;"
  },
  {
    "before": "if(R){if(f.version<R.version)continue;H=!0}",
    "after": "if(R){if(f.version<R.version)continue;H=!0;_xlFenceReceiptVersion=R.version}"
  },
  {
    "before": "...F8(A,h,R,f.previous)])}catch(j){",
    "after": "...F8(A,h,R,f.previous)]);_xlFenceSnapshotVersion=R;_xlFenceCommitted=true;if(S)_xlFenceReceiptVersion=R}catch(j){"
  },
  {
    "before": "return{...T,account:I,ledger:E,paused:m,",
    "after": "const _xlCommittedActionFence=_xlFenceBase?await _xlFinishCommitProof({db:A,actor:t,command:n,base:_xlFenceBase,snapshot:h,\n receiptVersion:_xlFenceReceiptVersion,snapshotVersion:_xlFenceSnapshotVersion,replay:H,committed:_xlFenceCommitted}):null;\n return{...T,..._xlCommittedActionFence?{actionFence:_xlCommittedActionFence}:{},account:I,ledger:E,paused:m,"
  }
].map(Object.freeze));
const once=(src,a,b)=>{assert.equal(src.split(a).length,2,'unstable exact source anchor');return src.replace(a,()=>b)};
const assetMap=s=>new Map([...s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
export function composeClosedActionProofCandidate(worker){
 const before=sha(worker);assert(pins.has(before),'not an independently verified R643 main');
 let candidate=worker;
 for(const hook of captureHooks)candidate=once(candidate,hook.before,hook.after);
 let inverse=candidate;
 for(const hook of captureHooks.slice().reverse())inverse=once(inverse,hook.after,hook.before);
 assert.equal(inverse,worker);
 assert.equal(candidate.split('const _xlWorld63CommitProofHost=null;').length,2,'gate must remain closed');
 assert.deepEqual(assetMap(worker),assetMap(candidate),'static assets untouched');
 new SourceTextModule(candidate);
 return {worker:candidate,report:{before,candidate:sha(candidate),inverse:sha(inverse),anchors:captureHooks.length,
  unchangedStaticAssets:assetMap(worker).size,proofHostEnabled:false,concurrentSchedulerEnabled:false}};
}
if(process.argv[1]?.endsWith('r643-action-commit-capture-overlay.mjs')){
 assert(process.argv[2],'Specify verified exact Worker file');
 console.log(JSON.stringify(composeClosedActionProofCandidate(readFileSync(process.argv[2],'utf8')).report,null,2));
}
