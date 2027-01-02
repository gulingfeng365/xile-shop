import assert from 'node:assert/strict';
import {fixture as originalFixture} from './xl-choice-01-original-housing-fixture.mjs';
import worker from '../society/worker.mjs';
import {homeMarketView} from '../society/home-market.mjs';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {createOriginalPlayerHousingReader,playerHousingAuthority as A} from './xl-choice-01-player-housing.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
export const cityId='YD-XL-XLC',districtId='YD-XL-XLC-YX';
const p=(k,n)=>k.repeat(n);
const initialPin={world:'YD',revision:'isolated-original-public-source',manifestDigest:p('a',64),registryDigest:p('b',64)};
export function syntheticHousingMap(){
 let pin={...initialPin},missing=new Set();
 return {reader:{readCity:async({city})=>({city,cityId:catalogue.cities[city].seat,pin:{...pin},complete:missing.size===0,sourceOnly:true,authorizesRights:false,authorizesBusiness:false,
  rows:catalogue.cities[city].listings.map(([unit,road])=>({unit,doorId:'road-'+road,districtId:missing.has(unit)?null:districtId,buildingDigest:missing.has(unit)?null:p('c',64),entranceDigest:missing.has(unit)?null:p('d',64)}))}),readCurrentPin:async()=>({...pin})},
  change:()=>pin={...pin,registryDigest:p('e',64)},lose:unit=>missing.add(unit)};
}
export async function playerHousingFixture(t,{mapReader,regionId=cityId,deposit=100000}={}){
 const f=await originalFixture(t,{deposit}),actorScope='isolated-player-housing:'+f.user.id;
 const http=(actor=f.user,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{origin:'http://127.0.0.1','Content-Type':'application/json',cookie:'trial_id='+actor.token}}),f.env);
 const get=async()=>{const r=await http();assert.equal(r.status,200,await r.clone().text());return r.json()};
 let last=await f.state(),region=regionId,omitted=new Set(),denied=new Set(),dropPacketUnit=null,afterRead=null,readCount=0,loseReply=false,beforeSubmit=null,commands=[];
 const scope=()=>({epochId:'explicit-native-housing-fixture',worldVersion:last.version,worldMs:last.state.now,regionId:region,actorScope});
 const refresh=async()=>{await get();last=await f.state();return scope()};
 const readOwnerSnapshot=async({city,mapPin})=>{
  readCount++;const packet=await get();last=await f.state();const s=scope(),view=homeMarketView(last.state,f.user.id);assert.deepEqual(packet.homeMarket,view);
  const current=new Set(catalogue.cities[city].listings.map(r=>r[0])),quoted=view.quotes.filter(r=>current.has(r[0])).map(r=>r[0]);
  const rights={authorityVerified:true,scope:s,actorId:f.user.id,city,tick:last.state.tick,mode:'isolated-original-native',marketReceipt:'isolated-original-view-'+last.version,ownerReceipt:'isolated-original-rights-'+last.version,complete:true,
   verifiedAvailableUnits:quoted.filter(x=>!omitted.has(x)&&!denied.has(x)),verifiedDeniedUnits:quoted.filter(x=>denied.has(x))};
  if(dropPacketUnit!==null)packet.homeMarket={...packet.homeMarket,quotes:packet.homeMarket.quotes.filter(q=>q[0]!==dropPacketUnit)};
  const result={source:'original-native-player-housing-read-v1',authorized:true,scope:s,actorId:f.user.id,ownerReceipt:'isolated-authenticated-housing-session',version:'native-housing-'+last.version,city,mapPin,expiresAt:s.worldMs+1000,packet,rights,
   originalMarket:{source:'original-homeMarketView-owner-v1',authorityVerified:true,scope:s,actorId:f.user.id,tick:last.state.tick,receiptId:rights.marketReceipt,view,complete:true},
   role:{kind:'isolated-native-preview',sessionVerified:true,authorityVerified:true,actorScope,originalActorId:f.user.id}};
  if(afterRead)await afterRead(readCount);return result;
 };
 const adapter=createOriginalPlayerHousingReader({mapReader,readOwnerSnapshot},A);
 const search=async(query='租房',extra={})=>{await refresh();return adapter.reader.search({domain:'housing',scope:scope(),query,...extra},C)};
 const validate=async(query,id,version)=>{await refresh();return adapter.reader.validateSelection({domain:'housing',scope:scope(),query,id,version},C)};
 const prepare=async q=>{const p=await adapter.prepareOriginalIntent(q,A);return {ok:p.ok,readyToConfirm:p.readyToConfirm,review:p.review,requiresOriginalRoleScope:p.requiresOriginalRoleScope,authorizesWrite:p.authorizesWrite}};
 const requestId=q=>'g30-isolated-native-'+q.quoteDigest.slice(0,40);
 const confirm=async q=>{
  if(q?.domain!=='housing'||q.review?.id!==q.id||q.review?.version!==q.version)return {status:'owner-declined'};
  const prior=await readReceipt({scope:q.scope,review:q.review});if(prior.status==='owner-confirmed')return prior;
  const latest=await adapter.prepareOriginalIntent(q,A);
  if(!latest.ok||JSON.stringify(latest.review)!==JSON.stringify(q.review))return {status:'owner-declined'};
  const body={...latest.originalCommand,request:requestId(latest.review)};
  if(beforeSubmit){const hook=beforeSubmit;beforeSubmit=null;await hook()}
  const res=await http(f.user,body);commands.push({body,status:res.status});
  if(res.status!==200)return {status:'owner-declined'};
  const receipt=f.env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND request_id=?').get(f.user.id,body.request);
  assert.equal(receipt?.delta,-body.price);
  if(loseReply){loseReply=false;throw Error('simulated lost response after original receipt')}
  return {status:'owner-confirmed',receipt:receipt.request_id};
 };
 const readReceipt=async({scope:s,review})=>{
  if(s.actorScope!==actorScope||s.epochId!==scope().epochId||!review||!['rent','buy'].includes(review.operation)||!/^[a-f0-9]{64}$/.test(review.quoteDigest))return {status:'unknown'};
  const row=f.env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND request_id=?').get(f.user.id,requestId(review));
  const cmd=row?JSON.parse(row.command):null;
  return cmd?.type==='homeMarket'&&cmd.op===review.operation&&review.id==='native-home:'+cmd.unit+':'+cmd.op&&row.delta===-cmd.price?{status:'owner-confirmed',receipt:row.request_id}:{status:'unknown'};
 };
 const api={readScope:refresh,searchOptions:q=>adapter.reader.search(q,C),getOptionDetails:q=>adapter.reader.getOptionDetails(q,C),validateSelection:q=>adapter.reader.validateSelection(q,C),
  prepareNativeHousingSelection:prepare,confirmNativeHousingSelection:confirm,readNativeHousingReceipt:readReceipt};
 const interaction=(query='租房',override={})=>{const c=createChoiceInteraction({api:{...api,...override},storageKey:'explicit-isolated-player-native-housing',initialQueries:{housing:query},limit:100});c.setDomain('housing');return c};
 return {...f,http,scope,refresh,search,validate,adapter,api,interaction,commands,changeRegion:x=>region=x,omitRights:x=>omitted.add(x),denyRights:x=>denied.add(x),dropUnit:x=>dropPacketUnit=x,afterRead:x=>afterRead=x,
  loseNextReply:()=>loseReply=true,beforeNativeSubmit:x=>beforeSubmit=x,readCount:()=>readCount};
}
