// Reusable source-only proof: new external planning q does not occupy original signed block area.
// This extends protection only for candidates strictly inside their original block, not off-block travel routes.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(x,m)=>{if(!x)throw Error(m)};
export async function inspectLatestExternalProtection({sourceRoot,parentRoot,schoolBytes,fireBytes}){
 const root=resolve(sourceRoot),native=p=>import(pathToFileURL(resolve(root,p)).href);
 for(const [p,h] of Object.entries({'site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98','site/city2d-map-contract.js':'b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe','site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb','site/city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604','site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d','site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed','development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'}))check(sha(readFileSync(resolve(root,p)))===h,'native source pin '+p);
 const schoolSHA='c2583744a24489734a4db456c52520f70d14e667f5261092416c089ff4d87099',fireSHA='318318b96b77b1ce661f9d0a415982435fa701848eb8be25c7d94eb8b62702d8';
 check(sha(schoolBytes)===schoolSHA&&sha(fireBytes)===fireSHA,'latest protection raw pin');
 const school=JSON.parse(schoolBytes),fire=JSON.parse(fireBytes),{readArtifact}=await native('development/map-versioning/rebuild/artifact.mjs'),{streetRect,overlaps}=await native('site/city2d-rebuild-block.js');
 const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'},parent=readArtifact(parentRoot,pin);
 const rows={school:school.districts.flatMap(d=>d.components.map(x=>({district:d.district,q:x.q}))),fire:fire.union};check(rows.school.length===1060&&rows.fire.length===118&&fire.qs.length===60,'latest protection count');
 const out={};for(const [kind,entries]of Object.entries(rows)){
  let comparisons=0,strict=0,boundary=0;const districts=[];
  for(const [id,xs]of Object.entries(Object.groupBy(entries,x=>x.district))){const shard=parent.district(id),blocks=shard.places.flatMap(p=>p.blocks.map(b=>streetRect(...b)));let ds=0,db=0,dc=0;
   for(const x of xs){check(Array.isArray(x.q)&&x.q.length===4&&x.q.every(Number.isSafeInteger)&&x.q[2]>0&&x.q[3]>0,'invalid external protection q');const r=streetRect(...x.q);for(const b of blocks){dc++;if(overlaps(r,b))ds++;else if(overlaps(r,b,.0001))db++;}}
   districts.push({district:id,protectedQ:xs.length,comparisons:dc,strict:ds,boundary:db});comparisons+=dc;strict+=ds;boundary+=db;
  }
  check(strict===0,'latest protection intersects signed original block '+kind);out[kind]={q:entries.length,comparisons,strict,boundary,districts};
 }
 return {scope:'latest school/fire proposed geometric q vs all original signed block areas in each source district; not full road route',pin,schoolSHA,fireSHA,...out,sourceOnly:true,actualLandRights:null,mayActivate:false};
}
