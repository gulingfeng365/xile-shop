// G10 #421: exact isolated packed-asset delta, not a production publisher.
// No network, deployment, DB read/write, route or binding operation.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
export const crosstownClosureR759=Object.freeze({
 main:'d37d221f12917692f450667ad690d051ccfc162ede2d6fc183b40ec926d877e6',
 source:'b3e53ddf6ccb82ad91b2f09200a44c71c583521a0b95afe2f5931f225c0b6e87',
 gzip:'0d81bf5e197f5f2a4db5ff0064fa0daa93f0d54e8c2dc0a64635e0d06c92aacd',
 patchedSource:'9ff18877f4267583b0fe432207efb3128453e7c172da872365090b1c3b3875fa',
 patchedGzip:'28da32e0ccd9e511dbc3efeb83ca1cb8b0ea826165770acd0317062ea247d649',
 patchedMain:'1b2f3b6e31a66f6df83a37faef4bac228fc1f48d11f1075e895574fd3551af97'
});
const sha=s=>createHash('sha256').update(s).digest('hex');
const isHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const early="  if(ride.serviceRevision===revision&&!ride.routeGroundProof&&!ride.routeGroundNeedsProof)return identity;\n";
const guard="     c.l>c.r||c.t>c.b||c.l<right&&c.r>left&&c.t<high&&c.b>low))return null;\n";
const comment="  // Event closures are time-varying and must not be hidden by the\n";
const once=(s,needle)=>s.split(needle).length===2;
const assetRE=/"\/city2d-crosstown\.js":"([A-Za-z0-9+/=]+)"/g;
export function patchCrosstownClosureSource(source,{expectedSourceSha=crosstownClosureR759.source}={}){
 if(typeof source!=='string'||!isHash(expectedSourceSha)||sha(source)!==expectedSourceSha)throw Error('crosstown source SHA mismatch');
 if(!once(source,early)||!once(source,guard)||!once(source,comment)||!source.includes(early+comment)||
    source.indexOf(early)>=source.indexOf(guard)||!source.includes(guard+'  const routeGroundProof=checkedRouteGround(w,r,revision);'))
  throw Error('crosstown unique pinned guard anchors changed');
 // Reuse the existing fast identity branch only after its existing dynamic
 // closure validation. Preserve every predicate, seat, fare, route, and
 // static ground verification. No new server or game-state behavior.
 const next=source.replace(early,'').replace(guard,guard+early);
 if(!once(next,guard+early)||next.replace(guard+early,guard).replace(comment,early+comment)!==source)
  throw Error('crosstown exact reverse mismatched');
 return next;
}
export function composeCrosstownClosurePacked(main,{expectedMainSha,expectedSourceSha=crosstownClosureR759.source,expectedGzipSha=crosstownClosureR759.gzip}={}){
 if(typeof main!=='string'||!isHash(expectedMainSha)||sha(main)!==expectedMainSha)throw Error('packed main unverified');
 const matches=[...main.matchAll(assetRE)];
 if(matches.length!==1)throw Error('packed crosstown asset must be unique');
 const entry=matches[0][0],encoded=matches[0][1],gzip=Buffer.from(encoded,'base64');
 if(gzip.toString('base64')!==encoded||!isHash(expectedGzipSha)||sha(gzip)!==expectedGzipSha)throw Error('packed gzip SHA mismatch');
 const src=gunzipSync(gzip),source=src.toString('utf8');
 if(!Buffer.from(source).equals(src))throw Error('packed crosstown invalid UTF-8');
 const patched=patchCrosstownClosureSource(source,{expectedSourceSha});
 const packed=gzipSync(Buffer.from(patched),{level:9});
 if(gunzipSync(packed).toString('utf8')!==patched)throw Error('candidate gzip readback mismatch');
 const replacement='"/city2d-crosstown.js":"'+packed.toString('base64')+'"';
 const next=main.replace(entry,replacement);
 if(next.replace(replacement,entry)!==main||[...next.matchAll(assetRE)].length!==1)throw Error('packed exact reverse mismatch');
 const manifest=Object.freeze({mainSha:sha(main),candidateMainSha:sha(next),sourceSha:sha(src),candidateSourceSha:sha(patched),gzipSha:sha(gzip),candidateGzipSha:sha(packed),
  bytesBefore:Buffer.byteLength(main),bytesAfter:Buffer.byteLength(next),onlyAsset:'/city2d-crosstown.js',exactReverse:true});
 if(expectedSourceSha===crosstownClosureR759.source&&(manifest.candidateSourceSha!==crosstownClosureR759.patchedSource||manifest.candidateGzipSha!==crosstownClosureR759.patchedGzip))
  throw Error('candidate packed hash mismatch; do not publish');
 if(expectedMainSha===crosstownClosureR759.main&&manifest.candidateMainSha!==crosstownClosureR759.patchedMain)throw Error('R759 candidate main hash mismatch');
 return Object.freeze({main:next,manifest,originalEncoded:encoded,candidateEncoded:packed.toString('base64')});
}
