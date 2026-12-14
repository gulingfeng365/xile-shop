// Server-side adapter for the existing authenticated referendum form.
// The browser may select an uploaded roster, but cannot grant a publication,
// choose a seed, select test storage, override a proof or fall back to legacy.
const id=/^c38-ref-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const h=/^[0-9a-f]{64}$/;
const enc=new TextEncoder();
const canon=o=>JSON.stringify(o);
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const str=(x,len)=>typeof x==='string'&&x.length<=len&&x.trim().length>0&&x.trim()===x&&x.normalize('NFC')===x&&!/[\u0000-\u001f\u007f]/.test(x);
const list=(x,y)=>Array.isArray(x)&&Array.isArray(y)&&x.length===y.length&&x.every((a,i)=>a===y[i]);
const failure=(status,code)=>Object.freeze({status,body:Object.freeze({ok:false,code,countModel:'xile-national-station-policy-v3'})});
function match(x,p){return x?.id===p.id&&x?.requestDigest===p.requestDigest&&x?.title===p.title&&x?.opensAt===p.opensAt&&
 x?.closesAt===p.closesAt&&x?.rosterId===p.rosterId&&list(x?.options,p.options);}
export function createOriginalV3PublicationAdapter({verifyOwner,verifiedProductionRoster,readExactRelease,publishVerifiedRelease,readProductionReceipt}={}){
 if(![verifyOwner,verifiedProductionRoster,readExactRelease,publishVerifiedRelease,readProductionReceipt].every(x=>typeof x==='function'))
  throw Error('original-v3-form:missing trusted services');
 return async function handle(request,form){
  const owner=await verifyOwner(request);
  if(!owner?.verified||owner.role!=='super-admin'||!uuid.test(owner.id??''))return failure(403,'owner-required');
  if(!form||!uuid.test(form.requestId??'')||!id.test(form.rosterId??'')||!str(form.title,150)||!iso(form.opensAt)||!iso(form.closesAt)||
   form.opensAt>=form.closesAt||!Array.isArray(form.options)||form.options.length<2||form.options.length>20||
   new Set(form.options).size!==form.options.length||!form.options.every(s=>str(s,100)))return failure(400,'invalid-form');
  const p=Object.freeze({id:'c38-ref-'+form.requestId,rosterId:form.rosterId,title:form.title,opensAt:form.opensAt,closesAt:form.closesAt,options:Object.freeze([...form.options]),
    requestDigest:await sha(canon(['xile-original-v3-form/1',owner.id,form.requestId,form.title,form.options,form.opensAt,form.closesAt,form.rosterId]))});
  const already=await readProductionReceipt(p.id);
  const result=(r,replayed)=>{
   if(!match(r,p)||r?.verified!==true||r?.official!==true||r?.published!==true||r?.countModel!=='xile-national-station-policy-v3'||
    !h.test(r?.publishedSeal??'')||!h.test(r?.rosterBindingRoot??'')||!h.test(r?.countDispatchReceipt??''))
    return failure(409,'conflicting-or-unconfirmed-receipt');
   return {status:replayed?200:201,body:{ok:true,id:p.id,published:true,replayed,countModel:r.countModel,opensAt:p.opensAt,closesAt:p.closesAt}};
  };
  if(already)return result(already,true);
  const source=await verifiedProductionRoster(p.rosterId);
  if(!source?.verified||source.official!==true||source.revoked!==false||source.id!==p.rosterId||!h.test(source.manifest??''))return failure(409,'uploaded-roster-unverified');
  const release=await readExactRelease(p,owner,source);
  if(!match(release,p)||release?.verified!==true||release?.official!==true||release?.manifest!==source.manifest||
   !h.test(release?.rosterBindingRoot??'')||!h.test(release?.independentStationProof??'')||
   !h.test(release?.turnoutScheduleProof??'')||!h.test(release?.countWorkflowProof??''))
    return failure(409,'new-release-not-verified');
  const submission=await publishVerifiedRelease(p,owner,release);
  if(submission?.committed!==true)return failure(503,'publication-not-confirmed');
  const receipt=await readProductionReceipt(p.id);
  if(!receipt||receipt.rosterBindingRoot!==release.rosterBindingRoot)return failure(503,'official-receipt-not-confirmed');
  return result(receipt,false);
 };
}
