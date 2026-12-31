// Recheck the manifest candidate against the actual authoritative current map.
// Caller must obtain current map from the same server world snapshot, not a browser coordinate.
import {apartment,wards} from '../../site/city2d-atlas.js';
import {residentialUnits,dwellingFloors} from '../../site/city2d-residential-units.js';
import {corridorLabel} from '../../site/city2d-housing-return.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {generate,validate,walk,rect} from '../../site/city2d-build-model.js';
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&a[0]===b[0]&&a[1]===b[1];
export async function verifyRegisteredFloorGeometry(map,row,{epochId,epochAt,worldVersion}={}){
 if(!map?.at||!row||!row.entrance?.every(Number.isFinite)||!row.shoulder?.every(Number.isFinite)||!wards[row.legacyMarketUnit])return null;
 const address=apartment(row.legacyMarketUnit),tile=map.at(...row.entrance),lot=tile?.lots?.find(l=>l.plotId===row.door);
 if(address.id!==row.door||address.city!==row.city||!lot||!same(tile.stops?.[row.door]?.slice(0,2),row.entrance)||lot.use!=='residential'||lot.site||lot.closed||lot.firm!=null||lot.branch!=null||!dwellingFloors(lot).includes(row.floor)||![...residentialUnits(lot)].some(u=>u.home===row.homeId&&u.floor===row.floor&&u.room===row.room)||row.legacyMarketFloor===row.floor)return null;
 if((lot.tower?'elevator':'stairs')!==row.access||!lot.tower&&row.floor>2&&!Array.from({length:row.floor-1},(_,i)=>i+1).slice(1).every(f=>corridorLabel(lot,f)))return null;
 const [x,y]=row.entrance,[u,v]=row.shoulder,dx=Math.sign(u-x),dy=Math.sign(v-y),distance=Math.abs(u-x)+Math.abs(v-y),clear=(a,b)=>!blocker('street',a,b,map,true)&&!onRoad(map.at(a,b),a,b)&&pedestrianRoadPlace(map.at(a,b),a,b)!=='road';
 if(distance>240||dx&&dy||distance%3!==0||!clear(x,y)||!clear(u,v))return null;
 for(let s=0;s<=distance;s+=3)if(!clear(x+dx*s,y+dy*s))return null;
 if(![[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>onRoad(map.at(u+a*18,v+b*18),u+a*18,v+b*18)))return null;
 const plan=generate(row.floorKey),points=[[420,490],[630,450],[420,250],[470,490]];
 if(await sha(plan)!==row.layoutSha||validate(plan)||!points.every(([a,b])=>walk(plan,a,b)))return null;
 const q=[[42,49]],seen=new Set([42+49*84]);for(let i=0;i<q.length;i++)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=q[i][0]+a,v=q[i][1]+b,k=u+84*v;if(u<3||u>81||v<9||v>52||seen.has(k)||!walk(plan,u*10,v*10))continue;seen.add(k);q.push([u,v])}
 if(!points.every(([u,v])=>seen.has(u/10+84*v/10)))return null;
 // Each distinct model bed must have a reachable bedside cell. Sofa, chairs
 // and shared sleeping are never counted as independent sleeping places.
 const beds=plan.items.filter(i=>i.kind==='bed'&&!i.stored),sleepingPlacesVerified=beds.filter(b=>{
  const [x,y,w,h]=rect(b);return [...seen].some(k=>{const u=(k%84)*10,v=Math.floor(k/84)*10,dx=Math.max(x-u,0,u-x-w),dy=Math.max(y-v,0,v-y-h);return Math.hypot(dx,dy)>=8&&Math.hypot(dx,dy)<=35});
 }).length;
 if(sleepingPlacesVerified<1)return null;
 return {verified:true,epochId,epochAt,worldVersion,homeId:row.homeId,geometrySha:row.geometrySha,legacyMarketFloor:row.legacyMarketFloor,legacyMarketUnit:row.legacyMarketUnit,independentFloorKey:row.floorKey,currentlyResidential:true,safeDoorAndStairs:true,sleepingPlacesVerified};
}
