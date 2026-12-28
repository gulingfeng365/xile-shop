// Isolated read-only HTTP owner adapter; consume existing B36 read methods.
// No route activation, formal entry registration or payment endpoint.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/.test(x);
const paths=new Map([['/shadow-footway-evidence/district','district'],['/shadow-footway-evidence/door','door']]),headers={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','vary':'Authorization','x-content-type-options':'nosniff'};
const reject=(status,error)=>new Response(JSON.stringify({error,path:null,activationEligible:false,formalWriteAuthorized:false}),{status,headers});
const common=['districtId','mode','sourceRevision','manifestDigest','registryDigest','shardDigest'];
function parse(url,action){
 const keys=action==='district'?common:[...common,'id','axis','side','runFrom','runTo'];
 for(const name of new Set(url.searchParams.keys()))if(!keys.includes(name)||url.searchParams.getAll(name).length!==1)return null;
 if(keys.some(name=>!url.searchParams.get(name)))return null;
 const q=Object.fromEntries(url.searchParams);
 if(!id(q.districtId)||!['near','distant','vertical','additional-horizontal','additional-vertical',...(action==='door'?['surviving-subrun','F29']:[])].includes(q.mode)||!/^[a-f0-9]{40}$/.test(q.sourceRevision)||!sha(q.manifestDigest)||!sha(q.registryDigest)||!sha(q.shardDigest))return null;
 const expectedSourcePin={sourceRevision:q.sourceRevision,manifestDigest:q.manifestDigest,registryDigest:q.registryDigest,shardDigest:q.shardDigest},base={districtId:q.districtId,mode:q.mode,expectedSourcePin};if(action==='district')return base;
 if(!id(q.id)||!['horizontal','vertical'].includes(q.axis)||!['-1','1'].includes(q.side)||![q.runFrom,q.runTo].every(v=>/^\d+(?:\.\d+)?$/.test(v)))return null;
 const run=[Number(q.runFrom),Number(q.runTo)];if(!run.every(Number.isFinite)||run[0]<0||run[1]>840||run[0]>=run[1])return null;
 return {...base,id:q.id,axis:q.axis,side:Number(q.side),run};
}
function safeValue(v,query,action){
 if(!v||v.districtId!==query.districtId||!eq(v.sourcePin,query.expectedSourcePin)||v.formalWriteAuthorized!==false||v.activationEligible!==false||v.formalArrival!==false||v.actualAccessPermission!==null||v.actualRoadClearance!==null||v.actualTravelTime!==null||v.recommendationEligible!==false)return false;
 if(action==='district')return v.scope==='original-footway-district-mode-observation-v1'&&v.mode===query.mode&&v.sampleOnly===true&&v.originalSourceReceiptSummaryOnly===true;
 return v.scope==='original-footway-evidence-query-v1'&&v.requestedMode===query.mode&&v.id===query.id&&v.path===null&&(!v.pointEvidence||v.pointEvidence.staticSourceOnly===true)&&(!v.runEvidence||v.runEvidence.staticSourceOnly===true)&&(!v.visualReview||v.visualReview.navigationEligible===false&&v.visualReview.activationEligible===false&&v.visualReview.visualOnly===true);
}
export function createOriginalFootwayEvidenceHttpHandler(reader,{authorize,readCurrentSourcePin}={}){
 if(typeof reader?.query!=='function'||typeof reader?.districtStatus!=='function'||typeof authorize!=='function'||typeof readCurrentSourcePin!=='function')throw Error('Explicit original evidence owner, current pin, and authorization required');
 const allow=async(req,scope)=>{try{return await authorize(req,{scope:'original-footway-public-source-only',...scope})===true;}catch{return false;}};
 const fresh=q=>{try{return eq(readCurrentSourcePin(q.districtId),q.expectedSourcePin);}catch{return false;}};
 return async request=>{
  if(!(request instanceof Request))return reject(400,'invalid-request');const url=new URL(request.url),action=paths.get(url.pathname);
  if(!action)return reject(404,'not-found');if(request.method!=='GET')return reject(405,'read-only');
  const q=parse(url,action),scope={action,districtId:q?.districtId??null,mode:q?.mode??null,objectId:q?.id??null};
  if(!await allow(request,{...scope,phase:'before-read'}))return reject(403,'forbidden');
  if(!q)return reject(400,'invalid-query');if(!fresh(q))return reject(409,'source-version-mismatch');
  let v;try{v=action==='district'?reader.districtStatus(q):reader.query(q);}catch{return reject(503,'original-source-evidence-unavailable');}
  // Authorization recheck happens before a result or ETag can leave,
  // including an explicitly unknown receipt for an authorized district.
  if(!await allow(request,{...scope,phase:'after-read',declaredDistricts:v?.districtId===q.districtId?[q.districtId]:null}))return reject(403,'forbidden');
  if(!fresh(q))return reject(409,'source-version-mismatch');
  if(!v?.sourcePin)return reject(v?.reason?.includes('not-in-source-samples')?404:409,'exact-original-evidence-unverified');
  if(!safeValue(v,q,action))return reject(409,'original-source-evidence-contract-mismatch');
  const body=JSON.stringify(v),etag='"'+hash(JSON.stringify({action,body,sourcePin:q.expectedSourcePin}))+'"',responseHeaders={...headers,'cache-control':'private, no-cache, must-revalidate',etag};
  if(request.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers:responseHeaders});
  return new Response(body,{status:200,headers:responseHeaders});
 };
}
