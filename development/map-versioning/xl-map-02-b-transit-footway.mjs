// Candidate-only connection from original station road positions to authored
// walking aprons. Use original curb/zebra helpers, never invent a painted
// crossing, reposition a gate, authorize boarding or move a saved actor.
import {scanCityTransfers,proveTransferFootways} from './xl-map-02-b-transit-transfer.mjs';
import {surveyedCurbExit,surveyedZebraExit,pedestrianRoadPlace,localFootwaySpan,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {territories} from '../../site/city2d-territories.js';
const cityByDistrict=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId]));
const cityAt=p=>cityByDistrict.get(districtAtKm(p.map(v=>v/pixelsPerKm)));
const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
function sweep(a,b,visit){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
 for(let j=0;j<=n;j++)if(!visit(a.map((v,i)=>v+(b[i]-v)*j/n)))return false;
 return true;
}
export function existingStationFootways(world,endpoint,cityId,goal){
 const tile=world.at(...endpoint.point),start=endpoint.point;
 if(tile?.key!==endpoint.tileKey||cityAt(start)!==cityId)return [];
 const clear=(x,y,u,v)=>sweep([x,y],[u,v],p=>world.at(...p)?.key===tile.key&&cityAt(p)===cityId&&!blocker('street',...p,world,true));
 const list=[];
 function record(kind,path){
  const end=path.at(-1);
  if(!end||pedestrianRoadPlace(tile,...end)!==null||list.some(q=>same(q.point,end))||!path.every((p,i)=>clear(...(i?path[i-1]:start),...p)))return;
  let road=0;
  for(let i=0;i<path.length;i++)sweep(i?path[i-1]:start,path[i],p=>{if(pedestrianRoadPlace(tile,...p)==='road')road++;return true});
  list.push({kind,point:end,path:[start,...path],roadSamples:road,requiresDynamicTrafficReview:true});
 }
 const place=pedestrianRoadPlace(tile,...start);
 if(place===null&&!blocker('street',...start,world,true)){list.push({kind:'existing-off-road-position',point:start,path:[start],roadSamples:0,requiresDynamicTrafficReview:true});return list}
 const zebra=surveyedZebraExit(tile,start,{groundPassable:clear,edgePassable:clear,nearbyRoad:true});
 if(zebra?.point&&!zebra.waiting)record('original-surveyed-zebra-exit',[...(zebra.approach?[zebra.approach]:[]),zebra.point]);
 // Cardinal targets are only search directions for the existing curb-exit
 // helper (not artificial station endpoints or newly invented road markings).
 for(const [x,y] of [goal,...[[300,0],[-300,0],[0,300],[0,-300]].map(([u,v])=>[start[0]+u,start[1]+v])]){
   const p=surveyedCurbExit(tile,start,{x,y},clear);
   if(p)record('original-surveyed-curb-exit',[p]);
 }
 // The original curb helper skips short motions and cannot sidestep a
 // sign pole. Examine existing apron strips up to 48 units along the
 // original street. A short road-lip sidestep is expressly static and NOT
 // an authorization to cross an unmarked carriageway.
 if(place==='road'){
  const u=start[0]-tile.x,v=start[1]-tile.y;
  for(const [axis,along] of [['horizontal',u],['vertical',v]])for(const shift of [0,-8,8,-12,12,-16,16,-20,20,-24,24,-32,32,-48,48])for(const side of [-1,1]){
   const span=localFootwaySpan(tile,axis,along+shift,side);
   if(!span)continue;
   for(const cross of [(span[0]+span[1])/2,span[0]+8,span[1]-8]){
    if(cross<span[0]+8||cross>span[1]-8)continue;
    const turn=axis==='horizontal'?[start[0]+shift,start[1]]:[start[0],start[1]+shift];
    const p=axis==='horizontal'?[turn[0],tile.y+cross]:[tile.x+cross,turn[1]];
    if(Math.hypot(p[0]-start[0],p[1]-start[1])>96||pedestrianWalkingPenalty(tile,...p)!==0||
       !clear(...start,...turn)||!clear(...turn,...p))continue;
    let ordinary=0,left=false,valid=true;
    for(const [a,b] of [[start,turn],[turn,p]]){
     const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(len));
     for(let k=1;k<=n;k++){
      const q=a.map((x,i)=>x+(b[i]-x)*k/n),type=pedestrianRoadPlace(tile,...q);
      if(type==='road')ordinary+=len/n;
      if(left&&type!==null||ordinary>24||tile.footwayRail?.some(f=>!f(q[0]-tile.x,q[1]-tile.y,8))){valid=false;break}
      if(type===null)left=true;
     }
     if(!valid)break;
    }
    if(valid&&left)record('original-painted-apron-short-lip-review',[...(shift?[turn]:[]),p]);
   }
  }
 }
 return list;
}
export function scanTransferFootwayCandidates(world){
 return scanCityTransfers(world).map(row=>{
   if(!row.transfer)return {city:row.city,cityId:row.cityId,stateId:row.stateId,status:'unverified',reason:'original-transfer-unverified',automaticTransfer:false};
   const {bus,metro,cityId}=row.transfer,source=existingStationFootways(world,bus,cityId,metro.point),target=existingStationFootways(world,metro,cityId,bus.point);
   const pairs=source.flatMap(from=>target.map(to=>({from,to,d:Math.hypot(from.point[0]-to.point[0],from.point[1]-to.point[1])}))).sort((a,b)=>a.d-b.d);
   let proof=null;
   const shortlist=[],spatial=new Set();
   for(const p of pairs){const key=[...p.from.point,...p.to.point].map(v=>Math.round(v/24)).join(',');if(spatial.has(key))continue;spatial.add(key);shortlist.push(p);if(shortlist.length===8)break}
   for(const {from,to} of shortlist){
     const p=proveTransferFootways(world,{city:row.city,routeKey:bus.routeKey,stopName:bus.name,metroName:metro.name,from:from.point,to:to.point});
     if(p.status==='static-between-footways-only'){proof={from,to,path:p.path,distanceMetres:p.distanceMetres};break}
   }
   return {city:row.city,cityId,stateId:row.stateId,bus,metro,source,target,proof,status:proof?'footway-candidate-review-required':'unverified',reason:proof?null:'no-proved-between-footways-path',
     automaticTransfer:false,formalArrival:false,operatingTransit:null};
 });
}
