// Exact offline patch of the R472 compiled owner Worker. No network/API writes.
// The source owner review remains development/society/world63-occupation-market-feedback.mjs.
// Use only after re-checking latest active production version and all old hashes.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex');
const priorMain='eefcf765f4f33f312d45f469c5d55f07cd882e44edb4d190eba52711a3e2cf2c';
const priorEnterprise='ee2c50ef70863b3b3809ff46b7da029b29a4a2e83f8f97e30f0f7902ff1e3f8f';
const sourceReview='0440aa03e3c62202ed7bfa4528c3eb2583a27de4defd2108f233a3a088becde1';
const sourceAsset='e2df6c717c92e6be77915ef0ae42b811876c919086e82fcd3be371f039208093';
const oldProjection='function la(e,t){if(e.enterprises)return Object.fromEntries(Object.entries(e.enterprises).map(([n,r])=>{if(a4(r,{baselinePrice:u3[r.kind]?.price}),r.owner===t){let{owner:o,...i}=r;return[n,{...i,mine:!0,pnl:dm(r),priceHistory:r.priceHistory.map(s=>({...s}))}]}return[n,{kind:r.kind,open:r.open,stock:r.stock,price:r.price,number:r.number}]}))}';
function exactly(text,needle){if(!needle||text.split(needle).length!==2)throw Error('owner patch anchor not unique');}
function take(text,start,end){exactly(text,start);exactly(text,end);const a=text.indexOf(start),b=text.indexOf(end,a+start.length);if(b<0)throw Error('source fragment changed');return text.slice(a,b);}
export function enterpriseStaffingPatch(input,review,asset,{expectedMain=priorMain}={}){
 if(sha(input)!==expectedMain||sha(review)!==sourceReview||sha(asset)!==sourceAsset)throw Error('source or active compiled hash changed');
 // Native registered unit and job references are already bound in the exact
 // minified Worker. Assert their semantics before binding the source helper.
 for(const a of [oldProjection,'function U0(e,t){let n=U[e?.sector]?.jobs[t],r=Jt[e?.form];',
  'a=F2.get(s),A=e.development?.[s];','let l=e.enterprises??={},c=l[s],f=A.kind,d=u3[f],u=B1[a.city].id+"/"+d.office'])exactly(input,a);
 const helper=take(review,'const int=','const key=')+take(review,'const currentValid=','const frozenNumbers=')+
  take(review,'function registeredUnit','// Internal isolated caller')+
  review.slice(review.indexOf('const referenceJobs=')).replace('export function ownerEnterpriseStaffingReview','function ownerEnterpriseStaffingReview');
 if(!helper.includes('function ownerEnterpriseStaffingReview')||!helper.includes('const referenceJobs='))throw Error('review source incomplete');
 // Preserve all native actions and existing migration/view behavior. Review
 // raw books before migration; exclude any stale user-provided review field.
 const newProjection='function la(e,t){if(e.enterprises){const byDoor=F2,mapCities=B1,licences=u3,jobAt=U0,occupationCurrency="联邦币";\n'+helper+
  '\nreturn Object.fromEntries(Object.entries(e.enterprises).map(([n,r])=>{const staffing=ownerEnterpriseStaffingReview(e,{door:n,actor:t});a4(r,{baselinePrice:u3[r.kind]?.price});if(typeof t==="string"&&t&&r.owner===t){let{owner:o,staffingReview:obsoleteReview,...i}=r;return[n,{...i,mine:!0,pnl:dm(r),priceHistory:r.priceHistory.map(s=>({...s})),...(staffing?{staffingReview:staffing}:{})}]}return[n,{kind:r.kind,open:r.open,stock:r.stock,price:r.price,number:r.number}]}))}}';
 let result=input.replace(oldProjection,()=>newProjection);
 const oldBlob=/"\/city2d-enterprise\.js":"([A-Za-z0-9+/=]+)"/g, hits=[...input.matchAll(oldBlob)];
 if(hits.length!==1)throw Error('embedded asset ambiguous');
 const rawOld=gunzipSync(Buffer.from(hits[0][1],'base64'));
 if(sha(rawOld)!==priorEnterprise)throw Error('old enterprise asset changed');
 const oldImport="from './city2d-jobs.js?v=w63owner2-r149-pr71'",newImport="from './city2d-jobs.js'";
 exactly(rawOld.toString(),oldImport);exactly(asset,newImport);
 const packed=asset.replace(newImport,oldImport);
 const assetB64=gzipSync(packed,{level:9}).toString('base64');
 result=result.replace(oldBlob,()=>`"/city2d-enterprise.js":"${assetB64}"`);
 const assets=text=>Object.fromEntries([...text.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const a=assets(input),b=assets(result),changed=Object.keys(a).filter(k=>a[k]!==b[k]);
 if(Object.keys(a).length!==Object.keys(b).length||JSON.stringify(changed)!==JSON.stringify(['/city2d-enterprise.js']))throw Error('unexpected asset delta');
 if(sha(gunzipSync(Buffer.from(b['/city2d-enterprise.js'],'base64')))!==sha(packed))throw Error('asset verification failed');
 return {main:result,asset:packed,report:{priorMain:sha(input),main:sha(result),priorEnterprise:sha(rawOld),enterprise:sha(packed),assetCount:Object.keys(a).length,unchanged:Object.keys(a).length-1,changed,sourceReview:sha(review),sourceAsset:sha(asset),mutationActionsChanged:0}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [inputPath,outPath,reviewPath,assetPath,expectedMain]=process.argv.slice(2);
 if(!inputPath||!outPath||!reviewPath||!assetPath)throw Error('usage: node tool input-worker.mjs output-worker.mjs source-review.mjs source-enterprise.js [expected-input-SHA256]');
 const r=enterpriseStaffingPatch(readFileSync(inputPath,'utf8'),readFileSync(reviewPath,'utf8'),readFileSync(assetPath,'utf8'),expectedMain?{expectedMain}:{});
 writeFileSync(outPath,r.main);writeFileSync(outPath+'.enterprise.js',r.asset);console.log(JSON.stringify(r.report,null,2));
}
