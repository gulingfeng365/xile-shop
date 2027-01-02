import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {national,metre,across,deep,coreJ} from '../../../site/city2d-grid.js';
import {mapFormat,bayId} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetX,streetY,streetRect,overlaps,pitch,rowDepth,sideSetback,verge} from '../../../site/city2d-rebuild-block.js';
import {auditBlock,emptyStats} from './placement.mjs';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {designService} from './services.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {airports} from '../../../site/city2d-rebuild-air-airport.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const currentPin=Object.freeze({...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const inputBlobs=Object.freeze({'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'});
const nativeSourcePins=Object.freeze({'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d','site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98','site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942','development/map-versioning/rebuild/services.mjs':'28e462c5083ba250aec043a458f8f233e0bed12d48d3bc45da8324cd3af825d1','development/map-versioning/rebuild/land.mjs':'a5c4bd4e0c46f0daf97f69ecd7d322e654d542f0669365cccc2d5b86708bec21','development/map-versioning/rebuild/placement.mjs':'85ef79dadce6acf9f1fb69059ffcd496e6386a1e6280f3f49e7fffeb2faa8d75','development/map-versioning/rebuild/build.mjs':'48c5e40fd5f16a731ab9c313cd5bed9338b3a6429aa32b348a25963778ab9520','development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'});
const airportSourceHash='ba6161c514390abab3850f49a6947d6ac414872b5bccd18960cd5fddcfce66b9';
const check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const safe={sourceOnly:true,actualLandRights:null,actualOperatingCapacity:null,actualRoadAccess:null,actualFreightRailAccess:null,actualVehiclePath:null,actualNewParkingRights:null,formalWriteAuthorized:false,mayActivate:false};
const cells=([i,j,nx,ny])=>{const out=[];for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)out.push(y*across+x);return out;};
const readExact=(path,h)=>{const b=readFileSync(path);check(sha(b)===h,'exact input mismatch '+path);return JSON.parse(b)};
const readWorld=(root,name)=>{const b=readFileSync(join(root,'design/world',name));if(inputBlobs[name])check(createHash('sha1').update('blob '+b.length).update(Buffer.from([0])).update(b).digest('hex')===inputBlobs[name],'original land pin changed '+name);return JSON.parse(b);};

const halfMetre=12;
function fit(parcel,obstacles,w,h){
 const [x,y,W,H]=parcel,x0=x+halfMetre,y0=y+halfMetre,x1=x+W-halfMetre-w,y1=y+H-halfMetre-h;
 if(x1<x0||y1<y0)return null;
 const obs=obstacles.map(r=>[r[0]-halfMetre,r[1]-halfMetre,r[2]+2*halfMetre,r[3]+2*halfMetre]),xs=[x0,x1],ys=[y0,y1];
 for(const [a,b,c,d] of obs){xs.push(a-w,a+c);ys.push(b-h,b+d);}
 for(const X of xs.filter(v=>v>=x0&&v<=x1).sort((a,b)=>a-b))for(const Y of ys.filter(v=>v>=y0&&v<=y1).sort((a,b)=>a-b)){
  const q=[X,Y,w,h];if(!obs.some(r=>overlaps(q,r,0)))return q;
 }return null;
}
const marker=q=>[q[0]-12,q[1]-12,24,24];
/** Original private-parcel geometry only. A candidate pad is not a roadway, docking door, swept path, loading or operating right. */
export function inspectOriginalFactoryPartialLoading({sourceRoot,parentRoot}){
 check(national&&metre===24,'signed national source required');
 for(const [p,h] of Object.entries(nativeSourcePins))check(sha(readFileSync(join(sourceRoot,p)))===h,'native original source differs '+p);
 const parent=readArtifact(parentRoot,currentPin),districts=[];
 for(const d of parent.manifest.districts){
  const s=parent.district(d.id),rows=[];
  for(const p of s.places)for(const r of p.blocks){
   if(![...r[5],...r[6]].some(c=>s.specs[c>=0?c:s.legacy[-c-1]?.[1]]?.type==='manufacturing-workshop'))continue;
   const b=readBlock(s,p,r);
   for(const l of b.lots.filter(v=>v.spec.type==='manufacturing-workshop')){
    const obs=[...b.lots.flatMap(v=>[v.rect,v.approach,...v.bays,marker(v.point),marker(v.threshold),marker(v.sidewalk)]),...b.roads,...b.walks,...b.crossings,...b.aprons];
    const q=fit(l.parcel,obs,84,288)??fit(l.parcel,obs,288,84),q8=fit(l.parcel,obs,84,192)??fit(l.parcel,obs,192,84),turn=fit(l.parcel,obs,384,384);
    rows.push({factoryId:l.id,settlementId:p.id,originalBlock:r.slice(0,4),originalSerial:r[7],originalParcel:l.parcel,originalFootprint:l.rect,originalDoor:l.point,originalCapacity:l.spec.capacity.amount,originalBayCount:l.bays.length,loading12m:q,loading8m:q8,turn16m:turn,actualVehicleAccess:null,actualServiceDoor:null,actualLandRights:null,actualLoadingRight:null,mayActivate:false});
   }
  }
  districts.push({district:d.id,sourceDigest:d.digest,rows});
 }
 check(districts.length===296&&districts.reduce((n,d)=>n+d.rows.length,0)===14596,'original factories source coverage differs');
 return {sourcePin:parent.pin,scope:'original signed parcel geometry only; no actual loading route or authorization',clearanceMetres:.5,districts,...safe};
}

/** Exact source-only intersection with the previously captured current industrial proposals. */
export function classifyOriginalPartialLoading(partial,previous,shared,schoolCorrection){
 check(sha(JSON.stringify(partial))==='71a2bbf30fcbb3786f6db7c7f19d12e9cfffd04a0586c9d08ba792061d0a06fa'&&sha(JSON.stringify(previous))==='b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396'&&sha(JSON.stringify(shared))==='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5'&&sha(JSON.stringify(schoolCorrection))==='41ec2b57e70e1df4533e10ccec118f41ac13467f159b744fa855e95e1678eabb','exact original and current candidate source evidence required');
 const status=new Map();
 for(const d of previous.districts)for(const v of d.plans)status.set(d.district+'|'+v.factoryId,v.annex?'dedicated':v.state==='existing-joint-institution-candidate-review'?'joint':'unresolved');
 for(const d of schoolCorrection.districts)for(const c of d.corrections.filter(v=>v.kind==='factory'))status.set(d.district+'|'+c.old.factoryId,c.next.annex?'dedicated':'unresolved');
 for(const d of shared.districts)for(const g of d.groups)for(const v of g.members)status.set(d.district+'|'+v.factoryId,'shared');
 const stats={},byDistrict={};
 for(const d of partial.districts)for(const v of d.rows.filter(v=>v.loading12m)){
  const state=status.get(d.district+'|'+v.factoryId);check(state,'unknown original factory identity');stats[state]=(stats[state]??0)+1;
  if(state==='unresolved'||state==='joint')(byDistrict[d.district]??=[]).push({id:v.factoryId,state});
 }
 check(status.size===14596,'national original identity scope differs');
 return {priorFullSHA:sha(JSON.stringify(previous)),sharedFullSHA:sha(JSON.stringify(shared)),all:status.size,stats,byDistrict};
}
