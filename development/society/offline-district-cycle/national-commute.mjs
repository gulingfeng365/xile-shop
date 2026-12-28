// Isolated XL-KM-SE-1 simulation. Neither a routing authority nor evidence of
// a lease, workplace address, open pavement, bus operation or a paid fare.
import links from '../../../design/world/rural-links.json' with {type:'json'};
import {national,pixelsPerKm,streetTop} from '../../../site/city2d-grid.js';
import {seats} from '../../../site/city2d-nation-data.js';
import {survey} from '../../../site/city2d-crosstown-survey.js';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {districtAtKm} from '../../../site/city2d-district-infill-geography.js';
import {districtInfillSites} from '../../../site/city2d-district-infill-manifest.js';
import {ruralFeederSites} from '../../../site/city2d-rural-feeder-manifest.js';
import {ruralHousingSites} from '../../../site/city2d-rural-housing-manifest.js';
import {existingRuralHomes} from '../../../site/city2d-rural-existing-manifest.js';

const indexRoads=roads=>new Map(roads.map(l=>[l.origin,l]));
const byOrigin=indexRoads(links);
const infill=new Map(districtInfillSites.map(r=>[r.source,r]));
const housing=new Map([...ruralHousingSites,...ruralFeederSites].map(r=>[r.spec.source,r]));
const existing=new Map(existingRuralHomes.map(r=>[r.source,r]));
const lines=new Map(seats.map(s=>[s.id,[]]));
for(const id of Object.keys(survey)){
 const [city,number]=id.split('|').map(Number);
 lines.get(seats[city].id).push({city,number,hub:id,name:number+' 路'});
}
const km=xy=>xy.map(n=>n/pixelsPerKm);
const distance=([x,y],[a,b])=>Math.hypot(a-x,b-y);
const same=(a,b)=>distance(a,b)<1e-8;
const walkRate=.075; // 4.5 km/h in simulated minutes
const corridors=new Map();

// Select paired platforms on a surveyed arterial in the same district near
// the city centre. Public coordinates only. No timetable implies a seat.
export function surveyedCorridor(p){
 if(!national)throw Error('national commute requires CITY_NATIONAL=1');
 if(p.kind!=='main')return null;
 if(corridors.has(p.id))return corridors.get(p.id);
 let best=null;
 for(const source of lines.get(p.cityId)??[]){
  const cross=crosstown({list:[source]},new Map()),entry=cross.book.list[0];
  const stops=entry.stops.map(stop=>{
   const {x,y}=cross.point(stop);
   return km([x,y]);
  });
  const n=stops.length/2;
  for(let i=0;i<n-1;i++){
   const points=[stops[i],stops[i+1],stops[2*n-2-i],stops[2*n-1-i]];
   const radius=Math.max(...points.map(x=>distance(x,p.center)));
   if(radius>Math.sqrt(p.areaKm2/Math.PI)||radius>=(best?.radius??Infinity))continue;
   if(points.some(x=>districtAtKm(x)!==p.districtId))continue;
   best={source,index:i,points,radius};
  }
  if(best&&best.radius<.8)break;
 }
 corridors.set(p.id,best);
 return best;
}

// One representative housing catchment and two employment catchments.
// Only surveyed anchors carry physical evidence. Other doors and last-mile
// grid segments are projections scaled to the locality, never map parcels.
function local(p){
 const [x,y]=p.center,inside=q=>districtAtKm(q)===p.districtId;
 if(!inside(p.center))throw RangeError('commute district '+p.id);
 const corridor=surveyedCorridor(p);
 if(corridor){
  const [west,east]=corridor.points;
  const middle=[(west[0]+east[0])/2,west[1]];
  const home=[west[0],west[1]+.035],work=[east[0],east[1]+.035];
  const field=[east[0],east[1]+.105];
  if([middle,home,work,field].every(inside)){
   return {basis:'surveyed-curbs',corridor,home:[home,west,middle],
    work:[[middle,east,work],[middle,east,field]],join:[middle,[x,middle[1]],p.center]};
  }
 }
 const site=housing.get(p.id),old=existing.get(p.id);
 const receipt=site?.receipts[0]??(old&&[old.door,old.point,old.landing]);
 const anchor=infill.get(p.id);
 const radius=Math.sqrt(p.areaKm2/Math.PI);
 const blocks=Math.ceil(Math.min(radius*.52,1.45)/.035);
 let a=blocks*.035,b=Math.ceil(Math.min(radius*.38,1.05)/.030)*.030;
 while(![[x-a,y],[x-a,y-b],[x,y+b],[x+a,y+b],[x+a,y-b]].every(inside)){
  a/=2;b/=2;
  if(a<1e-7)throw RangeError('no in-district projection '+p.id);
 }
 let home=[[x-a,y-b],[x-a,y],p.center];
 let basis='settlement-grid';
 if(anchor&&anchor.district===p.districtId&&same(anchor.point,p.center)){
  const tile=km([anchor.i*840+420,streetTop(anchor.j)+220]);
  const connector=[tile[0],y];
  if(inside(tile)&&inside(connector)){
   home=[home[0],home[1],connector,tile];
   basis='infill-center';
  }
 }
 if(receipt){
  const door=km(receipt[1]),landing=km(receipt[2]);
  const path=[door,landing,[x,landing[1]],p.center];
  if(path.every(inside)){
   home=path;
   basis='housing-landing';
  }
 }
 const work=[[p.center,[x,y+b]],[p.center,[x+a,y],[x+a,y-b]]];
 if(basis==='infill-center'){
  const tile=home.at(-1),stub=[tile,[x,tile[1]],p.center];
  return {basis,home,work:work.map(path=>[...stub,...path.slice(1)]),join:stub};
 }
 return {basis,home,work,join:[p.center]};
}

function chain(origin,places,edges){
 const path=[],seen=new Set();
 let p=origin;
 while(p){
  if(seen.has(p.id))throw RangeError('cyclic rural links');
  seen.add(p.id);
  const edge=edges.get(p.id),parent=places.get(edge?.destination);
  path.push({p,edge});
  if(!parent||!same(edge.path[0],p.center)||!same(edge.path.at(-1),parent.center))break;
  p=parent;
 }
 return path;
}

// Follow the two branches to their first common ancestor. Do not charge
// for or traverse the unused portion above it. Never shortcut a curved link.
function between(a,b){
 let i=a.length-1,j=b.length-1;
 if(a[i].p!==b[j].p)return {reason:'missing-link'};
 while(i>=0&&j>=0&&a[i].p===b[j].p){i--;j--}
 const up=a.slice(0,i+1),down=b.slice(0,j+1).reverse();
 const edges=[...up,...down],links=edges.map(r=>r.edge.id);
 if(edges.some(r=>r.edge.mode==='渡轮'))return {links,reason:'unverified-ferry'};
 if(edges.some(r=>r.edge.mode!=='乡村道路'))return {links,reason:'unverified-service'};
 const path=up.flatMap(r=>r.edge.path).concat(down.flatMap(r=>r.edge.path.slice().reverse()));
 return {links,path};
}

function route(a,b,kind,branch){
 const home=a.home[0],work=b.work[kind].at(-1);
 const base={formal:false,simulated:true,home,work,links:branch?.links??[],
  homeBasis:a.basis,workBasis:b.basis,waitMinutes:0,rideMinutes:0};
 if(branch?.reason)return {...base,reason:branch.reason,km:null};
 const path=[],lengths=[];
 let km=0;
 for(const q of [...a.home,...(branch?[...a.join,...branch.path,...b.join.slice().reverse()]:[]),...b.work[kind]]){
  if(path.length&&same(path.at(-1),q))continue;
  if(path.length)km+=distance(path.at(-1),q);
  path.push(q);
  lengths.push(km);
 }
 const walkMinutes=Math.ceil(km/walkRate);
 if(walkMinutes>120)return {...base,km,reason:'walking-limit'};
 return {...base,km,path,lengths,walkMinutes,reason:null};
}

function position(r,fraction){
 if(fraction<=0)return r.home;
 if(fraction>=1)return r.work;
 const d=r.km*fraction,i=r.lengths.findIndex(n=>n>=d);
 const f=(d-r.lengths[i-1])/(r.lengths[i]-r.lengths[i-1]);
 return r.path[i-1].map((n,k)=>n+(r.path[i][k]-n)*f);
}

// Model district food pickup along an existing local route. Keep the
// original one-hour visit, allowing at least twenty minutes to collect
// supplies. This is a simulated catchment, never a claimed store address.
export function foodCollection(r){
 if(!r.reachable||!r.path?.length||!Number.isFinite(r.km)||r.km<=0)return null;
 const km=Math.min(r.km,20*walkRate),walk=Math.ceil(km/walkRate);
 const stop=position(r,km/r.km),i=r.lengths.findIndex(n=>n>=km);
 const path=[...r.path.slice(0,i),stop],lengths=[...r.lengths.slice(0,i),km];
 const trip={home:r.home,work:stop,path,lengths,km};
 function at(elapsed){
  if(!Number.isInteger(elapsed)||elapsed<0||elapsed>60)throw RangeError('collection minute');
  const fraction=Math.min(1,Math.min(elapsed,60-elapsed)/walk);
  return {activity:'shopping',mode:fraction<1?'walk':'collect',position:position(trip,fraction)};
 }
 return {path,walk,at};
}

// The synthetic food counter and local homes use the same catchment
// as foodCollection. One booked half hour includes the return to work.
export function courierAt(route,elapsed){
 if(!route?.reachable||!route.path?.length||!Number.isInteger(elapsed)||elapsed<0||elapsed>=30)
  throw RangeError('delivery minute');
 return {activity:'delivering',mode:'cycle',position:position(route,Math.abs(elapsed-15)/15)};
}

export function commuteAt(r,minute){
 if(!Number.isInteger(minute)||minute<0||minute>=1440)throw RangeError('commute minute');
 if(!r.reachable)return {activity:'cancelled',position:r.home};
 if(minute<r.depart||minute>=r.arrive)return {activity:'home',position:r.home};
 if(minute<r.start)return {activity:'outbound',position:position(r,(minute-r.depart)/r.walkMinutes)};
 if(minute<r.end)return {activity:'working',position:r.work};
 return {activity:'returning',position:position(r,(r.arrive-minute)/r.walkMinutes)};
}

export function districtCommute({district,places,roads}){
 if(!national)throw Error('national commute requires CITY_NATIONAL=1');
 const index=new Map(places.map(p=>[p.id,p]));
 if(index.size!==places.length||places.some(p=>p.districtId!==district))throw RangeError('commute layout');
 const graph=roads?indexRoads(roads):byOrigin;
 const nodes=places.map(p=>({...local(p),chain:chain(p,index,graph),pairs:new Map()}));
 function plan(k,sector,unit,shift,workK=k){
  if(!Number.isInteger(k)||!nodes[k]||!Number.isInteger(workK)||!nodes[workK]||
     !Number.isInteger(shift)||shift<0||shift>3||!Number.isInteger(sector)||sector<0||sector>=12||
     !Number.isSafeInteger(unit)||unit<0)throw RangeError('commute assignment');
  // The caller owns stable establishment placement and incumbent priority.
  // No per-worker allocation or seat consumption, even on repeated reads.
  const a=nodes[k],b=nodes[workK],kind=+(sector===10);
  let pair=a.pairs.get(workK);
  if(!pair){
   pair={branch:k===workK?null:between(a.chain,b.chain),groups:[]};
   a.pairs.set(workK,pair);
  }
  let group=pair.groups[kind];
  if(!group){
   const r=route(a,b,kind,pair.branch);
   const reachable=!r.reason;
   group=pair.groups[kind]=Array.from({length:4},(_,i)=>{
    const start=480+60*i,end=start+240;
    return {...r,origin:places[k].id,destination:places[workK].id,reachable,
     mode:reachable?'walk':'unreachable',walkMinutes:r.walkMinutes??0,
     start,end,depart:reachable?start-r.walkMinutes:null,arrive:reachable?end+r.walkMinutes:null};
   });
  }
  return group[shift];
 }
 return {plan,at:commuteAt};
}
