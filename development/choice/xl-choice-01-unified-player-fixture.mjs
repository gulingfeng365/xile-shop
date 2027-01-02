// One actual original legacy native Worker/SQLite actor for shopping, jobs
// and housing. Same clock/session, bank, position, native rights; no identity
// or account migration to the separate original formal transit fixture.
import assert from 'node:assert/strict';
import {fixture as counterFixture,A,B} from './xl-choice-01-original-counter-fixture.mjs';
import {playerCounterFixture} from './xl-choice-01-player-counter-basket-fixture.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';
import {readState} from '../society/storage.mjs';
import {homeMarketView} from '../society/home-market.mjs';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {createOriginalPlayerJobsReader,playerJobsAuthority as J} from './xl-choice-01-player-jobs.mjs';
import {createOriginalPlayerHousingReader,playerHousingAuthority as H} from './xl-choice-01-player-housing.mjs';
import {createUnifiedPlayerChoiceRouter,unifiedPlayerChoiceAuthority as U} from './xl-choice-01-unified-player-router.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
export {A,B};
export const cityId='YD-XL-XLC',districtId='YD-XL-XLC-YX';
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
export async function unifiedPlayerFixture(t,{directory,mapReader}={}){
 const f=await counterFixture(t);f.env.SOCIETY_HOME_MARKET='isolated';await f.changePrice(B,40);
 // Same original buyer becomes current native role without a debit.
 await f.read(f.buyer,{type:'stride',run:false,request:'unified-current-original-native-role'});
 const epochId='isolated-unified-original-world',actorScope='unified-role:'+await hash([f.buyer.id,epochId]),receipt='isolated-original-current-session';
 const counts={principal:0,shoppingBinding:0,jobsBinding:0,housingBinding:0,transportBinding:0,jobOwner:0,housingOwner:0,housingCommits:0};
 const scopeFor=domain=>({epochId,actorScope,worldVersion:f.scope().worldVersion,worldMs:f.scope().worldMs,regionId:domain==='jobs'?cityId:districtId});
 let principalOverride=null,afterPrincipal=null;
 const readPrincipal=async()=>{counts.principal++;const packet=await f.read(f.buyer),scope=scopeFor('shopping');assert(packet.preview===true&&packet.now===scope.worldMs);
  const p={source:'authenticated-original-player-context-v1',authorized:true,kind:'isolated-native-preview',receipt,sessionVerified:true,previewVerified:true,registeredRoleVerified:false,roleEvidence:'original-sandbox-preview-session',roleBindingDigest:actorScope.split(':')[1],scope:{epochId,actorScope,worldVersion:scope.worldVersion,worldMs:scope.worldMs}};
  if(afterPrincipal)await afterPrincipal(counts.principal);return principalOverride??p};
 const same=(a,b)=>['epochId','actorScope','worldVersion','worldMs'].every(k=>a?.[k]===b?.[k]);
 const readBinding=domain=>async({principal,regionId})=>{counts[domain+'Binding']++;const scope=scopeFor(domain);
  if(principal.kind!=='isolated-native-preview'||principal.receipt!==receipt||!same(principal.scope,scope)||regionId!==null&&regionId!==scope.regionId)return {authorized:false};
  return {authorized:true,scope,ownerReceipt:'isolated-native-'+domain+'-owner',principalKind:principal.kind,principalReceipt:principal.receipt}};
 const baskets=new Map();
 const build=async({quantity=1,fulfillment='pickup'}={})=>{
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>20||!['pickup','delivery'].includes(fulfillment))return null;
  const x=playerCounterFixture(f,directory,{quantity,fulfillment,scopeFor:()=>scopeFor('shopping')}),q=await basketQuery(x.basket);
  baskets.set(q.queryKey,x);return {queryKey:q.queryKey,quantity,fulfillment};
 };
 const initial=await build();
 const jobs=createOriginalPlayerJobsReader({readOwnerSnapshot:async()=>{
  counts.jobOwner++;const packet=await f.read(f.buyer),scope=scopeFor('jobs'),firmIndices=packet.firms.flatMap((x,i)=>x.city===0?[i]:[]);
  return {source:'original-player-recruitment-packet-v1',authorized:true,scope,ownerReceipt:'isolated-native-jobs-owner',originId:f.originId(),version:'unified-jobs-'+scope.worldVersion,expiresAt:scope.worldMs+10000,city:0,totalFirmCount:packet.firms.length,complete:true,firmIndices,packet,
   role:{kind:'isolated-native-preview',authorityVerified:true,sessionVerified:true,actorScope,originalActorId:f.buyer.id}};
 },readCommuteProof:async()=>null},J);
 const housing=createOriginalPlayerHousingReader({mapReader,readOwnerSnapshot:async({city,mapPin})=>{
  counts.housingOwner++;const packet=await f.read(f.buyer),state=await readState(f.env.XILE_DB),scope=scopeFor('housing'),view=homeMarketView(state.state,f.buyer.id);assert.deepEqual(packet.homeMarket,view);assert.equal(state.version,scope.worldVersion);
  const units=new Set(catalogue.cities[city].listings.map(x=>x[0])),quoted=view.quotes.filter(x=>units.has(x[0])).map(x=>x[0]),marketReceipt='unified-native-market-'+scope.worldVersion;
  return {source:'original-native-player-housing-read-v1',authorized:true,scope,actorId:f.buyer.id,ownerReceipt:'isolated-native-housing-owner',version:'unified-housing-'+scope.worldVersion,
   city,mapPin,expiresAt:scope.worldMs+10000,packet,rights:{authorityVerified:true,scope,actorId:f.buyer.id,city,tick:state.state.tick,mode:'isolated-original-native',marketReceipt,ownerReceipt:'unified-rights-'+scope.worldVersion,complete:true,verifiedAvailableUnits:quoted,verifiedDeniedUnits:[]},
   originalMarket:{source:'original-homeMarketView-owner-v1',authorityVerified:true,scope,actorId:f.buyer.id,tick:state.state.tick,receiptId:marketReceipt,view,complete:true},role:{kind:'isolated-native-preview',sessionVerified:true,authorityVerified:true,actorScope,originalActorId:f.buyer.id}};
 }},H);
 const prepared=async q=>housing.prepareOriginalIntent(q,H),requestId=r=>'isolated-unified-home-'+r.quoteDigest.slice(0,40);
 const readReceipt=async({scope,review})=>{
  if(scope.actorScope!==actorScope||scope.epochId!==epochId||!review||!/^[a-f0-9]{64}$/.test(review.quoteDigest))return {status:'unknown'};
  const row=f.env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND request_id=?').get(f.buyer.id,requestId(review));const cmd=row?JSON.parse(row.command):null;
  return cmd?.type==='homeMarket'&&cmd.op===review.operation&&review.id==='native-home:'+cmd.unit+':'+cmd.op&&row.delta===-cmd.price?{status:'owner-confirmed',receipt:row.request_id}:{status:'unknown'};
 };
 const nativeCommits=[];
 const confirm=async q=>{
  const prior=await readReceipt(q);if(prior.status==='owner-confirmed')return prior;
  const p=await prepared(q);if(!p.ok||JSON.stringify(p.review)!==JSON.stringify(q.review))return {status:'owner-declined'};
  const cmd={...p.originalCommand,request:requestId(p.review)};counts.housingCommits++;const response=await f.http(f.buyer,cmd);nativeCommits.push({cmd,status:response.status});
  if(!response.ok)return {status:'owner-declined'};
  return readReceipt(q);
 };
 const owners={
  shopping:{principalKinds:['isolated-native-preview'],readBinding:readBinding('shopping'),readerFor:async({query})=>baskets.get(query)?.reader},
  jobs:{principalKinds:['isolated-native-preview'],readBinding:readBinding('jobs'),readerFor:async()=>jobs.reader},
  housing:{principalKinds:['isolated-native-preview'],readBinding:readBinding('housing'),readerFor:async()=>housing.reader,prepare:prepared,confirm,readReceipt},
  // Even a misconfigured preview-accepting provider is never called:
  // router hard requires the current original formal transit role.
  transport:{principalKinds:['isolated-native-preview','formal-original-role'],readBinding:async()=>{counts.transportBinding++;throw Error('preview may not use formal transit')},readerFor:async()=>{throw Error('preview formal reader forbidden')}}
 };
 const router=createUnifiedPlayerChoiceRouter({readPrincipal,owners},U);
 const interaction=()=>createChoiceInteraction({api:router,storageKey:'one-isolated-native-player-unified',initialQueries:{shopping:initial.queryKey,jobs:'全部',housing:'租房',transport:'原当前候车单段'},limit:100});
 return {...f,router,scopeFor,initial,build,interaction,counts:()=>({...counts}),nativeCommits,afterPrincipal:x=>afterPrincipal=x,overridePrincipal:x=>principalOverride=x,originalContext:readPrincipal};
}
