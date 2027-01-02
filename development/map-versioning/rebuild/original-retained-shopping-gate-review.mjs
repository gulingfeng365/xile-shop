// Source-only audit of #2487/#2492 43 XLC original shopping gate assignments.
// Never start game, publish, alter signed maps or create route authority.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {streetRow,national,metre} from '../../../site/city2d-grid.js';
import {retainedWorld,surveyTiles,hydrography,verifyWalkLimit} from './settlement-audit.mjs';
import {passageWalks} from './services-passages.mjs';
import {readArtifact,hash} from './artifact.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ck=(x,m)=>{if(!x)throw Error(m)};
const sourcePins={
  "development/map-versioning/rebuild/shopping.mjs": "fc036f3c01cff038fccbaa0e14f2e8c86ef059e3f3daed8f06bb1854389f7058",
  "development/map-versioning/rebuild/settlement-audit.mjs": "ad92604b6fdb16271898825c60f05bab29a3dea7bc1ba27ae2370ad80716c490",
  "development/map-versioning/rebuild/services-passages.mjs": "ca1b685bb2c91acae1856a4ad9b403c2b05ae28861900ee311cb12ed94980d2e",
  "development/map-versioning/rebuild/artifact.mjs": "0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf",
  "site/city2d-rebuild-district.js": "006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942",
  "site/city2d-rebuild-ground.js": "6cf94755e11e2b43d48f4ec0c2d7746b98f82397c9489f7ba6e5fea1c147025c",
  "site/city2d-rebuild-streets.js": "85e605b4db9e42de889d9ac5dd722231c8597fd95bfc37d60c0bf06951c40e02",
  "site/city2d-rebuild-native.js": "a4650387b77cb15ecc20a2b3134091f6451713ac6e74251d4823252311b14024",
  "site/city2d-region.js": "675a93f5bf0fa0645d7d659301f29ba02ff0bf3e1470baff5b6cfec4c39d7f23",
  "site/city2d-roam.js": "fd45dbdc8ccdd6bc3e6abe0ed7ef6e24c9f5d85b75295fcf3046c170a3ccea6a",
  "site/city2d-grid.js": "0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb",
  "site/city2d-map-contract.js": "b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe"
};
const groupRows=[['l3-s8','27v,27y,29t,29u,29v,29w,29x,29y,29z,2a0,2o3,2qi,2qj,2ql,2tf,2th,2ti,2xk,2xo,2xp'],['l6-s7','101,102,103,18o,18p,18q,18r,18s,1cr,1cs,1ct,1cu,1cv,1cw,1cx,1cy,1nt,1nu,1nv,1nw,1nx,1ny,1nz']];
export function auditOriginalRetainedShoppingGates({parentRoot,candidatePath}={}){
 ck(national&&metre===24&&parentRoot&&candidatePath,'exact national geometry required');
 for(const [file,h] of Object.entries(sourcePins))ck(sha(readFileSync(new URL('../../../'+file,import.meta.url)))===h,'original compiler source pin changed '+file);
 const artifact=readArtifact(parentRoot),id='YD-XL-XLC-YX',old=artifact.district(id),raw=readFileSync(candidatePath),n=JSON.parse(raw);
 ck(artifact.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&artifact.manifest.directory.digest==='a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117'&&artifact.manifest.waterDigest==='335921f0351490b01f432ad2f046cddcc079b4c0998298341d24541334fa2fc2','wrong signed parent');
 ck(sha(readFileSync(join(parentRoot,'districts',id+'.json')))==='6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'&&sha(raw)==='696800e7e99dfa94740cc483439be6ab2a91c1a947822234656aca9a674d587a','wrong exact district bytes');
 ck(same(old.shopping,n.shopping)&&same(old.metro,n.metro)&&same(old.passages,n.passages),'original assigned service altered');
 const water=hydrography(),retained=retainedWorld(artifact),results=[];
 for(const [kind,data] of [['old',old],['candidate',n]]){
  const v=openDistrict(data),g=streetGround(v,surveyTiles(retained)),originalView=openDistrict(old);
  for(const [key,list] of groupRows){
   const line=data.metro.lines.find(l=>l.stations.some(s=>s.id.endsWith(key))),e=line.stations.find(s=>s.id.endsWith(key)),accessM=e.depthM+Math.max(routeMetres(e.access),e.returnAccess?routeMetres(e.returnAccess):0),cap=800-accessM,homes=list.split(',').map(s=>v.locate('xlb-yd-xl-xlc-main-0001-'+s)),lot=v.locate(e.plotId),gate={id:e.id,point:e.point,sidewalk:same(lot?.point,e.point)?lot.sidewalk:e.point,accessM};
   ck(homes.every(h=>h&&same(h.point,originalView.locate(h.id)?.point)&&data.shopping.routes[data.shopping.doors.find(q=>q[0]===h.id)?.[1]]?.[1]===e.id),'original exact home/entrance changed');
   const proof=verifyWalkLimit(g,homes,[gate],{water,exact:true});
   const rows=homes.map(h=>{
    const f=g.walk(h.point,e.point,{limit:6000}),r=g.walk(e.point,h.point,{limit:6000}),paths=[f,r];
    const check=paths.every((p,i)=>p&&same(p.points[0],i?e.point:h.point)&&same(p.points.at(-1),i?h.point:e.point)&&p.distanceM<=cap&&Math.abs(routeMetres(p.points)-p.distanceM)<1e-7&&p.points.every((a,k)=>{
      if(!k)return g.clear(a);const b=p.points[k-1];if(!g.clear(a,b)||!g.clear(b,a))return false;if(!water(a,b))return true;const x=Math.floor((a[0]+b[0])/1680),y=streetRow((a[1]+b[1])/2),t=g.lookup(x,y).tile;return g.bridgeDeck(x,y,a,b)||t?.avenue?.bridge||t?.network?.bridge;
    }));
    return {id:h.id,p:h.point,check,f:f?.distanceM??null,r:r?.distanceM??null,streetIds:[...new Set(paths.flatMap(p=>p?.streets??[]))],digest:check?hash(paths):null};
   });
   const left=homes.filter(h=>!rows.find(r=>r.id===h.id).check),via=passageWalks(g,water,left,[gate],data.passages),diagnostic=left.length?verifyWalkLimit(g,left,[gate],{water,exact:true,radius:1000}):null;
   results.push({kind,key,gate:e.point,cap,verified:proof.recovered.length,unresolved:proof.unresolved,pass:rows.filter(x=>x.check).length,via:[...via],failed:rows.filter(x=>!x.check).map(({id,f,r})=>({id,f,r})),maxM:Math.max(...rows.filter(x=>x.check).map(x=>Math.max(x.f,x.r))),rowHash:hash(rows),compact:rows.map(({id,p,check,f,r,digest})=>({id,p,check,f,r,digest})),diagnosticOnly1000m:diagnostic});
  }
 }
 ck(results.length===4&&results[0].rowHash===results[2].rowHash&&results[1].rowHash===results[3].rowHash&&results[0].pass===19&&results[1].pass===23&&results[2].pass===19&&results[3].pass===23&&results.every(r=>r.via.length===0),'exact prior/candidate route evidence changed');
 return {sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualTravel:null,pin:artifact.pin,water:artifact.manifest.waterDigest,directory:artifact.manifest.directory.digest,sourcePins,recognizedRetainedCompiler:true,exactOriginalRoutesRecovered:42,remainingOriginalOverBudget:1,results};
}
if(import.meta.main)console.log(JSON.stringify(auditOriginalRetainedShoppingGates({parentRoot:process.argv[2],candidatePath:process.argv[3]}),null,2));
