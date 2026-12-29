// Bind the existing B37 original-source HTTP reader to A's currently
// selected verified source layers. No B routing, geometry algorithm or new
// movement/arrival/traffic authority.
import {createHash} from 'node:crypto';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const strong=x=>typeof x==='string'&&/^"[a-f0-9]{64}"$/.test(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),fail=m=>{throw Error(m)};
const districtModes=['near','distant','vertical'],doorModes=[...districtModes,'surviving-subrun','F29'];
const common=['accessEpoch','layerPinDigest','districtId','mode','sourceRevision','manifestDigest','registryDigest','shardDigest'];
function parse(request){
 const u=new URL(request.url),door=u.pathname==='/shadow-footway-evidence/door';
 if(request.method!=='GET'||!door&&u.pathname!=='/shadow-footway-evidence/district')fail('Original B source GET required');
 const keys=door?[...common,'id','axis','side','runFrom','runTo']:common;
 if([...u.searchParams.keys()].sort().join('|')!==[...keys].sort().join('|'))fail('Unexpected original B source query');
 const q=Object.fromEntries(u.searchParams);
 if(!q.accessEpoch||!sha(q.layerPinDigest)||!id(q.districtId)||!(door?doorModes:districtModes).includes(q.mode)||
    !/^[a-f0-9]{40}$/.test(q.sourceRevision)||![q.manifestDigest,q.registryDigest,q.shardDigest].every(sha))fail('Invalid exact original B source scope');
 if(door&&(!id(q.id)||!['horizontal','vertical'].includes(q.axis)||!['-1','1'].includes(q.side)||![q.runFrom,q.runTo].every(x=>/^\d+(?:\.\d+)?$/.test(x))||
    Number(q.runFrom)<0||Number(q.runTo)>840||Number(q.runFrom)>=Number(q.runTo)))fail('Invalid exact original B door/run');
 return {q,door,path:u.pathname};
}
async function boundedBody(response,signal){
 const reader=response.body?.getReader();if(!reader)fail('Missing original B body');
 const chunks=[];let length=0;try{for(;;){signal.throwIfAborted();const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>2*1024*1024)fail('Original B response exceeds candidate read budget');chunks.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 const all=new Uint8Array(length);let at=0;for(const chunk of chunks){all.set(chunk,at);at+=chunk.byteLength}
 return new TextDecoder('utf-8',{fatal:true}).decode(all);
}
const sourcePin=q=>({sourceRevision:q.sourceRevision,manifestDigest:q.manifestDigest,registryDigest:q.registryDigest,shardDigest:q.shardDigest});
function verifiedValue(v,q,door,records){
 if(!v||v.districtId!==q.districtId||!same(v.sourcePin,sourcePin(q))||v.formalWriteAuthorized!==false||v.activationEligible!==false||
    v.formalArrival!==false||v.actualAccessPermission!==null||v.actualRoadClearance!==null||v.actualTravelTime!==null||v.recommendationEligible!==false||
    v.sourceOnly!==true||v.candidateOnly!==true||v.actualLandRights!==null||v.actualTrafficOperation!==null||v.actualSignalPermission!==null||v.constructionEligible!==false)fail('Unexpected B original source result');
 if(!door){
   if(v.scope!=='original-footway-district-mode-observation-v1'||v.mode!==q.mode||v.sampleOnly!==true||v.originalSourceReceiptSummaryOnly!==true)fail('Unexpected B district observation');
   return;
 }
 if(v.scope!=='original-footway-evidence-query-v1'||v.id!==q.id||v.requestedMode!==q.mode||v.path!==null||!['pointEvidence','runEvidence','visualReview'].every(k=>Object.hasOwn(v,k))||v.runEvidence&&!v.pointEvidence||
    v.pointEvidence&&(v.pointEvidence.staticSourceOnly!==true||v.pointEvidence.originalDoorBuildingRecordDigest!==records.building.recordDigest||v.pointEvidence.originalDoorEntranceRecordDigest!==records.entrance.recordDigest)||
    v.runEvidence&&(v.runEvidence.staticSourceOnly!==true||!same(v.runEvidence.run,[Number(q.runFrom),Number(q.runTo)]))||
    v.visualReview&&(v.visualReview.navigationEligible!==false||v.visualReview.activationEligible!==false||v.visualReview.visualOnly!==true||v.visualReview.status!=='blocked-candidate-visual-review-only'))fail('Unexpected B point/run or public original door identity');
}
export function createBoundFootwayOwnerReader({currentScope,readRegistryObject,readOwner,authorize}={}){
 if([currentScope,readRegistryObject,readOwner,authorize].some(f=>typeof f!=='function'))fail('Explicit selected A layers and original B reader required');
 const scopeTags=new WeakMap();
 async function recheck(scope,districtId){
   if(await currentScope({sourceShardId:districtId})!==scope||scope.abort.signal.aborted)fail('Original B selected layer changed');
 }
 return async request=>{
  if(!(request instanceof Request))fail('Original B source Request required');
  const {q,door,path}=parse(request),scope=await currentScope({sourceShardId:q.districtId}),selected=scope.public,layer=selected.layerPin;
  if(layer.independentSelectedSourcesVerified!==true||!layer.source.registryArchiveDigest||selected.districtId!==q.districtId||
     selected.accessEpoch!==q.accessEpoch||layer.layerPinDigest!==q.layerPinDigest||selected.pin.sourceRevision!==q.sourceRevision||
     selected.pin.manifestDigest!==q.manifestDigest||layer.source.registryDigest!==q.registryDigest||scope.refs.get(q.districtId)!==q.shardDigest)fail('B evidence outside selected exact source layers');
  const authScope={districtId:q.districtId,objectId:door?q.id:null,mode:q.mode,sourcePin:sourcePin(q),layerPinDigest:q.layerPinDigest};
  if(await authorize('before-read',authScope)!==true)fail('Original B evidence permission denied');
  await recheck(scope,q.districtId);
  let records=null;
  if(door){
    const entrance=await readRegistryObject('public-entrance',q.id),building=await readRegistryObject('building',q.id);
    for(const [row,kind] of [[entrance,'public-entrance'],[building,'building']]){
      if(row?.kind!==kind||row.id!==q.id||row.status!=='source-record'||!row.districtIds?.includes(q.districtId)||!sha(row.recordDigest))fail('Exact original public door not in selected district');
    }
    records={entrance,building};
  }
  await recheck(scope,q.districtId);
  const ownerQuery=Object.fromEntries(Object.entries(q).filter(([k])=>!['layerPinDigest','accessEpoch'].includes(k)));
  const key=path+'?'+new URLSearchParams(Object.entries(ownerQuery).sort(([a],[b])=>a.localeCompare(b)));
  const tags=scopeTags.get(scope)??new Map();scopeTags.set(scope,tags);
  const prior=tags.get(key),conditional=prior&&request.headers.get('if-none-match')===prior.local;
  const headers=new Headers();if(conditional)headers.set('if-none-match',prior.original);
  const signal=AbortSignal.any([request.signal,scope.abort.signal]);signal.throwIfAborted();
  const result=await readOwner(new Request('http://127.0.0.1'+key,{headers,signal}));
  if(!(result instanceof Response))fail('Invalid original B response');
  await recheck(scope,q.districtId);signal.throwIfAborted();
  if(await authorize('after-read',authScope)!==true)fail('Original B evidence permission denied');
  await recheck(scope,q.districtId);signal.throwIfAborted();
  if(![200,304].includes(result.status))return result;
  const ownerTag=result.headers.get('etag');if(!strong(ownerTag))fail('Missing B original evidence ETag');
  const localTag='"'+hash({key,layer:layer.layerPinDigest,epoch:selected.accessEpoch,original:ownerTag})+'"';
  if(result.status===304&&(!conditional||prior.original!==ownerTag||prior.local!==localTag))fail('Unbound B conditional response');
  let body=null;
  if(result.status===200){body=await boundedBody(result,signal);verifiedValue(JSON.parse(body),q,door,records)}
  if(await authorize('after-read',authScope)!==true)fail('Original B evidence permission denied');
  await recheck(scope,q.districtId);signal.throwIfAborted();
  tags.delete(key);tags.set(key,{original:ownerTag,local:localTag});while(tags.size>64)tags.delete(tags.keys().next().value);
  const returned=new Headers({'content-type':'application/json; charset=utf-8','cache-control':'private, no-cache, must-revalidate','vary':'Authorization','etag':localTag,'x-content-type-options':'nosniff'});
  return new Response(body,{status:result.status,headers:returned});
 };
}
