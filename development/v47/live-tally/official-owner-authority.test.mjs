import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOfficialAuthority} from './official-launch-manifest-authority.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'), h=x=>x.repeat(64),uid='owner-fixture',id='c38-ref-owner';
const origin='https://xn--fjqs1p.shop',endpoint=origin+'/api/admin/governance/referendums/'+id;
const request=(path,tag)=>new Request(endpoint+'/'+path,{method:'POST',headers:{origin,'X-Xile-Civic-Session':tag}});
function fixture(){
 let signedIn=uid;
 const db={prepare(){}};
 const env={XILE_OWNER_UID:uid,XILE_DB:db,XILE_WORLD_DB:db,XILE_ELECTION_DB:db};
 const config={currentUser:async()=>({user:{id:signedIn},tokenHash:h('f')}),sha256:sha,env,ownerApprovalMode:'single-owner-v1',
  readVerifiedRelease:async()=>({id,scope:'official-c38-joint-release',status:'enabled',confirmed:true,environment:'production',preview:false,
   releaseDigest:h('c'),trustRoot:h('1'),npcAuthorityDigest:h('2'),planDigest:h('3'),expiresAtUtcMs:Date.now()+50000}),
  verifySignerCustody:async()=>({verified:true,id,releaseDigest:h('c'),trustRoot:h('1'),approvalMode:'single-owner-v1',
   ownerUid:uid,ownerPublicKeyDigest:h('9'),signerPublicKeyDigests:[h('a'),h('b'),h('c')],revoked:false,expiresAtUtcMs:Date.now()+50000})};
 const tag=sha(JSON.stringify(['civic-session-v1',uid,h('f')]));
 return {config,tag,logout(){signedIn='some-other-user';}};
}
test('real owner-bound session decision survives recheck, but never substitutes another account or action',async()=>{
 const a=fixture(),auth=createOfficialAuthority(a.config);
 assert.equal((await auth.readReleaseState(id)).status,'enabled');
 const cap=await auth.authenticateOwner(request('publish',a.tag));assert(cap);
 assert.equal((await auth.authorizeFor(id)(cap)).officialId,uid);
 assert.equal(await auth.authorizeFor('c38-ref-other')(cap),null);
 const revoke=await auth.authenticateOwner(request('revoke',a.tag),'revoke');assert(revoke);
 assert.equal(await auth.authorizeFor(id)(revoke),null);
 a.logout();assert.equal(await auth.authorizeFor(id)(cap),null);
});
test('owner proof never becomes a voting signing key and old double-human flags cannot activate this runtime',async()=>{
 const a=fixture(),base=a.config.verifySignerCustody;
 for(const patch of [{ownerUid:'other'},{ownerPublicKeyDigest:h('a')},{signerPublicKeyDigests:[h('a'),h('a'),h('b')]},
   {approvalMode:undefined,auditorPublicKeyDigest:h('b'),custodianPublicKeyDigest:h('f')}]){
  const v=createOfficialAuthority({...a.config,verifySignerCustody:async()=>({...await base(),...patch})});
  assert.equal((await v.readReleaseState(id)).status,'disabled');
 }
});
