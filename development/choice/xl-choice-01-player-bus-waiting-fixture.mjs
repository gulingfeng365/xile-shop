import assert from 'node:assert/strict';
import {fixture as originalFixture,F} from './xl-choice-01-original-transit-fixture.mjs';
import {compileOriginalApricotPairSource,apricotPairSourceAuthority as S} from './xl-choice-01-apricot-pair-source.mjs';
import {createOriginalPlayerBusWaitingReader,readOriginalPaidWaitingReceipt,playerBusWaitingAuthority as A,playerBusWaitingQuery} from './xl-choice-01-player-bus-waiting.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
export async function playerBusWaitingFixture(t,{numbers=[6]}={}){
 const f=await originalFixture(t,{numbers}),compileStarted=performance.now(),pairSource=await compileOriginalApricotPairSource({world:f.world,referenceRoute:f.route,referenceTable:f.table},S);assert(pairSource);const compileMs=performance.now()-compileStarted;
 let offerOverride=null,token=f.a.token,beforeSubmit=null,lost=false,contextReads=0,afterContext=null;
 const readContext=async()=>{contextReads++;const data={source:'original-player-paid-waiting-owner-v1',authorized:true,request:F.req(token),env:f.env,owner:f.currentOwner(),ownerReceipt:'isolated-current-original-bus-session',offerId:offerOverride??f.getQuote()?.offer??null};if(afterContext)await afterContext(contextReads);return data};
 const adapter=createOriginalPlayerBusWaitingReader({readContext,pairSource},A),privateRefs=new Map(),attempts=[];
 const search=async(extra={})=>adapter.reader.search({domain:'transport',scope:await f.scope(),query:playerBusWaitingQuery,...extra},C);
 const validate=async(id,version)=>adapter.reader.validateSelection({domain:'transport',scope:await f.scope(),query:playerBusWaitingQuery,id,version},C);
 const prepare=async q=>{const p=await adapter.prepareOriginalIntent(q,A);if(p.ok)privateRefs.set(p.review.offerDigest,{review:p.review,command:p.originalCommand});return {ok:p.ok,readyToConfirm:p.readyToConfirm,review:p.review,authorizesWrite:p.authorizesWrite,requiresOriginalPaidWaitingOwner:p.requiresOriginalPaidWaitingOwner}};
 const receipt=async({scope,review})=>{
  const ref=privateRefs.get(review?.offerDigest);
  if(!ref||JSON.stringify(ref.review)!==JSON.stringify(review))return {status:'unknown'};
  return await readOriginalPaidWaitingReceipt({request:F.req(token),env:f.env,scope,command:ref.command},A)??{status:'unknown'};
 };
 const confirm=async q=>{
  if(q.domain!=='transport'||q.id!==q.review?.id||q.version!==q.review?.version)return {status:'owner-declined'};
  const prior=await receipt(q);if(prior.status==='owner-confirmed')return prior;
  const fresh=await adapter.prepareOriginalIntent(q,A);if(!fresh.ok||JSON.stringify(fresh.review)!==JSON.stringify(q.review))return {status:'owner-declined'};
  if(beforeSubmit){const hook=beforeSubmit;beforeSubmit=null;await hook()}
  const result=await f.ticket(token,fresh.originalCommand);attempts.push({body:fresh.originalCommand,result});
  if(!result.ok||result.state!=='issued')return {status:'owner-declined'};
  if(lost){lost=false;throw Error('isolated response lost after native ticket')}
  return {status:'owner-confirmed',receipt:result.leaseId};
 };
 const api={readScope:f.scope,searchOptions:q=>adapter.reader.search(q,C),getOptionDetails:q=>adapter.reader.getOptionDetails(q,C),validateSelection:q=>adapter.reader.validateSelection(q,C),preparePaidWaitingSelection:prepare,confirmPaidWaitingSelection:confirm,readPaidWaitingReceipt:receipt};
 const interaction=(override={})=>{const c=createChoiceInteraction({api:{...api,...override},storageKey:'isolated-original-current-paid-wait',initialQueries:{transport:playerBusWaitingQuery},limit:10});c.setDomain('transport');return c};
 const state=async()=>{const response=await f.currentOwner().handle(F.req(token),f.env);return {http:response.status,...await response.json()}};
 return {...f,adapter,api,search,validate,interaction,attempts,state,source:pairSource.summary(S),compileMs,beforeNativeSubmit:x=>beforeSubmit=x,loseNextReply:()=>lost=true,overrideOffer:x=>offerOverride=x,changeToken:x=>token=x,afterContext:x=>afterContext=x,contextReads:()=>contextReads};
}
