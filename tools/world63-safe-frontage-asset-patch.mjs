// Offline exact asset-only composition for #503. Release owner supplies
// the known actual parent main SHA, never an unverified current deployment.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const sha=b=>createHash('sha256').update(b).digest('hex');
const before="Once off the old polyline, never lead the walker back to that bend.\n  if(proof)delete target.station.point.walkingProof;\n  nav='';path=next;refresh();return next\n }\n if(proof)return null;\n if(remaining>1){\n  const step=Math.min(28,remaining),nx=x+(target.x-x)/remaining*step,ny=y+(target.y-y)/remaining*step;\n  if(edgePassable(x,y,nx,ny)){nav='';path=[[nx,ny]];refresh();return path}\n }\n if(!world63OwnerPlay||exactBusPoint)return null;\n if(wideRetry){\n  const side=frontageWalk(from,target,{roadPlace,clear:(a,b,u,v)=>\n   edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});\n  if(side){nav='';path=side;refresh();return path}\n }",after="Prefer a safe existing waypoint near the end of an intermediate long\n  // leg rather than parking the next planning cycle in an ordinary lane.\n  // No path is invented: only trim an already swept suffix, up to 192u,\n  // and preserve meaningful progress. Keep exact approaches unchanged.\n  if(wideRetry&&next.length>1&&roadPlace(...next.at(-1))==='road'){\n   let tail=0;\n   for(let i=next.length-2;i>=0;i--){\n    tail+=Math.hypot(next[i][0]-next[i+1][0],next[i][1]-next[i+1][1]);\n    if(tail>192)break;\n    if(roadPlace(...next[i])==null&&remaining-Math.hypot(target.x-next[i][0],target.y-next[i][1])>=16){\n     next=next.slice(0,i+1);break\n    }\n   }\n  }\n  // Once off the old polyline, never lead the walker back to that bend.\n  if(proof)delete target.station.point.walkingProof;\n  nav='';path=next;refresh();return next\n }\n if(proof)return null;\n // A long walk whose bounded search exhausted can still have a genuine\n // connected frontage. Use that swept pavement continuation before the\n // unsurveyed 28-unit bearing step, which can drift into a vehicle lane.\n if(wideRetry){\n  const side=frontageWalk(from,target,{roadPlace,clear:(a,b,u,v)=>\n   edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});\n  if(side){nav='';path=side;refresh();return path}\n }\n if(remaining>1){\n  const step=Math.min(28,remaining),nx=x+(target.x-x)/remaining*step,ny=y+(target.y-y)/remaining*step;\n  if(edgePassable(x,y,nx,ny)){nav='';path=[[nx,ny]];refresh();return path}\n }\n if(!world63OwnerPlay||exactBusPoint)return null;";
const index=s=>Object.fromEntries([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const once=(s,from,to)=>{if(s.split(from).length!==2)throw Error('nonunique exact patch anchor');return s.replace(from,()=>to)};
export function safeFrontageAssetPatch(input,parentSha,expectedAssetSha='c8719de0554bf2f2e654ac249eb6448d082cf2e604dc20e1160fccd7f6be6d5e'){
 if(sha(input)!==parentSha)throw Error('parent main digest mismatch');
 const assets=index(input),oldB64=assets['/city2d.js'],old=gunzipSync(Buffer.from(oldB64,'base64'));
 if(sha(old)!==expectedAssetSha)throw Error('parent city2d.js digest mismatch');
 const raw=once(old.toString('utf8'),before,after);
 const newB64=gzipSync(raw,{level:9}).toString('base64');
 const main=once(input,JSON.stringify('/city2d.js')+':'+JSON.stringify(oldB64),JSON.stringify('/city2d.js')+':'+JSON.stringify(newB64));
 const next=index(main),changed=Object.keys(assets).filter(k=>assets[k]!==next[k]);
 if(Object.keys(assets).length!==Object.keys(next).length||changed.length!==1||changed[0]!=='/city2d.js')throw Error('unexpected packed asset delta');
 const keys=s=>[...s.matchAll(/from ['"]([^'"]+\?v=[^'"]+)['"]/g)].map(m=>m[1]);
 if(JSON.stringify(keys(old.toString('utf8')))!==JSON.stringify(keys(raw)))throw Error('import cache keys altered');
 return{main,report:{parentSha,candidateSha:sha(main),assetCount:Object.keys(assets).length,unchanged:Object.keys(assets).length-1,changed,priorAssetSha:expectedAssetSha,assetSha:sha(raw)}};
}
if(process.argv[1]?.endsWith('/world63-safe-frontage-asset-patch.mjs')){
 const [input,output,parentSha,assetSha]=process.argv.slice(2);
 if(!input||!output||!/^[a-f0-9]{64}$/.test(parentSha)||assetSha&&!/^[a-f0-9]{64}$/.test(assetSha))throw Error('usage: node tool input.mjs output.mjs parentSHA256 [priorAssetSHA256]');
 const result=safeFrontageAssetPatch(readFileSync(input,'utf8'),parentSha,assetSha);
 writeFileSync(output,result.main,{flag:'wx'});console.log(JSON.stringify(result.report,null,2));
}
