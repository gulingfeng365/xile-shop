import test from 'node:test';import assert from 'node:assert/strict';
import {unifiedPlayerFixture} from './xl-choice-01-unified-player-fixture.mjs';
import {syntheticDirectory} from './xl-choice-01-player-counter-basket-fixture.mjs';
import {syntheticHousingMap} from './xl-choice-01-player-housing-fixture.mjs';
import {exerciseUnifiedPlayer} from './xl-choice-01-unified-player.exercise.mjs';
import {createChoiceReader,choiceReadAuthority as C} from './xl-choice-01-core.mjs';
import {createUnifiedPlayerChoiceRouter,unifiedPlayerChoiceAuthority as U} from './xl-choice-01-unified-player-router.mjs';
test('actual same isolated original native Worker one actor/bank across shopping jobs housing; no formal transit borrow or generic writer',async t=>{
 const f=await unifiedPlayerFixture(t,{directory:syntheticDirectory().dir,mapReader:syntheticHousingMap().reader});console.log(JSON.stringify(await exerciseUnifiedPlayer(f)));
});
test('original role changes during router read fail closed; malformed formal-principal evidence cannot unlock transit',async t=>{
 const f=await unifiedPlayerFixture(t,{directory:syntheticDirectory().dir,mapReader:syntheticHousingMap().reader});const scope=await f.router.readScope('shopping'),old=f.counts().principal;
 f.afterPrincipal(n=>{if(n===old+2)f.overridePrincipal({authorized:false})});
 const denied=await f.router.searchOptions({domain:'shopping',scope,query:f.initial.queryKey});assert(!denied.ok);assert.equal(denied.code,'original-player-scope-changed');
 f.afterPrincipal(null);f.overridePrincipal(null);
 const p=await f.originalContext();f.overridePrincipal({...p,kind:'formal-original-role'});assert.equal((await f.router.readScope('transport')).code,'original-player-session-unverified');assert.equal(f.counts().transportBinding,0);assert.equal(f.debits().length,0);
});
test('wrong-domain candidate from an injected reader and wrong source/role proof cannot be routed or submitted',async()=>{
 const principal={source:'authenticated-original-player-context-v1',authorized:true,kind:'isolated-native-preview',receipt:'fixture-session',sessionVerified:true,previewVerified:true,registeredRoleVerified:false,roleEvidence:'original-sandbox-preview-session',roleBindingDigest:'a'.repeat(64),scope:{epochId:'fixture',actorScope:'unified-role:'+'a'.repeat(64),worldVersion:1,worldMs:100}};
 const scope={...principal.scope,regionId:'fixture'},owner={principalKinds:['isolated-native-preview'],readBinding:async()=>({authorized:true,scope,ownerReceipt:'fixture-owner',principalKind:principal.kind,principalReceipt:principal.receipt}),readerFor:async()=>({
  search:async q=>({ok:true,scope,query:q.query,options:[{id:'native-home:1:rent',version:'fixture',source:'original-native-player-housing-v1',availability:'available',metrics:{totalCost:1}}],authorizesWrite:false}),getOptionDetails:async()=>null,validateSelection:async()=>null})};
 const r=createUnifiedPlayerChoiceRouter({readPrincipal:async()=>principal,owners:{shopping:owner}},U);
 assert.equal((await r.searchOptions({domain:'shopping',scope,query:'fixture'})).code,'original-domain-option-mismatch');
 assert.equal((await r.readScope('transport')).code,'original-formal-transport-role-required');assert.equal((await r.confirmNativeHousingSelection({domain:'shopping'})).status,'owner-declined');
 const c=new AbortController();c.abort();assert.equal((await r.searchOptions({domain:'shopping',scope,query:'fixture'},{signal:c.signal})).ok,false);
});

test('unified router reuses existing core projection and strips accidental private host fields; malformed physical untagged quote fails closed',async()=>{
 const principal={source:'authenticated-original-player-context-v1',authorized:true,kind:'isolated-native-preview',receipt:'fixture-session',sessionVerified:true,previewVerified:true,registeredRoleVerified:false,roleEvidence:'original-sandbox-preview-session',roleBindingDigest:'a'.repeat(64),scope:{epochId:'fixture',actorScope:'unified-role:'+'a'.repeat(64),worldVersion:1,worldMs:100}};
 const scope={...principal.scope,regionId:'fixture'},option={id:'road-1',version:'native-actual-quote',source:'original-physical-fulfillment-quote',label:'原候选',scope,updatedAt:90,expiresAt:120,availability:'available',fulfillment:'pickup',orderLines:[{sku:'sku',specificationId:'spec',specificationLabel:null,name:'原单份',quantity:1,unitPrice:10,availableStock:1}],metrics:{totalCost:10,goodsSubtotal:10,deliveryFee:0,taxCost:0,mandatoryFees:0}};
 const core=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,version:'scope-v1',complete:true,options:[option]}),readCurrentOption:async()=>({authorized:true,option})},C);
 let malformed=false,badPrice=false;
 const inject=r=>({...r,privateLedger:'private-host-secrets',scope:{...r.scope,secret:'private-host-scope'},...(r.options?{options:r.options.map(o=>({...o,privateWallet:1000,metrics:{...o.metrics,privateIncome:42,...(badPrice?{totalCost:1}:{})},...(malformed?{orderLines:undefined,fulfillment:undefined}:{})}))}:{}),...(r.option?{option:{...r.option,privateWallet:1000}}:{})});
 const owner={principalKinds:['isolated-native-preview'],readBinding:async()=>({authorized:true,scope,ownerReceipt:'fixture-owner',principalKind:principal.kind,principalReceipt:principal.receipt}),readerFor:async()=>({search:async(q,a)=>inject(await core.search(q,a)),getOptionDetails:async(q,a)=>inject(await core.getOptionDetails(q,a)),validateSelection:async(q,a)=>inject(await core.validateSelection(q,a))})};
 const r=createUnifiedPlayerChoiceRouter({readPrincipal:async()=>principal,owners:{shopping:owner}},U),q={domain:'shopping',scope,query:'fixture'};
 const a=await r.searchOptions(q);assert(a.ok);assert.equal(a.lowestTotalCost,10);assert(!JSON.stringify(a).includes('private'));const d=await r.getOptionDetails({...q,id:option.id});assert(d.ok);assert(!JSON.stringify(d).includes('private'));badPrice=true;assert.equal((await r.searchOptions(q)).code,'original-domain-source-unverified');badPrice=false;malformed=true;assert.equal((await r.searchOptions(q)).code,'original-domain-option-mismatch');
});
