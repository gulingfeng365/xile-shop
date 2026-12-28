// Separate read-only public source registry projection. Every cached read
// rechecks injected candidate-public authority (before ID/registry lookup,
// then actual district scope). No formal routes or private room search.
import {createHash} from 'node:crypto';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','vary':'Authorization','x-content-type-options':'nosniff'};
const err=(status,error)=>new Response(JSON.stringify({error,activationEligible:false}),{status,headers});
const paths=new Map([['/shadow-registry/summary','summary'],['/shadow-registry/district','district'],['/shadow-registry/district-pin','district-pin'],['/shadow-registry/object','object'],['/shadow-registry/inspect-id','inspect-id']]);
function parse(url,kind){
 const common=['world','revision','manifestDigest','registryDigest'];
 const needed=kind==='object'?[...common,'kind','id']:kind==='inspect-id'?[...common,'id']:(kind==='district'||kind==='district-pin')?[...common,'districtId']:common;
 const allowed=kind==='district'?[...needed,'kind','offset','limit','expectedDistrictDigest']:kind==='district-pin'?[...needed,'expectedDistrictDigest']:kind==='object'?[...needed,'expectedRecordDigest']:needed;
 for(const k of new Set(url.searchParams.keys()))if(!allowed.includes(k)||url.searchParams.getAll(k).length!==1)return null;
 if(needed.some(k=>!url.searchParams.get(k)))return null;
 const q=Object.fromEntries(url.searchParams);
 if(!sha(q.manifestDigest)||!sha(q.registryDigest)||q.expectedDistrictDigest!==undefined&&!sha(q.expectedDistrictDigest)||q.expectedRecordDigest!==undefined&&!sha(q.expectedRecordDigest)||q.id!==undefined&&!id(q.id)||q.districtId!==undefined&&!id(q.districtId)||q.kind!==undefined&&!id(q.kind))return null;
 for(const k of ['offset','limit'])if(q[k]!==undefined){if(!/^\d+$/.test(q[k])||!Number.isSafeInteger(Number(q[k])))return null;q[k]=Number(q[k])}
 return q;
}
export function createPublicRegistryHttpHandler(registry,{authorize}={}){
 if(typeof authorize!=='function'||!registry||['pin','summary','readObject','readDistrict','readDistrictPin','inspectId'].some(k=>typeof registry[k]!=='function'))
   throw Error('Explicit public registry owner and authorization required');
 const pin=registry.pin(),permit=async(request,scope)=>{try{return await authorize(request,{scope:'candidate-public-source-only',...scope})===true}catch{return false}};
 return async request=>{
   if(!(request instanceof Request))return err(400,'invalid-request');
   const url=new URL(request.url),action=paths.get(url.pathname);
   if(!action)return err(404,'not-found');
   if(request.method!=='GET')return err(405,'read-only');
   const q=parse(url,action),auth={action,kind:q?.kind??null,objectId:q?.id??null,districtId:q?.districtId??null};
   if(!await permit(request,{...auth,phase:'before-read'}))return err(403,'forbidden');
   if(!q)return err(400,'invalid-query');
   if(q.world!==pin.world||q.revision!==pin.revision||q.manifestDigest!==pin.manifestDigest||q.registryDigest!==pin.registryDigest)
     return err(409,'registry-version-mismatch');
   // Cross-kind inspection is intentionally separate; no entity geometry.
   const {expectedRecordDigest,expectedDistrictDigest,...readQuery}=q;
   const value=action==='summary'?registry.summary(readQuery):action==='district'?registry.readDistrict(readQuery):action==='district-pin'?registry.readDistrictPin(readQuery):action==='object'?registry.readObject(readQuery):registry.inspectId(readQuery);
   if(!value)return err(404,'public-source-record-unknown');
   if(!await permit(request,{...auth,phase:'after-read',declaredDistricts:(action==='object'||action==='inspect-id')?value.districtIds:(action==='district'||action==='district-pin')?[q.districtId]:null}))
     return err(403,'forbidden');
   if(expectedRecordDigest!==undefined&&value.recordDigest!==expectedRecordDigest||expectedDistrictDigest!==undefined&&value.districtDigest!==expectedDistrictDigest)return err(409,'registry-dependency-mismatch');
   if(value.status==='ambiguous-owner-geometry-or-district')return err(409,'source-owner-conflict');
   const body=JSON.stringify(value),etag='"'+hash(JSON.stringify({pin,action,body}))+'"';
   const safeHeaders={...headers,'cache-control':'private, no-cache, must-revalidate','etag':etag};
   if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers:safeHeaders});
   return new Response(body,{status:200,headers:safeHeaders});
 }
}
