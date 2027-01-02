import{createHash}from'node:crypto';
import{gunzipSync}from'node:zlib';
import{national,metre}from'../../../site/city2d-grid.js';
import{streetRect,sideSetback}from'../../../site/city2d-rebuild-block.js';
import{clip}from'../../../site/city2d-rebuild-physics.js';
import{root,verifyNativeSource}from'./station-protected-institution-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(ok,m)=>{if(!ok)throw Error(m)};
export function verifyLastMunicipalIndustryDelta({governmentRaw,industryRaw}){
 check(national&&metre===24,'original national lattice');verifyNativeSource(root);
 check(sha(governmentRaw)==='02988694b3c0018d5fed8bd5e017e1008b77096deb2d637760f20bede1d2f053','exact government raw');
 const decoded=gunzipSync(Buffer.from(governmentRaw.trim(),'base64'));check(sha(decoded)==='9e32e4f5b405f611f62844d32f1bf599dfaecb6ccffc2f17c627d073e94575b7','exact government decoded');
 check(sha(industryRaw)==='e361e32a9b428943f91d81a912b9aa270dfb5b564fe16e6d13eeb8381ce69c12','exact current industry overlay');
 const g=JSON.parse(decoded).rows[0],p=g.proposal,qs=JSON.parse(industryRaw).newReplacements.filter(r=>r.district==='YD-XL2-02-D01').map(r=>r.q);
 check(g.district==='YD-XL2-02-D01'&&qs.length===9&&JSON.stringify(p.q)==='[5759,15600,1,1]','exact final scope');
 const paths=[p.originalForward.points,p.originalReverse.points,p.actualUnsignedRestoredCandidateForward.points,p.actualUnsignedRestoredCandidateReverse.points,p.proposedSameSideConnector];
 let checks=0,nativePathHits=0,direct=0;
 for(const a of qs){const[x,y,w,h]=streetRect(...a),r=[x+sideSetback,y+sideSetback,w-2*sideSetback,h-2*sideSetback],b=p.q;
 if(a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3])direct++;
 for(const seg of paths){check(seg.length>=2,'actual native path required');for(let i=1;i<seg.length;i++){checks++;if(clip(r,seg[i-1],seg[i],8))nativePathHits++}}}
 check(checks===423&&direct===0&&nativePathHits===0,'latest civic/industry geometry competes');
 return{qs,pathLengths:paths.map(p=>p.length),checks,direct,nativePathHits,mayActivate:false};
}
