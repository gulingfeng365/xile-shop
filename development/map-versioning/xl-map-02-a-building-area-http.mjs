// Local/read-only exact public area evidence protocol. Not mounted on the
// formal application; owner and current/historical source pin are injected.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const base=['version','world','revision','manifestDigest','registryDigest'];
const extra={index:[],building:['districtId','buildingId'],floor:['districtId','buildingId','owner','variantId','floorId','expectedSummaryDigest','expectedFloorDigest']};
const headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-cache, must-revalidate'};
const err=(status,error)=>new Response(JSON.stringify({error,activationEligible:false}),{status,headers});
export function createPublicBuildingAreaHttpHandler({review,readVersionPin,authorize}={}){
 if(!review||['index','readBuilding','readFloor'].some(k=>typeof review[k]!=='function')||typeof readVersionPin!=='function'||typeof authorize!=='function')throw Error('Explicit area source, version owner and authorization required');
 return async request=>{
   if(!(request instanceof Request))return err(400,'invalid-request');
   const url=new URL(request.url),action=url.pathname.match(/^\/shadow-building-area\/(index|building|floor)$/)?.[1];
   if(!action)return err(404,'not-found');if(request.method!=='GET')return err(405,'read-only');
   const allowed=[...base,...extra[action]],pairs=[...url.searchParams];
   if(pairs.length!==allowed.length||new Set(pairs.map(x=>x[0])).size!==allowed.length||pairs.some(([k])=>!allowed.includes(k)))return err(400,'invalid-query');
   const q=Object.fromEntries(pairs);
   if(!base.slice(0,3).every(k=>id(q[k]))||!sha(q.manifestDigest)||!sha(q.registryDigest)||
      action!=='index'&&(!id(q.districtId)||!id(q.buildingId))||
      action==='floor'&&(!['C','D'].includes(q.owner)||!id(q.variantId)||!id(q.floorId)||!sha(q.expectedSummaryDigest)||!sha(q.expectedFloorDigest)))return err(400,'invalid-query');
   const pin={world:q.world,revision:q.revision,manifestDigest:q.manifestDigest,registryDigest:q.registryDigest},scope={version:q.version,pin,districtId:q.districtId??null};
   const permission={action,scope,buildingId:q.buildingId??null,owner:q.owner??null,floorId:q.floorId??null};
   async function permit(phase){try{return await authorize(request,{...permission,phase})===true}catch{return false}}
   if(!await permit('before-read'))return err(403,'forbidden');
   async function matchesVersion(){try{return same(await readVersionPin(q.version),pin)}catch{return false}}
   if(!await matchesVersion())return err(409,'public-area-version-mismatch');
   let value;
   try{
     value=action==='index'?await review.index(scope):action==='building'?await review.readBuilding(scope,{buildingId:q.buildingId}):
       await review.readFloor(scope,{buildingId:q.buildingId,owner:q.owner,variantId:q.variantId,floorId:q.floorId,expectedSummaryDigest:q.expectedSummaryDigest,expectedFloorDigest:q.expectedFloorDigest});
   }catch(e){return err(/permission/i.test(String(e?.message))?403:409,'public-area-reference-unavailable')}
   if(!await permit('after-read'))return err(403,'forbidden');
   if(!await matchesVersion()||value?.activationEligible!==false||!same(value.publicPin,pin))return err(409,'public-area-version-mismatch');
   const body=JSON.stringify(value),etag='"'+hash(JSON.stringify({action,pin,body}))+'"',responseHeaders={...headers,etag};
   if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers:responseHeaders});
   return new Response(body,{status:200,headers:responseHeaders});
 };
}
