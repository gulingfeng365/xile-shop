// Independent source-only projected geometry screen; not actual 3D clearance or traffic approval.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readArtifact} from './artifact.mjs';
import {streetRect,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {national,metre} from '../../../site/city2d-grid.js';
import {pin,sha,check,root,verifyNativeSource,barrierIndex,valid} from './station-protected-institution-site-review.mjs';
export function reviewSharedIndustryRailProjection({parentRoot,summaryBytes}){
 check(national&&metre===24,'national original geometry required');verifyNativeSource(root);
 check(sha(summaryBytes)==='010e21f6fef6f57d50bbbc65830438a00829e237afddd52804f4bf5a537c5493','exact original shared summary bytes required');
 const source=JSON.parse(summaryBytes),groups=JSON.parse(gunzipSync(Buffer.from(source.compressedReservations,'base64')));
 check(source.hashFull==='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5'&&groups.length===149&&source.rows.length===149,'exact original shared proposal group count differs');
 const parent=readArtifact(parentRoot,pin),keys=new Set(),q=groups.flatMap(([d,qs])=>{check(parent.manifest.districts.some(x=>x.id===d)&&source.rows.find(x=>x.district===d)?.groupCount===qs.length,'shared district differs');return qs.map(q=>{const id=d+'/'+q.join(',');check(valid(q)&&!keys.has(id),'invalid or duplicate original shared proposal');keys.add(id);return {d,q,e:streetRect(...q)};});});
 check(q.length===1537,'original shared geometry count differs');
 const b=barrierIndex(parent,q.map(x=>x.e),new Set(),new Set());
 const hits=q.map(t=>({d:t.d,q:t.q,full:b.hit(t.e),inner:b.hit([t.e[0]+sideSetback,t.e[1]+sideSetback,t.e[2]-2*sideSetback,t.e[3]-2*sideSetback])})).filter(t=>t.full||t.inner);
 const c=hits.map(h=>({...h,kind:h.inner?'inner-projected-contact-owner-review-required':'boundary-only-projected-contact-owner-review-required',fullLocatorIsFirstMatch:true,innerLocatorIsFirstMatch:true}));
 check(hits.length===77&&hits.filter(h=>h.inner).length===35,'actual projected contacts differ');
 return {scope:'independent-shared-industry-exact-signed-projection-screen-v1',parentPin:pin,sharedSummaryRawSHA256:sha(summaryBytes),sharedSummaryGitBlob:'4116563b81f4e7b4a737721a6e1fb3f9f12f574e',priorSharedFullCanonicalSHA256:source.hashFull,originalSourceHelperGitBlob:'7a96630a5f0b93bac0991255fce7e2b097275613',screened:q.length,screenedNearbyGeometry:b.localScreenedShapes,fullContactCount:hits.length,innerContactCount:hits.filter(h=>h.inner).length,fullOnlyContactCount:hits.filter(h=>!h.inner).length,unchangedOther:q.length-hits.length,contacts:c,actualThreeDimensionalCollision:null,actualTrafficOrConstructionApproval:null,actualOperatingCapacity:null,sourceOnly:true,mayActivate:false,formalWriteAuthorized:false};
}
if(import.meta.main){const [parentRoot,summaryPath]=process.argv.slice(2);check(parentRoot&&summaryPath,'exact signed parent and shared summary paths required');console.log(JSON.stringify(reviewSharedIndustryRailProjection({parentRoot,summaryBytes:readFileSync(summaryPath)}),null,2));}
