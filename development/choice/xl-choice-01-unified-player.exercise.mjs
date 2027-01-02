import assert from 'node:assert/strict';
import {readState} from '../society/storage.mjs';
import {A,B,cityId,districtId} from './xl-choice-01-unified-player-fixture.mjs';
function sameRole(a,b){return a.actorScope===b.actorScope&&a.epochId===b.epochId&&a.worldVersion===b.worldVersion&&a.worldMs===b.worldMs}
export async function exerciseUnifiedPlayer(f){
 const beforeCounts=f.counts(),s=await f.router.readScope('shopping'),j=await f.router.readScope('jobs'),h=await f.router.readScope('housing');
 assert(sameRole(s,j)&&sameRole(j,h));assert.equal(s.regionId,districtId);assert.equal(j.regionId,cityId);assert.equal(h.regionId,districtId);
 const search=(domain,scope,query)=>f.router.searchOptions({domain,scope,query,limit:100});
 const a=await search('shopping',s,f.initial.queryKey),b=await search('jobs',j,'全部'),c=await search('housing',h,'租房');
 assert(a.ok&&b.ok&&c.ok);assert.equal(a.matched,2);assert.equal(a.lowestTotalCost,18);assert.equal(a.options.find(o=>o.id===B).metrics.totalCost,40);assert.equal(a.options.find(o=>o.id===B).availability,'available');
 assert.equal(b.matched,60);assert.equal(b.highestWage,12);const job=b.options.find(o=>o.availability==='available');assert(job);assert.equal(job.metrics.commuteMetres,null);
 assert.equal(c.matched,30);assert.equal(c.lowestTotalCost,54);assert(c.options.every(o=>o.metrics.areaM2===null&&o.metrics.bedCapacity===null));
 assert.equal((await f.router.readScope('transport')).code,'original-formal-transport-role-required');assert.equal(f.counts().transportBinding,beforeCounts.transportBinding);
 assert.equal((await f.router.readScope('jobs',{regionId:districtId})).code,'original-domain-scope-unverified');
 assert.equal((await f.router.getOptionDetails({domain:'jobs',scope:j,query:'全部',id:B})).code,'original-domain-option-mismatch');
 const wrongVersion=await f.router.validateSelection({domain:'jobs',scope:j,query:'全部',id:job.id,version:a.options[0].version});assert(!wrongVersion.ok);
 const wrongRole=await search('shopping',{...s,actorScope:'isolated-another-role'},f.initial.queryKey);assert.equal(wrongRole.code,'original-player-scope-changed');
 assert.equal((await f.router.confirmNativeHousingSelection({domain:'shopping',scope:s,query:f.initial.queryKey,id:B,version:a.options[0].version})).status,'owner-declined');
 assert.equal(typeof f.router.confirmSelection,'undefined');assert.equal(typeof f.router.confirmExactBasketSelection,'undefined');assert.equal(f.debits().length,0);
 const ui=f.interaction();await ui.search();ui.select(B);await ui.validate();assert(!ui.getState().canConfirm);await ui.confirm();
 ui.setDomain('jobs');await ui.search();ui.select(job.id);await ui.validate();assert(!ui.getState().canConfirm);await ui.confirm();
 ui.setDomain('transport');await ui.search();assert.match(ui.getState().error,/原正式票务角色/);assert.equal(f.counts().transportBinding,0);assert(!ui.getState().canConfirm);
 ui.setDomain('housing');await ui.search();const rent=ui.getState().result.options.find(o=>o.id==='native-home:14:rent');assert.equal(rent.metrics.totalCost,66);ui.select(rent.id);await ui.validate();assert(ui.getState().canConfirm);
 const checked=ui.getState().checked,review=checked.review;assert(!Object.hasOwn(review,'originalCommand'));
 const q={domain:'housing',scope:checked.scope,query:'租房',id:checked.id,version:checked.version,review};
 assert.equal(f.debits().length,0);await ui.confirm();assert(ui.getState().confirmed,JSON.stringify(ui.getState()));assert.equal(f.nativeCommits.length,1);assert.equal(f.debits().length,1);assert.equal(f.debits()[0].delta,-66);assert.equal(f.balance(f.buyer),34);
 const prior=await f.router.confirmNativeHousingSelection(q);assert.equal(prior.status,'owner-confirmed');assert.equal(f.nativeCommits.length,1);assert.equal(f.debits().length,1);
 const state=await readState(f.env.XILE_DB);assert.equal(state.state.people[f.buyer.id].lease.unit,14);assert.equal(state.state.people[f.buyer.id].firm,null);assert.equal(f.originId(),A);
 const ss=await f.router.readScope('shopping');assert.equal(ss.actorScope,s.actorScope);assert(ss.worldVersion>s.worldVersion);
 assert.equal((await search('shopping',s,f.initial.queryKey)).code,'original-player-scope-changed');
 const after=await search('shopping',ss,f.initial.queryKey);assert.equal(after.lowestTotalCost,18);assert.equal(after.options.find(o=>o.id===B).availability,'unavailable');assert.equal(after.options.find(o=>o.id===A).availability,'available');
 const stale=await f.router.validateSelection({domain:'shopping',scope:ss,query:f.initial.queryKey,id:B,version:a.options.find(o=>o.id===B).version});assert(!stale.ok);
 const jj=await f.router.readScope('jobs');assert(sameRole(ss,jj));assert.equal((await f.router.validateSelection({domain:'jobs',scope:jj,query:'全部',id:job.id,version:job.version})).ok,false);assert.equal((await search('jobs',jj,'全部')).highestWage,12);
 const hh=await f.router.readScope('housing'),blocked=await search('housing',hh,'租房');assert(sameRole(ss,hh));assert.equal(blocked.matched,0);assert.equal(blocked.scopeReason,'original-housing-existing-lease');
 assert.equal((await f.router.readScope('transport')).code,'original-formal-transport-role-required');assert.equal(f.counts().transportBinding,0);assert.equal(f.debits().length,1);
 return {sameCurrentOriginalActorThreeDomains:true,originalShoppingPrices:[18,40],originalJobsScopeSlots:60,originalReviewedJobWage:12,originalHousingScopeUnits:30,originalRentDebit:66,sharedNativeBalanceAfter:34,expensiveShoppingUnavailableAfterRent:true,legacyTransportOwnerCalls:0,originalNativeDebits:1,originalNativeCommits:f.counts().housingCommits,counts:f.counts(),originalWorldVersionBefore:s.worldVersion,originalWorldVersionAfter:ss.worldVersion,formalProductionWrites:0};
}
