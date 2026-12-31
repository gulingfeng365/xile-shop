// Isolated native transaction integration; no public endpoint or production configuration.
// Actual business owner must provide fresh verified rights/consent/income evidence, not client data.
import {formalNpcEconomyPrincipalAuthority as A,readFormalNpcPrincipal,commitFormalNpcEconomicReceipt} from './world63-formal-npc-economy-principal.mjs';
import {typedNpcTenancyAuthority as T,revalidateTypedNpcTenancy,verifyTypedNpcTenancyReceipt} from './world63-typed-npc-tenancy-proof.mjs';
import {readState} from './storage.mjs';
export const formalNpcTenancyAtomicOwnerAuthority=Symbol('isolated owner-only atomic tenancy contract');
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const F=(db,s,...a)=>db.prepare(s).bind(...a).first(),N=n=>Number.isSafeInteger(n)&&n>=0,fail=code=>({ok:false,code});
export async function readFormalNpcTenancyPrincipalContext(db,q,authority){
 if(authority!==formalNpcTenancyAtomicOwnerAuthority)return fail('authority');
 const v=await readFormalNpcPrincipal(db,q,A);if(!v.ok||!v.nativeMarketAccount)return fail('principal-unverified');
 const {state,version}=await readState(db);if(version!==v.worldVersion||state.now!==v.worldMs||!N(state.tick))return fail('snapshot-changed');
 const rows=(await db.prepare("SELECT principal_key,cid,generation,actor_revision,actor_json,epoch_id,epoch_at FROM society_npc_economic_principals WHERE json_type(actor_json,'$.lease')='object' AND json_extract(actor_json,'$.lease.until')>?").bind(state.tick).all()).results;
 const observed=await F(db,'SELECT version FROM society_world WHERE singleton=1');if(observed?.version!==version||rows.length>1890||rows.some(x=>x.epoch_id!==q.epochId||x.epoch_at!==q.epochAt))return fail('occupancy-scope-unverified');
 const scope={epochId:q.epochId,epochAt:q.epochAt,worldVersion:version,tick:state.tick};
 const activeTypedLeases=rows.map(x=>{const r=JSON.parse(x.actor_json);return {cid:x.cid,generation:x.generation,principalKey:x.principal_key,actorRevision:x.actor_revision,homeRevision:r.homeRevision,marketUnit:r.lease.unit,untilTick:r.lease.until}}).sort((a,b)=>a.marketUnit-b.marketUnit);
 if(new Set(activeTypedLeases.map(x=>x.marketUnit)).size!==activeTypedLeases.length)return fail('typed-market-conflict');
 const principal={...scope,authorityVerified:true,kind:'generated-npc',cid:v.cid,generation:v.generation,principalKey:v.principalKey,actorRevision:v.actorRevision,homeRevision:v.actor.homeRevision,currentDeposit:v.deposit,memberRevision:v.memberRevision,currency:'联邦币',lifecycleVerified:true,sourceDigest:await H([scope,v.principalKey,v.memberHash,v.memberRevision,v.actorRevision,v.actor,v.deposit])};
 const marketOccupancy={...scope,authorityVerified:true,completeCurrentMarketRights:true,revision:version,activeTypedLeases,sourceDigest:await H([scope,activeTypedLeases])};
 // Autonomous authorization is deliberately NOT set here: actual owner must grant
 // the bounded isolated actor action, separate from mere account eligibility.
 return {ok:true,scope,state,principal,marketOccupancy};
}
export async function commitIsolatedCertifiedTypedNpcTenancy(db,q,previous,{readVerifiedBusinessInputs}={},authority){
 if(authority!==formalNpcTenancyAtomicOwnerAuthority||typeof readVerifiedBusinessInputs!=='function'||typeof q?.requestId!=='string')return fail('authority-or-request');
 const identity=await readFormalNpcPrincipal(db,q,A);if(!identity.ok||!identity.nativeMarketAccount)return fail('principal-unverified');
 const saved=await F(db,"SELECT r.version,r.delta,a.proof_id,a.kind FROM society_receipts r JOIN society_npc_economic_authorizations a ON a.principal_key=r.actor AND a.request_id=r.request_id WHERE r.actor=? AND r.request_id=?",identity.principalKey,q.requestId);
 if(saved){const p=previous?.payload;if(previous?.status!=='ready-for-isolated-atomic-writer-review'||!p||await H(p)!==previous.proofDigest||saved.proof_id!==previous.proofDigest||p.actorKey!==identity.principalKey||p.requestId!==q.requestId||saved.kind!=='npc-rent'||saved.version!==p.worldVersion+1||saved.delta!==p.originalBankDelta)return fail('request-conflict');return {ok:true,replayed:true,receiptId:q.requestId,proofDigest:saved.proof_id,worldVersion:saved.version,delta:saved.delta}}
 const c=await readFormalNpcTenancyPrincipalContext(db,q,authority);if(!c.ok)return c;
 const input=await readVerifiedBusinessInputs(c,q);
 if(!input||input.authorizedIsolatedSynthetic!==true)return fail('business-owner-unverified');
 const fresh={...input,scope:c.scope,requestId:q.requestId,state:c.state,principal:{...c.principal,autonomousSyntheticAuthorized:true},marketOccupancy:c.marketOccupancy};
 const checked=await revalidateTypedNpcTenancy(previous,fresh,T);
 if(checked?.status!=='ready-for-isolated-atomic-writer-review')return fail(checked?.reason??'tenancy-proof-unverified');
 const p=checked.payload;
 if(p.actorKey!==c.principal.principalKey||p.accountRevision!==c.principal.actorRevision||p.homeRevision!==c.principal.homeRevision||p.memberRevision!==c.principal.memberRevision||p.worldVersion!==c.scope.worldVersion||p.availableBalance!==c.principal.currentDeposit)return fail('tenancy-subject-changed');
 const done=await commitFormalNpcEconomicReceipt(db,{...q,kind:'npc-rent'},{verifyOwner:async(v)=>v.worldVersion===p.worldVersion&&v.principalKey===p.actorKey&&v.memberRevision===p.memberRevision&&v.actorRevision===p.accountRevision&&v.actor.homeRevision===p.homeRevision&&v.deposit===p.availableBalance?{verified:true,principalKey:p.actorKey,memberRevision:p.memberRevision,proofId:checked.proofDigest,firmKey:String(p.providerId),firmRevision:p.providerRevision,amount:p.quotedRent,consent:true,actorRevision:p.accountRevision,unit:p.marketUnit,worldState:c.state}:null},A);
 if(!done.ok)return done;
 // Only actual journal+immutable authority rows qualify as receipt. Never infer
 // committed success from the proposed proof or a successful callback alone.
 const r=await F(db,`SELECT r.version,r.delta,a.*,p.actor_revision current_actor_revision,p.actor_json current_actor_json,b.deposit current_deposit,f.revision current_firm_revision,f.body current_firm_body,
 (SELECT count(*) FROM society_receipts WHERE actor=a.principal_key AND request_id=a.request_id) receipt_count,
 (SELECT count(*) FROM society_npc_economic_principals z WHERE json_extract(z.actor_json,'$.lease.unit')=? AND json_extract(z.actor_json,'$.lease.until')>?) unit_count,
 (SELECT sum(delta) FROM society_receipts WHERE actor=a.principal_key AND version<=r.version) paid_balance
 FROM society_receipts r JOIN society_npc_economic_authorizations a ON a.principal_key=r.actor AND a.request_id=r.request_id JOIN society_npc_economic_principals p ON p.principal_key=a.principal_key JOIN bank_accounts b ON b.npc_principal_key=p.principal_key JOIN society_entities f ON f.kind='firms' AND f.entity_id=a.firm_key WHERE r.actor=? AND r.request_id=?`,p.marketUnit,p.tick,p.actorKey,p.requestId);
 if(!r||r.proof_id!==checked.proofDigest||r.version!==p.worldVersion+1||r.delta!==-p.quotedRent||r.current_actor_revision!==p.originalActorRevisionAfter||r.current_firm_revision!==r.version||r.current_actor_json!==r.actor_next||r.current_firm_body!==r.firm_next||r.current_deposit!==r.paid_balance)return {...fail('committed-receipt-needs-reconciliation'),commitMayExist:true};
 const before=JSON.parse(r.actor_old),after=JSON.parse(r.actor_next),firmBefore=JSON.parse(r.firm_old),firmAfter=JSON.parse(r.firm_next);
 const postIdentity=await readFormalNpcPrincipal(db,q,A),postState=await readState(db);
 const membershipUnchanged=postIdentity.ok&&postIdentity.cid===p.cid&&postIdentity.generation===p.generation&&postIdentity.memberRevision===p.memberRevision&&postIdentity.memberHash===identity.memberHash;
 const existingPlayerRightsUnchanged=postState.version===r.version&&await H(postState.state.people)===await H(c.state.people);
 const result=await verifyTypedNpcTenancyReceipt(checked,{authorityVerified:true,atomicCommitted:true,receiptId:r.request_id,requestId:r.request_id,proofDigest:r.proof_id,epochId:p.epochId,epochAt:p.epochAt,worldVersion:r.world_version,worldVersionAfter:r.version,tick:p.tick,cid:p.cid,generation:p.generation,actorKey:r.principal_key,householdId:p.householdId,homeId:after.lease.home,floorKey:after.lease.door+':'+after.lease.floor,providerId:Number(r.firm_key),marketUnit:after.lease.unit,currency:'联邦币',untilTick:after.lease.until,actorDebit:-r.delta,providerCredit:firmAfter.cash-firmBefore.cash,actorBalanceBefore:r.paid_balance-r.delta,actorBalanceAfter:r.paid_balance,providerBalanceBefore:firmBefore.cash,providerBalanceAfter:firmAfter.cash,providerRevisionBefore:r.firm_revision,providerRevisionAfter:r.version,memberRevisionBefore:r.member_revision,memberRevisionAfter:r.member_revision,accountRevisionBefore:r.actor_revision,accountRevisionAfter:r.current_actor_revision,homeRevisionBefore:before.homeRevision,homeRevisionAfter:after.homeRevision,principalLeaseCount:after.lease?1:0,unitLeaseCount:r.unit_count,ledgerReceiptCount:r.receipt_count,membershipUnchanged,existingPlayerRightsUnchanged,titleCountChanged:Number(!!after.homeTitle)-Number(!!before.homeTitle),leaseDigest:await H(after.lease)},T);
 return result?.verified?{ok:true,receipt:result}:{...fail('committed-receipt-needs-reconciliation'),commitMayExist:true};
}
