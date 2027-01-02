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
function barrierGuard(shard){
 const list=[];let secondaryExitCount=0;const pt=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
 function addPath(q,id,pad=8){if(Array.isArray(q)&&q.length>1&&q.every(pt))for(let i=1;i<q.length;i++)list.push({id,a:q[i-1],b:q[i],pad});}
 function edge(q,id){if(Array.isArray(q)&&q.length===3&&q.every(Number.isSafeInteger)&&[0,1].includes(q[2]))addPath([[streetX(q[0]),streetY(q[1])],[streetX(q[0]+1-q[2]),streetY(q[1]+q[2])]],id,verge);}
 function rect(q,id){if(Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&q[2]>=0&&q[3]>=0)list.push({id,rect:q});}
 function station(v,id){rect(v.rect,id);addPath(v.access,id);for(const a of v.anchors??[])addPath(a.path,id);
  if(v.exits!=null)check(Array.isArray(v.exits),'malformed signed secondary exits '+id);
  for(const [i,e] of (v.exits??[]).entries()){
   const path=id+'/exits/'+i;check(Array.isArray(e?.rect)&&e.rect.length===4&&e.rect.every(Number.isFinite)&&e.rect[2]>0&&e.rect[3]>0&&pt(e.point)&&pt(e.shaft)&&Array.isArray(e.access)&&e.access.length>=2&&e.access.every(pt),'malformed signed secondary exit '+path);
   secondaryExitCount++;rect(e.rect,path+'/rect');rect([e.point[0]-8,e.point[1]-8,16,16],path+'/point');rect([e.shaft[0]-8,e.shaft[1]-8,16,16],path+'/shaft');addPath([e.point,e.shaft],path+'/surfaceApproach');addPath(e.access,path+'/access');
  }
 }
 for(const [i,q] of (shard.footways?.roads??[]).entries())edge(q,'footways/roads/'+i);
 for(const [i,q] of (shard.footways?.bridges??[]).entries())edge(q.edge,'footways/bridges/'+i);
 for(const [i,q] of (shard.metro?.links??[]).entries())edge(q,'metro/links/'+i);
 for(const [i,q] of (shard.passages??[]).entries())for(const v of q.ends??[]){rect(v.rect,'passages/'+i);if(pt(v.point)&&pt(v.shaft))addPath([v.point,v.shaft],'passages/'+i);}
 for(const [i,v] of (shard.metro?.terminals??[]).entries())station(v,'metro/terminals/'+i);
 for(const [i,v] of (shard.metro?.lines??[]).entries())for(const [k,a] of (v.stations??[]).entries())station(a,'metro/lines/'+i+'/stations/'+k);
 for(const [i,v] of (shard.metro?.city?.stations??[]).entries())station(v,'metro/city/stations/'+i);
 const hit=(q,rows)=>rows.find(v=>v.rect?overlaps(q,v.rect,.0001):touches(v.a,v.b,q[0]-v.pad,q[1]-v.pad,q[0]+q[2]+v.pad,q[1]+q[3]+v.pad))?.id??null;
 const secondary=list.filter(v=>v.id.includes('/exits/'));return {secondaryExitCount,hit:q=>hit(q,list),secondaryHit:q=>hit(q,secondary)};
}
async function airportReserves(root,sourceText){
 check(sha(sourceText)===airportSourceHash,'exact #2444 airport design source required');
 const src=sourceText.replace(/from '\.\/([^']+)'/g,(_,f)=>'from '+JSON.stringify(pathToFileURL(join(root,'site',f)).href));
 const {remoteAirportCampusCandidate}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const out=airports.map(s=>{
   const c=remoteAirportCampusCandidate(s.id);check(c?.mayActivate===false&&eq(c.sourcePin,currentPin),'airport candidate source differs');
   return {id:s.id,fieldDistrict:s.fieldDistrict,planningEnvelope:c.planningEnvelope,footprint:c.terminal.footprint,plaza:c.landside.plaza,street:c.landside.localStreet,portalShaft:c.landside.portalShaft,sideParking:c.futureSideReservations.publicTransportAndParking,sideService:c.futureSideReservations.serviceAndLogistics};
 });
 check(out.length===20&&new Set(out.map(x=>x.id)).size===20,'airport source coverage');return out;
}
function actualExitGeometry(shard){
 const out=[];
 function station(s){
  for(const e of s.exits??[]){
   check(Array.isArray(e.rect)&&e.rect.length===4&&e.rect.every(Number.isFinite)&&e.rect[2]>0&&e.rect[3]>0&&Array.isArray(e.point)&&Array.isArray(e.shaft)&&Array.isArray(e.access),'invalid signed exit');
   out.push({rect:e.rect,point:e.point,shaft:e.shaft,access:e.access});
  }
 }
 for(const s of shard.metro?.terminals??[])station(s);
 for(const l of shard.metro?.lines??[])for(const s of l.stations??[])station(s);
 for(const s of shard.metro?.city?.stations??[])station(s);return out;
}
function globalExitHit(e,r){
 const p=q=>q[0]>=r[0]-8&&q[0]<=r[0]+r[2]+8&&q[1]>=r[1]-8&&q[1]<=r[1]+r[3]+8;
 const seg=(a,b)=>touches(a,b,r[0]-8,r[1]-8,r[0]+r[2]+8,r[1]+r[3]+8);
 return overlaps(r,e.rect,.0001)||p(e.point)||p(e.shaft)||seg(e.point,e.shaft)||e.access.some((x,i)=>i>0&&seg(e.access[i-1],x));
}

// Exact 21 unsigned geometric reservations projected from #2463 source report
// SHA 187ec26b23f41ba575fa8de61d923efa421507826380c35b706e478a87f851dd.
const stationReservations=Object.freeze([{"district":"YD-BC-04-D01","q":[17542,9081,3,2]},{"district":"YD-CG-04-D01","q":[17376,3286,2,4]},{"district":"YD-CG-05-D01","q":[15296,4592,3,2]},{"district":"YD-CG-05-D01","q":[15303,4665,3,2]},{"district":"YD-FY-03-D01","q":[13236,16084,2,4]},{"district":"YD-HT-03-D01","q":[9562,2698,2,4]},{"district":"YD-HT-05-D01","q":[7930,3403,3,2]},{"district":"YD-JC-04-D01","q":[19302,16903,2,4]},{"district":"YD-JC-05-D01","q":[17358,18964,2,4]},{"district":"YD-JH-03-D01","q":[15638,10927,3,2]},{"district":"YD-JH-05-D01","q":[13269,13425,3,2]},{"district":"YD-QL-01-D01","q":[4900,7673,2,4]},{"district":"YD-XL-04-D01","q":[7973,12687,2,4]},{"district":"YD-XL-05-D04","q":[9519,13139,3,2]},{"district":"YD-XL2-02-D01","q":[5715,15650,2,4]},{"district":"YD-YJ-02-D01","q":[3952,3676,3,2]},{"district":"YD-YJ-02-D01","q":[3962,3686,2,4]},{"district":"YD-YJ-02-D01","q":[3968,3752,2,4]},{"district":"YD-YJ-04-D01","q":[1201,4249,3,2]},{"district":"YD-YL-01-D01","q":[10294,6792,2,4]},{"district":"YD-YL-02-D01","q":[8632,5829,3,2]}]);
const apronW=16*metre,apronL=28*metre, loadingW=3.5*metre,loadingL=12*metre,turn=16*metre;
const freightReservations=Object.freeze([{"district":"YD-BC-01-D01","q":[16784,7519,2,2]},{"district":"YD-BC-02-D01","q":[15077,6800,2,2]},{"district":"YD-BC-03-D01","q":[18339,6277,1,2]},{"district":"YD-BC-04-D01","q":[17585,9120,2,2]},{"district":"YD-CG-01-D01","q":[14304,3117,2,2]},{"district":"YD-CG-02-D01","q":[12733,2828,1,2]},{"district":"YD-CG-03-D01","q":[15887,2717,2,2]},{"district":"YD-CG-04-D01","q":[17342,3300,1,2]},{"district":"YD-CG-05-D01","q":[15290,4591,2,2]},{"district":"YD-CG-06-D01","q":[12896,4541,1,2]},{"district":"YD-FY-01-D01","q":[12082,17818,1,2]},{"district":"YD-FY-02-D01","q":[10947,15967,2,2]},{"district":"YD-FY-03-D01","q":[13247,16120,1,2]},{"district":"YD-FY-04-D01","q":[13665,19131,2,2]},{"district":"YD-FY-05-D01","q":[10317,18359,1,2]},{"district":"YD-HT-01-D01","q":[8091,1516,2,2]},{"district":"YD-HT-02-D01","q":[6586,1874,1,2]},{"district":"YD-HT-03-D01","q":[9536,2663,1,2]},{"district":"YD-HT-04-D01","q":[5765,3294,2,2]},{"district":"YD-HT-05-D01","q":[8003,3456,2,2]},{"district":"YD-HT-06-D01","q":[9212,3984,1,2]},{"district":"YD-JC-01-D01","q":[17308,17064,1,2]},{"district":"YD-JC-02-D01","q":[16217,15505,1,2]},{"district":"YD-JC-03-D01","q":[18567,15257,1,2]},{"district":"YD-JC-04-D01","q":[19372,16864,2,2]},{"district":"YD-JC-05-D01","q":[17385,18927,1,2]},{"district":"YD-JC-06-D01","q":[15876,18561,1,2]},{"district":"YD-JH-01-D01","q":[14233,11906,2,2]},{"district":"YD-JH-02-D01","q":[12948,11024,1,2]},{"district":"YD-JH-03-D01","q":[15704,10962,1,2]},{"district":"YD-JH-04-D01","q":[15393,13470,1,2]},{"district":"YD-JH-05-D01","q":[13268,13419,2,2]},{"district":"YD-QL-01-D01","q":[4912,7739,2,2]},{"district":"YD-QL-02-D01","q":[3499,6580,2,2]},{"district":"YD-QL-03-D01","q":[6238,6827,1,2]},{"district":"YD-QL-04-D01","q":[5841,8905,2,2]},{"district":"YD-QL-05-D01","q":[3223,8602,1,2]},{"district":"YD-SY-01-D01","q":[4396,12574,2,2]},{"district":"YD-SY-02-D01","q":[3027,11342,1,2]},{"district":"YD-SY-03-D01","q":[5998,11648,2,2]},{"district":"YD-SY-04-D01","q":[5386,14016,1,2]},{"district":"YD-SY-05-D01","q":[3385,13769,2,2]},{"district":"YD-XL-02-D01","q":[10581,10642,2,2]},{"district":"YD-XL-03-D01","q":[8382,10889,2,2]},{"district":"YD-XL-04-D01","q":[7949,12689,1,2]},{"district":"YD-XL-05-D01","q":[9988,13127,1,2]},{"district":"YD-XL-06-D01","q":[11364,12491,1,2]},{"district":"YD-XL-XLC-YX","q":[9467,11590,2,2]},{"district":"YD-XL2-01-D01","q":[7134,15994,1,2]},{"district":"YD-XL2-02-D01","q":[5751,15599,1,2]},{"district":"YD-XL2-03-D01","q":[8087,14770,2,2]},{"district":"YD-XL2-04-D01","q":[8722,17213,1,2]},{"district":"YD-XL2-05-D01","q":[6723,16748,1,2]},{"district":"YD-YJ-01-D01","q":[2479,4362,1,2]},{"district":"YD-YJ-02-D01","q":[3952,3692,1,2]},{"district":"YD-YJ-03-D01","q":[1525,5691,1,2]},{"district":"YD-YJ-04-D01","q":[1253,4284,2,2]},{"district":"YD-YJ-05-D01","q":[4163,2525,1,2]},{"district":"YD-YL-01-D01","q":[10303,6834,1,2]},{"district":"YD-YL-02-D01","q":[8567,5768,1,2]},{"district":"YD-YL-03-D01","q":[11830,5849,2,2]},{"district":"YD-YL-04-D01","q":[11300,8297,2,2]},{"district":"YD-YL-05-D01","q":[8713,7899,2,2]}]);
// Exact #2465 63 reservation projection from plan raw SHA 5c898b49cd528c16bd7ddb966e566cce28fbbadd034cbe658bb9a2e9e7422749.
const invSHA='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e',schoolSHA='46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',jointSHA='f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4';
const edgeKey=(i,j,axis)=>i+':'+j+':'+axis;
function boundaryEdges(r){
 const [i,j,w,h]=r,edges=[];for(let x=i;x<i+w;x++)edges.push([x,j,0],[x,j+h,0]);for(let y=j;y<j+h;y++)edges.push([i,y,1],[i+w,y,1]);return edges;
}
function apronGeometry(q,edge){
 const [x,y,w,h]=streetRect(...q),margin=sideSetback,inner=[x+margin,y+margin,w-margin*2,h-margin*2];
 // A conservative planar 16x28m union, divided into a 16x16m turning
 // reserve and 3.5x12m loading lane; not actual vehicle swept path.
 const vertical=edge[2]===1;
 const [W,H]=vertical?[apronL,apronW]:[apronW,apronL];
 if(inner[2]<W||inner[3]<H)return null;
 const p=[inner[0]+(inner[2]-W)/2,inner[1]+(inner[3]-H)/2,W,H];
 const t=[p[0],p[1],turn,turn],l=vertical?[p[0]+turn,p[1],loadingL,loadingW]:[p[0],p[1]+turn,loadingW,loadingL];
 check(!overlaps(t,l,0),'loading overlaps turning reserve');
 return {reservedEnvelope:p,turningReserve:t,loadingLane:l,roadVergePreserved:margin};
}


import {gunzipSync} from 'node:zlib';

const exactRailHelperSHA='a501d053cc29140a1a9889555016742ee62c9f43e8d9fe27fb58c5f897896d11',factoryProjectionSHA='c5ffa494cc3b826ff5478f81fe20823ed044180764c0e8890ae87a983daf9cb2',freightProjectionSHA='9a09d684e025df5291f45c13c3f1a555e0642f3ac79a42ee33be284ddd8630e0',currentFactoryRawSHA='ccb4cea7a89f849ed5e3e0dcd49fc17bff5180f9ca33e774b829cbb391eeec0a',currentFreightRawSHA='07e3a56145e819ea562119006a82b7037df3bd7feaffeb1bd47d45964752c6f3';
async function originalStrongRailBarrier(sourceRoot,airportSourceText,strongRailSourceText,parent,windows){
 check(sha(strongRailSourceText)===exactRailHelperSHA&&sha(airportSourceText)===airportSourceHash,'exact original V7 rail/airport native source required');
 const rootURL=pathToFileURL(join(sourceRoot,'development/map-versioning/rebuild/station-protected-institution-site-review.mjs')).href;
 const airSource=airportSourceText.replace(/from '\.\/([^']+)'/g,(_,f)=>'from '+JSON.stringify(pathToFileURL(join(sourceRoot,'site',f)).href));
 const airURL='data:text/javascript;base64,'+Buffer.from(airSource).toString('base64');
 const shifted=strongRailSourceText.replace("const root=fileURLToPath(new URL('../../../',import.meta.url));","const root="+JSON.stringify(sourceRoot)+";").replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(p.endsWith('city2d-rebuild-air-campus-candidate.js')?airURL:new URL(p,rootURL).href));
 const {sourceGeometryBlobs,barrierIndex}=await import('data:text/javascript;base64,'+Buffer.from(shifted).toString('base64'));
 for(const [p,blob] of Object.entries(sourceGeometryBlobs)){
  const b=p==='site/city2d-rebuild-air-campus-candidate.js'?Buffer.from(airportSourceText):readFileSync(join(sourceRoot,p));
  check(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')===blob,'exact V7 native geometry source differs '+p);
 }
 return barrierIndex(parent,windows,new Set(),new Set());
}

/** Read-only strong whole source projection audit. No actual 3-D collision claim. */
export async function inspectCurrentIndustrialRailProjection({sourceRoot,parentRoot,airportSourceText,strongRailSourceText,factoryProjection,freightProjection}={}){
 check(national&&metre===24&&sha(JSON.stringify(factoryProjection))===factoryProjectionSHA&&sha(JSON.stringify(freightProjection))===freightProjectionSHA,'exact current industrial candidate projections required');
 const parent=readArtifact(parentRoot,currentPin),all=[...factoryProjection.flatMap(([district,qs])=>qs.map(q=>({district,q,kind:'factory'}))),...freightProjection.map(v=>({...v,kind:'freight'}))];check(all.length===7212&&freightProjection.length===63,'current candidate scope differs');
 const windows=new Map();for(const a of all){const r=streetRect(...a.q),k=Math.floor(r[0]/24000)+':'+Math.floor(r[1]/24000),old=windows.get(k);
  if(!old)windows.set(k,r.slice());else{const x=Math.min(old[0],r[0]),y=Math.min(old[1],r[1]),right=Math.max(old[0]+old[2],r[0]+r[2]),bottom=Math.max(old[1]+old[3],r[1]+r[3]);windows.set(k,[x,y,right-x,bottom-y]);}}
 const rail=await originalStrongRailBarrier(sourceRoot,airportSourceText,strongRailSourceText,parent,[...windows.values()]);
 const contacts=[];
 for(const a of all){
  const rect=streetRect(...a.q),inner=[rect[0]+sideSetback,rect[1]+sideSetback,rect[2]-2*sideSetback,rect[3]-2*sideSetback];
  const full=rail.hit(rect);if(!full)continue;
  const innerContact=rail.hit(inner),exactApronContact=a.actualCandidateEnvelope?rail.hit(a.actualCandidateEnvelope):null;
  contacts.push({...a,full,inner:innerContact??null,exactFreightApronContact:exactApronContact??null,state:innerContact?'inner-projected-contact-owner-review-required':'boundary-only-projected-contact-owner-review-required',firstLocatorOnly:true,actualThreeDimensionalCollision:null,actualApproval:null,mayActivate:false});
 }
 return {sourcePin:parent.pin,currentFactoryRawSHA,currentFreightRawSHA,screened:all.length,factoryCount:7149,freightCount:63,nearbyOriginalGeometry:rail.localScreenedShapes,windowCount:windows.size,contacts,sourceOnly:true,actualThreeDimensionalCollision:null,actualConstructionApproval:null,mayActivate:false};
}
