import assert from 'node:assert/strict';
import test from 'node:test';
import {makeIsolatedOrdinaryContinuationView} from './world63-ordinary-continuation-compat-isolated.mjs';
import {continuationBlocked,world63LifePolicy} from '../../development/society/world63-life-policy.mjs';

test('ordinary owner compatibility is anonymous and a preview replay cannot execute or switch owner',async()=>{
 const who={scope:'isolated-owner-continuation-compat-v1',uid:'private-uid-test',currentCid:'private-current-test',
  worldId:'isolated-world',epochId:'isolated-epoch',generation:3};
 let reads=0,sharedReads=0;
 const source={ownerBinding:who.uid,readOnly:true,worldLifePolicy:world63LifePolicy,
  lineageHistory:[{fromGeneration:1,generation:2,method:'new',worldMs:1,receipt:'private-history-receipt'}]};
 const shared={actorKind:'human',status:'preview-only',ownerId:who.uid,currentCid:who.currentCid,nextCid:'private-next',
  basis:{fromGeneration:3,worldId:who.worldId,epochId:who.epochId,terminalReceipt:'private-terminal',reservationReceipt:'private-reserve'}};
 const handle=makeIsolatedOrdinaryContinuationView({mode:who.scope,authenticatedSession:()=>who,
  readOriginalOwnerView:p=>{assert.equal(p,who);reads++;return source},
  readSharedOwnerPreview:p=>{assert.equal(p,who);sharedReads++;return shared}});
 const url='http://127.0.0.1/__lineage_qa/ordinary-continuation-view';
 const r=await handle(new Request(url));
 assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 const redacted=await r.json();
 assert.deepEqual(redacted,{readOnly:true,lineageHistory:[{fromGeneration:1,generation:2,method:'new',worldMs:1}],
  continuationPreview:{readOnly:true,canExecute:false,status:'development-paused'}});
 assert.equal(continuationBlocked(world63LifePolicy),true);
 const denied=await handle(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({type:'continueLife',...redacted,uid:'other-account'})}));
 assert.equal(denied.status,405);assert.deepEqual(await denied.json(),{code:'read-only-preview'});
 assert.equal((await handle(new Request(url+'?uid=other-account'))).status,400);
 assert.equal(reads,1);assert.equal(sharedReads,1);
 assert.doesNotMatch(JSON.stringify(redacted),/private|terminal|reserve|uid|CID/i);
});
