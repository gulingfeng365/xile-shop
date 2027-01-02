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


const fiveStationReservations=Object.freeze([{"district":"YD-BC-01-D01","q":[16776,7517,3,2]},{"district":"YD-CG-01-D01","q":[14357,3185,2,4]},{"district":"YD-HT-01-D01","q":[8035,1486,2,4]},{"district":"YD-XL-XLC-YX","q":[9336,11649,3,2]},{"district":"YD-XL-XLC-YX","q":[9335,11619,3,2]},{"district":"YD-XL-XLC-YX","q":[9338,11619,3,2]},{"district":"YD-XL-XLC-YX","q":[9341,11619,3,2]},{"district":"YD-XL2-01-D01","q":[7116,16033,3,2]},{"district":"YD-XL2-01-D01","q":[7121,15992,3,2]},{"district":"YD-XL2-01-D01","q":[7107,16036,3,2]},{"district":"YD-XL2-01-D01","q":[7119,16015,1,2]}]);
// Exact 6 confirmed candidates from #eight-city station source SHA127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09; remaining 2 unresolved.
const additionalStationReservations=Object.freeze([{"district":"YD-FY-01-D01","q":[12074,17744,2,4]},{"district":"YD-FY-01-D01","q":[12124,17784,2,4]},{"district":"YD-FY-01-D01","q":[12124,17798,2,4]},{"district":"YD-XL-XLC-YX","q":[9395,11556,3,2]},{"district":"YD-XL-XLC-YX","q":[9397,11640,3,2]},{"district":"YD-XL-XLC-YX","q":[9403,11634,3,2]}]);
const additionalSchoolReservations=Object.freeze([{"district":"YD-BC-04-D02","q":[18120,11537,3,2]},{"district":"YD-BC-04-D02","q":[18115,11544,2,3]},{"district":"YD-BC-04-D02","q":[18116,11551,3,2]},{"district":"YD-BC-04-D02","q":[18115,11547,2,2]},{"district":"YD-XL-06-D02","q":[11429,13210,2,3]},{"district":"YD-XL-06-D02","q":[11426,13210,3,2]},{"district":"YD-XL-06-D02","q":[11428,13213,3,2]},{"district":"YD-XL-06-D02","q":[11431,13213,2,2]},{"district":"YD-XL-XLC-DH","q":[8836,12358,2,2]},{"district":"YD-XL-XLC-DH","q":[8835,12360,3,2]},{"district":"YD-XL-XLC-DH","q":[8830,12354,3,2]},{"district":"YD-XL-XLC-DH","q":[8829,12352,3,2]},{"district":"YD-YJ-04-D03","q":[1681,3143,2,3]},{"district":"YD-YJ-04-D03","q":[1683,3152,2,3]},{"district":"YD-YJ-04-D03","q":[1681,3155,2,3]},{"district":"YD-YJ-04-D03","q":[1679,3141,2,2]},{"district":"YD-JH-05-D02","q":[12440,13460,2,3]},{"district":"YD-JH-05-D02","q":[12439,13456,3,2]},{"district":"YD-JH-05-D02","q":[12439,13458,3,2]},{"district":"YD-JH-05-D02","q":[12440,13463,2,2]},{"district":"YD-JH-05-D02","q":[12443,13467,2,2]},{"district":"YD-JH-05-D02","q":[12445,13469,3,2]},{"district":"YD-JH-05-D02","q":[12442,13469,3,2]},{"district":"YD-JH-05-D02","q":[12451,13461,2,3]},{"district":"YD-BC-04-D03","q":[17794,11042,3,2]},{"district":"YD-BC-04-D03","q":[17788,11038,2,3]},{"district":"YD-BC-04-D03","q":[17788,11044,2,3]},{"district":"YD-BC-04-D03","q":[17796,11038,2,2]},{"district":"YD-FY-05-D03","q":[9318,18527,3,2]},{"district":"YD-FY-05-D03","q":[9316,18525,3,2]},{"district":"YD-FY-05-D03","q":[9328,18520,2,3]},{"district":"YD-FY-05-D03","q":[9314,18520,2,2]},{"district":"YD-QL-05-D03","q":[4062,9286,2,3]},{"district":"YD-QL-05-D03","q":[4061,9289,3,2]},{"district":"YD-QL-05-D03","q":[4065,9289,3,2]},{"district":"YD-QL-05-D03","q":[4066,9281,2,2]},{"district":"YD-SY-01-D03","q":[4936,12636,3,2]},{"district":"YD-SY-01-D03","q":[4942,12619,3,2]},{"district":"YD-SY-01-D03","q":[4938,12639,3,2]},{"district":"YD-SY-01-D03","q":[4945,12619,2,2]},{"district":"YD-XL2-05-D03","q":[5635,17324,2,2]},{"district":"YD-XL2-05-D03","q":[5632,17318,3,2]},{"district":"YD-XL2-05-D03","q":[5631,17328,3,2]},{"district":"YD-XL2-05-D03","q":[5630,17319,2,3]},{"district":"YD-YJ-03-D04","q":[1691,7763,2,3]},{"district":"YD-YJ-03-D04","q":[1693,7763,2,3]},{"district":"YD-YJ-03-D04","q":[1693,7766,2,3]},{"district":"YD-YJ-03-D04","q":[1685,7761,2,2]},{"district":"YD-YJ-03-D04","q":[1680,7763,2,3]},{"district":"YD-YJ-03-D04","q":[1682,7763,2,3]},{"district":"YD-YJ-03-D04","q":[1686,7773,3,2]},{"district":"YD-YJ-03-D04","q":[1682,7778,2,2]},{"district":"YD-CG-05-D04","q":[14597,4587,3,2]},{"district":"YD-CG-05-D04","q":[14592,4589,2,3]},{"district":"YD-CG-05-D04","q":[14592,4592,2,3]},{"district":"YD-CG-05-D04","q":[14600,4595,2,2]},{"district":"YD-FY-05-D04","q":[10665,19236,2,3]},{"district":"YD-FY-05-D04","q":[10654,19236,2,3]},{"district":"YD-FY-05-D04","q":[10654,19244,2,3]},{"district":"YD-FY-05-D04","q":[10654,19241,2,2]},{"district":"YD-JC-05-D04","q":[18632,19254,2,3]},{"district":"YD-JC-05-D04","q":[18636,19248,2,3]},{"district":"YD-JC-05-D04","q":[18636,19245,2,3]},{"district":"YD-JC-05-D04","q":[18626,19245,2,2]},{"district":"YD-YL-05-D02","q":[9766,8868,2,3]},{"district":"YD-YL-05-D02","q":[9774,8868,2,3]},{"district":"YD-YL-05-D02","q":[9765,8871,3,2]},{"district":"YD-YL-05-D02","q":[9764,8868,2,2]},{"district":"YD-YL-05-D02","q":[9776,8858,2,3]},{"district":"YD-YL-05-D02","q":[9774,8856,2,3]},{"district":"YD-YL-05-D02","q":[9769,8854,3,2]},{"district":"YD-YL-05-D02","q":[9776,8865,2,2]},{"district":"YD-CG-06-D03","q":[13531,4498,3,2]},{"district":"YD-CG-06-D03","q":[13541,4486,2,3]},{"district":"YD-CG-06-D03","q":[13543,4487,2,3]},{"district":"YD-CG-06-D03","q":[13539,4495,2,2]},{"district":"YD-CG-06-D03","q":[13526,4490,3,2]},{"district":"YD-CG-06-D03","q":[13525,4492,2,3]},{"district":"YD-CG-06-D03","q":[13528,4498,3,2]},{"district":"YD-CG-06-D03","q":[13529,4490,2,2]},{"district":"YD-YJ-05-D01","q":[4198,2515,2,4]},{"district":"YD-YJ-05-D01","q":[4198,2519,2,3]},{"district":"YD-YJ-05-D01","q":[4198,2522,2,3]},{"district":"YD-YJ-05-D01","q":[4194,2517,2,2]},{"district":"YD-YJ-05-D01","q":[4198,2527,2,4]},{"district":"YD-YJ-05-D01","q":[4190,2529,2,2]},{"district":"YD-YJ-05-D01","q":[4198,2531,2,3]},{"district":"YD-YJ-05-D01","q":[4198,2539,2,3]},{"district":"YD-YJ-05-D01","q":[4162,2526,2,3]},{"district":"YD-YJ-05-D01","q":[4161,2529,3,2]},{"district":"YD-YJ-05-D01","q":[4166,2525,2,2]},{"district":"YD-YJ-05-D01","q":[4171,2527,2,2]},{"district":"YD-HT-01-D05","q":[8068,2286,2,3]},{"district":"YD-HT-01-D05","q":[8068,2283,2,3]},{"district":"YD-HT-01-D05","q":[8072,2283,2,3]},{"district":"YD-HT-01-D05","q":[8072,2286,2,2]},{"district":"YD-FY-05-D01","q":[10348,18353,2,4]},{"district":"YD-FY-05-D01","q":[10352,18358,2,3]},{"district":"YD-FY-05-D01","q":[10352,18347,2,3]},{"district":"YD-FY-05-D01","q":[10360,18355,2,2]},{"district":"YD-FY-05-D01","q":[10373,18353,2,2]},{"district":"YD-FY-05-D01","q":[10376,18356,2,3]},{"district":"YD-FY-05-D01","q":[10372,18347,2,3]},{"district":"YD-FY-05-D01","q":[10376,18346,2,4]},{"district":"YD-FY-05-D01","q":[10328,18354,2,3]},{"district":"YD-FY-05-D01","q":[10324,18353,3,2]},{"district":"YD-FY-05-D01","q":[10328,18359,2,2]},{"district":"YD-FY-05-D01","q":[10324,18355,2,2]},{"district":"YD-CG-06-D01","q":[12919,4542,2,3]},{"district":"YD-CG-06-D01","q":[12920,4539,2,3]},{"district":"YD-CG-06-D01","q":[12916,4541,2,2]},{"district":"YD-CG-06-D01","q":[12921,4544,2,2]},{"district":"YD-CG-06-D01","q":[12895,4570,2,4]},{"district":"YD-CG-06-D01","q":[12891,4564,2,2]},{"district":"YD-CG-06-D01","q":[12889,4558,3,2]},{"district":"YD-CG-06-D01","q":[12893,4558,3,2]},{"district":"YD-CG-06-D01","q":[12923,4542,2,4]},{"district":"YD-CG-06-D01","q":[12916,4539,2,2]},{"district":"YD-CG-06-D01","q":[12911,4548,2,3]},{"district":"YD-CG-06-D01","q":[12907,4550,3,2]},{"district":"YD-CG-06-D01","q":[12943,4548,2,4]},{"district":"YD-CG-06-D01","q":[12941,4540,2,3]},{"district":"YD-CG-06-D01","q":[12935,4550,3,2]},{"district":"YD-CG-06-D01","q":[12937,4541,2,2]},{"district":"YD-CG-06-D01","q":[12919,4548,2,4]},{"district":"YD-CG-06-D01","q":[12913,4550,3,2]},{"district":"YD-CG-06-D01","q":[12916,4534,2,3]},{"district":"YD-CG-06-D01","q":[12916,4550,2,2]},{"district":"YD-SY-05-D01","q":[3359,13729,2,2]},{"district":"YD-SY-05-D01","q":[3370,13733,2,3]},{"district":"YD-SY-05-D01","q":[3363,13727,2,3]},{"district":"YD-SY-05-D01","q":[3372,13733,2,3]},{"district":"YD-SY-05-D01","q":[3336,13757,3,2]},{"district":"YD-SY-05-D01","q":[3336,13761,3,2]},{"district":"YD-SY-05-D01","q":[3339,13755,2,2]},{"district":"YD-SY-05-D01","q":[3341,13757,2,2]},{"district":"YD-XL2-04-D01","q":[8753,17227,2,4]},{"district":"YD-XL2-04-D01","q":[8753,17232,2,3]},{"district":"YD-XL2-04-D01","q":[8753,17221,2,3]},{"district":"YD-XL2-04-D01","q":[8761,17233,2,2]},{"district":"YD-YL-05-D01","q":[8753,7875,2,4]},{"district":"YD-YL-05-D01","q":[8753,7867,2,3]},{"district":"YD-YL-05-D01","q":[8761,7874,2,3]},{"district":"YD-YL-05-D01","q":[8753,7872,2,2]},{"district":"YD-YL-05-D01","q":[8749,7875,2,3]},{"district":"YD-YL-05-D01","q":[8746,7877,3,2]},{"district":"YD-YL-05-D01","q":[8741,7877,3,2]},{"district":"YD-YL-05-D01","q":[8749,7872,2,2]},{"district":"YD-YL-05-D01","q":[8777,7875,2,4]},{"district":"YD-YL-05-D01","q":[8779,7869,2,3]},{"district":"YD-YL-05-D01","q":[8774,7867,2,3]},{"district":"YD-YL-05-D01","q":[8775,7877,2,2]},{"district":"YD-YL-05-D01","q":[8770,7866,2,4]},{"district":"YD-YL-05-D01","q":[8777,7879,2,3]},{"district":"YD-YL-05-D01","q":[8770,7877,3,2]},{"district":"YD-YL-05-D01","q":[8769,7874,2,2]},{"district":"YD-HT-06-D01","q":[9200,3998,2,4]},{"district":"YD-HT-06-D01","q":[9199,4003,3,2]},{"district":"YD-HT-06-D01","q":[9200,4011,3,2]},{"district":"YD-HT-06-D01","q":[9198,3999,2,2]},{"district":"YD-HT-06-D01","q":[9246,3976,2,4]},{"district":"YD-HT-06-D01","q":[9252,3984,2,2]},{"district":"YD-HT-06-D01","q":[9250,3977,2,3]},{"district":"YD-HT-06-D01","q":[9244,3984,2,3]},{"district":"YD-HT-06-D01","q":[9228,3985,2,3]},{"district":"YD-HT-06-D01","q":[9228,3979,2,3]},{"district":"YD-HT-06-D01","q":[9224,3985,2,2]},{"district":"YD-HT-06-D01","q":[9225,3978,2,2]},{"district":"YD-HT-06-D01","q":[9218,3976,2,3]},{"district":"YD-HT-06-D01","q":[9208,3976,2,3]},{"district":"YD-HT-06-D01","q":[9208,3971,2,3]},{"district":"YD-HT-06-D01","q":[9217,3974,2,2]},{"district":"YD-HT-06-D01","q":[9232,3978,2,4]},{"district":"YD-HT-06-D01","q":[9229,3976,2,3]},{"district":"YD-HT-06-D01","q":[9232,3990,2,3]},{"district":"YD-HT-06-D01","q":[9232,3984,2,2]},{"district":"YD-HT-06-D01","q":[9246,3970,2,4]},{"district":"YD-HT-06-D01","q":[9245,3991,3,2]},{"district":"YD-HT-06-D01","q":[9250,3971,2,3]},{"district":"YD-HT-06-D01","q":[9252,3986,2,2]},{"district":"YD-QL-05-D01","q":[3229,8609,2,2]},{"district":"YD-QL-05-D01","q":[3237,8597,2,4]},{"district":"YD-QL-05-D01","q":[3237,8601,2,3]},{"district":"YD-QL-05-D01","q":[3225,8608,2,3]},{"district":"YD-QL-05-D01","q":[3254,8600,2,4]},{"district":"YD-QL-05-D01","q":[3249,8608,2,2]},{"district":"YD-QL-05-D01","q":[3248,8611,3,2]},{"district":"YD-QL-05-D01","q":[3251,8611,3,2]},{"district":"YD-QL-05-D01","q":[3197,8624,2,4]},{"district":"YD-QL-05-D01","q":[3197,8631,3,2]},{"district":"YD-QL-05-D01","q":[3197,8633,2,3]},{"district":"YD-QL-05-D01","q":[3192,8628,2,2]},{"district":"YD-QL-05-D01","q":[3201,8619,2,4]},{"district":"YD-QL-05-D01","q":[3200,8631,3,2]},{"district":"YD-QL-05-D01","q":[3203,8631,3,2]},{"district":"YD-QL-05-D01","q":[3201,8626,2,2]},{"district":"YD-XL-06-D01","q":[11370,12480,2,3]},{"district":"YD-XL-06-D01","q":[11370,12483,2,3]},{"district":"YD-XL-06-D01","q":[11370,12488,2,3]},{"district":"YD-XL-06-D01","q":[11370,12486,2,2]}]);
const additionalAirportBoxes=Object.freeze([[3880500,5388681.600000001,2880,1248],[3883408,5389240,72,72],[14349681.6,12044145.6,2880,1248],[14352848,12044736,72,72]]);
const currentFreightReservations=freightReservations.map(v=>v.district==='YD-YJ-05-D01'&&JSON.stringify(v.q)==='[4163,2525,1,2]'?{district:v.district,q:[4163,2521,1,2]}:v);
const railRepairSHA='776475d4fffea9b06ab2ebe6bd2efb119a2d70f4ffcbc1341beeb91c982f1946',schoolCorrectionSHA='41ec2b57e70e1df4533e10ccec118f41ac13467f159b744fa855e95e1678eabb';
const previousFullSHA='b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396';
/** Continue only after authenticating the exact prior full source output. */
export async function inspectSharedIndustryAnnexes({sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText,previousFullResult,railRepair,schoolCorrection,districtIds=null}={}){
 check(sha(JSON.stringify(previousFullResult))===previousFullSHA,'prior full factory geometry evidence differs');
 check(sha(JSON.stringify(railRepair))===railRepairSHA&&sha(JSON.stringify(schoolCorrection))===schoolCorrectionSHA,'exact prior priority corrections differ');
 const revisedDistricts=previousFullResult.districts.map(prior=>{
  if(prior.district==='YD-XL2-01-D01'){
   check(sha(JSON.stringify(prior))===railRepair.priorDistrictSHA,'exact rail repair original district differs');
   const next={...prior,plans:prior.plans.map(v=>eq(v,railRepair.old)?railRepair.next:v)};
   check(sha(JSON.stringify(next))===railRepair.revisedDistrictSHA,'exact rail repair replay differs');return next;
  }
  const d=schoolCorrection.districts.find(v=>v.district===prior.district);if(!d)return prior;
  check(sha(JSON.stringify(prior))===d.priorDistrictSHA,'exact school repair original district differs');const changes=d.corrections.filter(v=>v.kind==='factory');
  const next={...prior,plans:prior.plans.map(v=>changes.find(c=>eq(c.old,v))?.next??v)};
  check(sha(JSON.stringify(next))===d.revisedDistrictSHA,'exact school repair replay differs');return next;
 });
 check(national&&metre===24,'signed national source required');
 for(const [p,h] of Object.entries(nativeSourcePins))check(sha(readFileSync(join(sourceRoot,p)))===h,'native original source differs '+p);
 const parent=readArtifact(parentRoot,currentPin),m=parent.manifest,inv=readExact(join(supplementRoot,'draft-inventory.json'),invSHA),school=readExact(schoolReport,schoolSHA),joint=readExact(jointReport,jointSHA);
 check(eq(previousFullResult.sourcePin,parent.pin)&&eq(inv.parentPin,parent.pin)&&eq(school.pin,parent.pin)&&eq(joint.pin,parent.pin)&&inv.counts.totalInstitutions===613&&inv.rows.length===296&&inv.counts.changedDistricts===293,'signed source candidate inventory differs');
 const air=await airportReserves(sourceRoot,airportSourceText),allExits=[];
 const {base}=nationalIndex(),regions=readWorld(sourceRoot,'regions.json'),hydro=readWorld(sourceRoot,'hydrology.json'),transport=readWorld(sourceRoot,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original national source differs');
 const footprints=Object.groupBy(readWorld(sourceRoot,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(readWorld(sourceRoot,'land-cells.json'),r=>r[0]),constraints=siteConstraints(hydro,transport);
 const replacements=new Map(joint.districts.flatMap(d=>d.selected.map(x=>[d.district+'/'+x.id,x.option.q])));
 check(replacements.size===111,'joint original fixed candidates differ');
 for(const d of m.districts)allExits.push(...actualExitGeometry(parent.district(d.id)));
 check(allExits.length===779,'national exit protection incomplete');
 const districts=[];let previousDedicated=0,previousUnresolved=0,previousJoint=0;
 for(const d of m.districts){
  const id=d.id,shard=parent.district(id),row=inv.rows.find(v=>v.district===id);check(row?.originalDigest===d.digest,'supplement original pin differs');
  const child=row.unsignedCandidateDigest===d.digest?shard:readExact(join(supplementRoot,'changed-districts',id+'.json'),row.unsignedCandidateDigest);
  const schools=school.districts.find(v=>v.district===id);check(schools?.sourceDigest===d.digest,'school original pin differs');
  const schoolQ=schools.rows.filter(v=>v.candidate?.q).map(v=>replacements.get(id+'/school:'+v.sourceId)??v.candidate.q);
  const old=revisedDistricts.find(v=>v.district===id);check(old?.sourceDigest===d.digest,'prior exact district differs');
  const fixed=old.plans.filter(v=>v.annex),missing=old.plans.filter(v=>['bounded-local-radius-unresolved','school-priority-unresolved'].includes(v.state)),jointRows=old.plans.filter(v=>v.state==='existing-joint-institution-candidate-review');
  previousDedicated+=fixed.length;previousUnresolved+=missing.length;previousJoint+=jointRows.length;
  if(!missing.length||districtIds&&!districtIds.includes(id))continue;
  const region=regions.find(x=>x.id===id),admin=base.shards.find(x=>x.districtId===id);
  check(admin.digest===d.adminDigest,'district signed land admin differs');
  const land=landIndex({boundary:admin.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion});
  const occupied=new Set(),edges=new Map(),blocked=barrierGuard(shard);
  for(const p of shard.places)for(const r of p.blocks){for(const c of cells(r))occupied.add(c);for(const e of boundaryEdges(r))edges.set(edgeKey(...e),{edge:e,sourceBlock:p.id+':'+r[7],source:'original signed block boundary'});}
  for(const [k,e] of (shard.footways?.roads??[]).entries())edges.set(edgeKey(...e),{edge:e,source:'footways/roads/'+k});
  for(const p of child.places)for(const r of p.blocks)for(const c of cells(r))occupied.add(c);
  for(const q of [...schoolQ,...fixed.map(v=>v.annex.q)])for(const c of cells(q))occupied.add(c);
  for(const v of [...stationReservations,...fiveStationReservations,...additionalStationReservations,...additionalSchoolReservations,...currentFreightReservations].filter(x=>x.district===id))for(const c of cells(v.q))occupied.add(c);
  const groups=[],unresolved=[],assigned=new Set();let examined=0;
  const byPlace=Object.groupBy(missing,v=>v.settlementId),places=new Map(shard.places.map(v=>[v.id,v]));
  const maxDist=400*metre,maxGroup=4;
  for(const [place,rows] of Object.entries(byPlace)){
   const p=places.get(place),selection=land.shapes.get(place),blocks=new Map(p.blocks.map(r=>[r[7],r]));
   check(selection,'original settlement shape missing');
   const targetRows=rows.map(v=>{const r=blocks.get(v.originalSerial),l=readBlock(shard,p,r).lots.find(l=>l.id===v.factoryId);
    check(l?.spec.type==='manufacturing-workshop'&&eq(l.point,v.originalDoor)&&eq(r.slice(0,4),v.originalQ),'prior factory exact identity differs');return v;});
   for(const v of targetRows){
    if(assigned.has(v.factoryId))continue;
    const options=[],[i,j,w0,h0]=v.originalQ,l=v.originalDoor;
    for(const [w,h] of [[1,2],[2,1],[2,2]])for(let y=j-14;y<=j+h0+14-h;y++)for(let x=i-14;x<=i+w0+14-w;x++){
     if(x<=0||y<=0||x+w>=across-1||y+h>=deep-1)continue;
     const q=[x,y,w,h];if(cells(q).some(c=>occupied.has(c)))continue;
     const rect=streetRect(...q),center=[rect[0]+rect[2]/2,rect[1]+rect[3]/2],ds=(center[0]-l[0])**2+(center[1]-l[1])**2;
     if(ds>maxDist*maxDist)continue;
     const roads=boundaryEdges(q).flatMap(e=>{const road=edges.get(edgeKey(...e));return road?[road]:[]});if(!roads.length)continue;
     options.push({q,ds,roads,rect,center});
    }
    options.sort((a,b)=>a.ds-b.ds||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.q[2]-b.q[2]||a.q[3]-b.q[3]);let best=null;
    for(const o of options){examined++;const {q,rect}=o;if(!land.eligible(selection,...q))continue;
     if(additionalAirportBoxes.some(v=>overlaps(rect,v,.0001))||air.some(v=>[v.planningEnvelope,v.footprint,v.plaza,v.street,v.portalShaft,v.sideParking,v.sideService].some(x=>overlaps(rect,x,.0001)))||allExits.some(e=>globalExitHit(e,rect)))continue;
     const inner=[rect[0]+sideSetback,rect[1]+sideSetback,rect[2]-sideSetback*2,rect[3]-sideSetback*2];if(blocked.hit(inner))continue;
     for(const road of o.roads){const geometry=apronGeometry(q,road.edge);if(geometry){best={...o,geometry,road};break;}}
     if(best)break;
    }
    if(!best)continue; // Could still be served by a later original nearby anchor.
    const {q,geometry,road,center}=best;
    const neighbors=targetRows.filter(w=>w.factoryId!==v.factoryId&&!assigned.has(w.factoryId)).map(w=>({row:w,d:(center[0]-w.originalDoor[0])**2+(center[1]-w.originalDoor[1])**2})).filter(w=>w.d<=maxDist*maxDist).sort((a,b)=>a.d-b.d||a.row.factoryId.localeCompare(b.row.factoryId)).slice(0,maxGroup-1);
    const members=[{row:v,d:best.ds},...neighbors].map(w=>({factoryId:w.row.factoryId,originalDoor:w.row.originalDoor,originalSerial:w.row.originalSerial,straightLineM:Math.sqrt(w.d)/metre}));
    for(const w of members){check(!assigned.has(w.factoryId),'duplicate shared service planning');assigned.add(w.factoryId);}
    for(const c of cells(q))occupied.add(c);
    groups.push({settlementId:place,q,geometry,road,members,singleSimultaneousServiceDesignSlot:1,actualThroughput:null,actualScheduling:null,actualLegalSharedUse:null,actualFreightRoute:null,mayActivate:false});
   }
   for(const v of targetRows)if(!assigned.has(v.factoryId))unresolved.push({factoryId:v.factoryId,settlementId:place,originalSerial:v.originalSerial,originalDoor:v.originalDoor,reason:'bounded-nearby-shared-candidate-unresolved'});
  }
  check(assigned.size+unresolved.length===missing.length,'unresolved source factory identity lost');
  districts.push({district:id,sourceDigest:d.digest,examined,groups,unresolved,priorJoint:jointRows.length});
 }
 check(previousDedicated===7119&&previousUnresolved===7446&&previousJoint===31,'prior nationwide coverage differs');
 return {sourcePin:parent.pin,scope:'unsigned shared service scheduling scenario with one simultaneous slot; no legal or actual capacity',priorFullSHA:previousFullSHA,priorDedicated:previousDedicated,priorUnresolved:previousUnresolved,priorJoint:previousJoint,radiusGridCells:14,maximumMemberStraightLineM:400,maximumCandidateGroupMembers:4,districts,...safe};
}

/** Later exact station source reservation; no change to earlier search evidence. */
export function verifyLaterStationReservation(sharedFullResult){
 check(sha(JSON.stringify(sharedFullResult))==='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5','exact previous shared result required');
 // Exact original station continuation source raw SHA299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b.
 const q=[10295,6706,2,4],overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
 check(sharedFullResult.districts.every(d=>d.groups.every(v=>!overlap(v.q,q))),'new station overlaps existing shared candidate');
 return {district:'YD-YL-01-D01',q,conflicts:0,sourceOnly:true,mayActivate:false};
}
