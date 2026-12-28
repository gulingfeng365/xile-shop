// Test-only independent process recovery: exact modules and external handoff
// pin, no formal writes. No secrets or account data in returned packet.
import {readFileSync} from 'node:fs';
import {createFVisualDraftManager} from './xl-map-02-f-draft-manager.mjs';
const names=['XL_MAP_A_MODULE','XL_MAP_A_BOUNDARY_MODULE','XL_MAP_A_OBJECTS_MODULE','XL_MAP_A_DELTA_MODULE','XL_MAP_A_EDITOR_MODULE','XL_MAP_A_JOURNAL_MODULE','XL_MAP_B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,aJournal,b]=await Promise.all(names.map(n=>import(process.env[n])));
let permit=true;const authority={fixture:'child-local-candidate'};
const manager=createFVisualDraftManager({a,b,aBoundary,aObjects,delta,aEditor,aJournal,authorize:x=>permit&&x.fixture===authority.fixture});
const [path,externalPin,action]=process.argv.slice(2),packet=JSON.parse(readFileSync(path,'utf8'));
try{
 const result=await manager.restore(authority,packet,externalPin,{recoverPending:action==='recover-then-close'});
 const recoveredState=await manager.read(authority);
 // Simulate a new page's read and then revocation; neither stages operations.
 if(JSON.stringify(await manager.read(authority))!==JSON.stringify(recoveredState))throw Error('repeated read changed state');
 permit=false;let revoked=false;try{await manager.read(authority);}catch(e){revoked=e.status===403;}permit=true;
 const recoveredHandoff=await manager.handoff(authority);
 const pin=s=>({expectedReference:s.reference,expectedPackageDigest:s.packageDigest,expectedSnapshotDigest:s.snapshotDigest});
 if(action==='recover-then-close'){
  const d=recoveredState.districts[0];
  const prepared=await manager.apply(authority,{kind:'visibility',requestId:'child-close-prepare',...pin(recoveredState),districtId:d.districtId,expectedLayerDigest:d.layerDigest,visible:false});
  const q=prepared.proposal;
  const state=await manager.apply(authority,{kind:'confirm',requestId:'child-close-confirm',...pin(recoveredState),proposalId:q.proposalId,expectedPlanId:q.planId,expectedValidationDigest:q.validationDigest});
  const closedHandoff=await manager.handoff(authority);
  console.log(JSON.stringify({result,recoveredState,recoveredHandoff,state,closedHandoff,revoked}));
 }else if(action==='rollback-two'){
  const first=await manager.apply(authority,{kind:'rollback',requestId:'child-rollback-1',...pin(recoveredState),rollbackReference:recoveredState.parentReference});
  const second=await manager.apply(authority,{kind:'rollback',requestId:'child-rollback-2',...pin(first),rollbackReference:first.parentReference});
  console.log(JSON.stringify({result,recoveredState,first,second,revoked}));
 }else throw Error('unknown fixture action');
}finally{manager.close();}
