import {A,B,approach} from './xl-choice-01-original-counter-fixture.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';
import {createOriginalPlayerCounterBasketReader,playerCounterBasketAuthority,originalCounterSku,originalCounterSpecification} from './xl-choice-01-player-counter-basket.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const regionId='YD-XL-XLC-YX',hall='road-965959729';
export function syntheticDirectory(){
 let pin={ok:true,regionId,registryDigest:'1'.repeat(64),districtDigest:'2'.repeat(64)},hallVisible=false;
 const dir={readPublicReferences:async()=>({...pin,catalogueComplete:true,formalCompleteness:false,authorizesBusiness:false,rows:[{id:A,kind:'development-site',status:'source-record',digest:'a'.repeat(64)},{id:B,kind:'development-site',status:'source-record',digest:'b'.repeat(64)},...(hallVisible?[{id:hall,kind:'public-entrance',status:'source-record',digest:'c'.repeat(64)}]:[])]}),readPublicPin:async()=>({...pin})};
 return {dir,current:()=>({...pin}),change:()=>{pin={...pin,registryDigest:'3'.repeat(64)};hallVisible=true}};
}
export function playerCounterFixture(f,directory,{complete=true,includeHall=false,storeIds=[A,B],scopeFor=null,quantity=1,fulfillment='pickup',specificationId=originalCounterSpecification}={}){
 let stateReads=0,pickupReads=0,staleRegistry=null,proofEnabled=true,afterStateRead=null;
 const actorScope=typeof scopeFor==='function'?scopeFor().actorScope:'explicit-isolated-counter-role:'+f.buyer.id,scope=()=>typeof scopeFor==='function'?scopeFor():({...f.scope(),regionId,actorScope});
 const basket={fulfillment,lines:[{sku:originalCounterSku,specificationId,quantity}]};
 const readOwnerSnapshot=async({scope:asked,publicDirectory})=>{
  stateReads++;const packet=await f.read(f.buyer),current=scope();
  const ids=[...storeIds,...(includeHall?[hall]:[])],candidates=ids.map(id=>{
   const r=publicDirectory.rows.find(x=>x.id===id&&x.kind===(id===hall?'public-entrance':'development-site'));
   return {id,kind:id===hall?'candidate-only':'enterprise-food',publicKind:r?.kind??'public-entrance',recordDigest:r?.digest??'0'.repeat(64)};
  });
  const result={source:'original-world-society-player-read-v1',authorized:true,scope:current,registryDigest:staleRegistry??publicDirectory.registryDigest,districtDigest:publicDirectory.districtDigest,ownerReceipt:'isolated-native-current-session',city:0,originId:f.originId(),version:'counter-world-'+current.worldVersion,expiresAt:current.worldMs+10000,packet,candidates,businessScopeComplete:complete,
   role:{kind:'isolated-native-preview',authorityVerified:true,sessionVerified:true,actorScope,originalActorId:f.buyer.id}};
  if(afterStateRead)await afterStateRead(stateReads);return result;
 };
 const readPickupProof=async({scope,doorId,ownerReceipt,registryDigest,districtDigest})=>{
  pickupReads++;if(!proofEnabled)return null;
  const row=f.env.db.prepare('SELECT room,vehicle FROM society_presence WHERE actor=?').get(f.buyer.id),sameDoor=f.originId()===doorId;
  // Isolated original actual counter stand row; remote walk geometry is
  // original static approach, current traversal/hours remain synthetic proof.
  return {authorityVerified:true,scope,ownerReceipt,proofId:'isolated-current-pickup-'+doorId,registryDigest,districtDigest,doorId,originId:f.originId(),fulfillment:'pickup',
   currentCounterVerified:sameDoor&&row?.room===doorId+':1'&&row?.vehicle===0,room:row?.room,vehicle:row?.vehicle,currentTraversalVerified:!sameDoor&&row?.vehicle===0,
   routeMetres:sameDoor?0:approach.routeMetres,arrivalWorldMs:scope.worldMs+(sameDoor?0:1000),hoursVerified:!sameDoor,opensAt:scope.worldMs-1000,closesAt:scope.worldMs+60000};
 };
 const {reader}=createOriginalPlayerCounterBasketReader({directory,readOwnerSnapshot,readPickupProof,basket},playerCounterBasketAuthority);
 const search=async extra=>{const q=await basketQuery(basket);return reader.search({domain:'shopping',scope:scope(),query:q.queryKey,...extra},C)};
 const validate=async (id,version)=>{const q=await basketQuery(basket);return reader.validateSelection({domain:'shopping',scope:scope(),query:q.queryKey,id,version},C)};
 return {reader,basket,scope,search,validate,counts:()=>({stateReads,pickupReads}),includeHall:()=>includeHall=true,scopeIncomplete:()=>complete=false,staleRegistry:x=>staleRegistry=x,disableProof:()=>proofEnabled=false,afterStateRead:f=>afterStateRead=f};
}
