// Compile the district survey into platforms, shafts, rights of way and
// timetabled trains. The survey stores permanent doors only. It cannot
// assert coordinates, a path distance, free parking or an arrival.
import {isDeepStrictEqual as same} from 'node:util';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {readFileSync} from 'node:fs';
import {buildingPrefix,routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict,sideLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {clearance} from './regional-clearance.mjs';

const check=(ok,message)=>{if(!ok)throw Error(message)};
const ferryOrigins=new Set(JSON.parse(readFileSync(new URL('../../../design/world/rural-links.json',import.meta.url)))
  .filter(s=>s.mode==='渡轮').map(s=>s.origin));
const types=new Set(['rural','local','gap']);
let book;
export function regionalBook(id){
  if(!book){
    book=JSON.parse(readFileSync(new URL('./regional-ledger.json',import.meta.url)));
    check(book.format===2&&Object.keys(book.baseDigests).length===296&&Object.keys(book.districts).length===296,'incomplete regional survey');
  }
  const ledger=book.districts[id];
  check(ledger?.length,'missing regional survey '+id);
  return ledger;
}
// Every public serial is fixed by the exact pre-rail block book. A newly
// discovered old address must go through the separately proved alias path.
export function checkAllocation(id,digest) {
  regionalBook(id);
  check(book.baseDigests[id]===digest,'changed permanent allocation before network build '+id);
}
const regional=l=>l.id.startsWith('xlr-');

export function branchId(kind,source){
  if(kind==='rural')return 'xlr-'+buildingPrefix(source.settlementId).slice(4,-1);
  return 'xlr-'+kind+'-'+source.id;
}
export function stationName(place,slot=0,localSource=null){
  if(localSource){
    const key=localSource.slice(localSource.lastIndexOf('-')+1);
    return place.name+'居住区'+(localSource.startsWith('xlb-')?parseInt(key,36):'原'+key)+'号站';
  }
  return place.name+(slot?'商贸'+slot:'中心')+'站';
}
export function regionalLine(metroLine,request,source,target,lifts,depthM) {
  const id=branchId(request.kind,source),marine=ferryOrigins.has(source.settlementId)&&request.kind==='rural';
  const name=lifts[0].name+'—'+lifts[1].name;
  const line=metroLine(id,name,source.district,lifts,{depthM,
    headwayMs:request.kind==='rural'?360000:180000,shortShuttle:true});
  if(marine)line.undersea=true;
  return line;
}

function corridor(kind,a,b) {
  return {kind,settlement:a.settlementId,sourceDoor:a.id,destination:b.settlementId,targetDoor:b.id};
}
function measuredDoors(view,kind,source,target){
  const a=view.locate(source),b=view.locate(target);
  check(types.has(kind)&&a&&b&&a.id!==b.id&&a.district===b.district,'invalid regional doors '+source);
  if(kind!=='gap')check(a.spec.kind==='housing'&&isRetailStore(b.spec),'unverified shopping pair '+source);
  if(kind==='rural')check(a.settlementId!==b.settlementId,'invalid rural destination');
  return [a,b];
}
export function reserveBranch(shard,view,index,lot,lift){
  const block=view.at(...lot.point);
  const record=index.get(block.i+','+block.j);
  const slot=block.lots.findIndex(b=>b.id===lot.id);
  check(slot>=0&&record,
    'station would consume a protected or occupied bay '+lot.id);
  record[8]??=0;
  const value=[-slot-1,lift.id,lift.name],old=record[9];
  record[9]=!old?value:Array.isArray(old[0])?[...old,value]:[old,value];
}
export const recordIndex=shard=>new Map(shard.places.flatMap(p=>p.blocks.map(r=>[r[0]+','+r[1],r])));

export function applyRegional({shard,summary},input,metroLine,ledger){
  if(!ledger?.length)return;
  const m=shard.metro??={lines:[],links:[],access:[]};
  check(!m.regional&&!m.lines.some(regional),'duplicate regional network');
  const index=recordIndex(shard),view=openDistrict(shard);
  const places=new Map(shard.places.map(p=>[p.id,p]));
  m.regional=[];
  for(const [kind,source,target,start,end,depthM,slot] of ledger){
    const [a,b]=measuredDoors(view,kind,source,target),row=corridor(kind,a,b);
    if(!start){
      check(kind==='rural'&&!end&&!depthM,'invalid regional walk');
      m.regional.push({...row,line:null});
      continue;
    }
    const id=branchId(kind,a);
    const lifts=[start,end].map((door,i)=>{
      const lot=view.locate(door);
      check(lot?.settlementId===(i?b:a).settlementId,'wrong station settlement '+door);
      const name=stationName(places.get(lot.settlementId),i?slot:0,!i&&kind==='local'?source:null);
      const lift=sideLift(view.at(...lot.point),lot,id+(i?'-to':'-from'),name);
      reserveBranch(shard,view,index,lot,lift);
      return lift;
    });
    const line=regionalLine(metroLine,row,a,b,lifts,depthM);
    m.regional.push({...row,line:id});
    m.lines.push(line);
  }
  const t=auditRegional(shard,input,metroLine);
  const s=summary.streets;
  Object.assign(s,t.counts);
  s.stationLifts=(s.stationLifts??0)+t.lifts;s.metroLines=(s.metroLines??0)+t.lines;
  s.railLengthM=(s.railLengthM??0)+t.trackM;s.feederLinks=m.links.length;
  s.metroDoors??=0;s.walkDoors??=0;
}

// A valid assignment must walk in both directions. This check uses only
// constructed streets. Any route that relies on an original outside road is
// rechecked separately with its verified native geometry and water mask.
export function walkBoth(ground,p,q,limit=800){
  let max=0;
  for(const [a,b] of [[p,q],[q,p]]){
    const route=ground.walk(a,b,{limit:6000});
    if(!route||!same(route.points[0],a)||!same(route.points.at(-1),b)||
      route.distanceM>limit||Math.abs(routeMetres(route.points)-route.distanceM)>1e-6||
      route.points.some((p,i)=>i&&!ground.clear(route.points[i-1],p)))return null;
    max=Math.max(max,route.distanceM);
  }
  return max;
}

export function auditRegional(shard,input,metroLine) {
  const m=shard.metro,lines=m?.lines.filter(regional)??[];
  const stats={lines:lines.length,lifts:2*lines.length,trackM:0,counts:{}};
  if(!m?.regional){
    check(!input.regional,'missing regional routes');
    check(!lines.length,'unreported regional line');return stats;
  }
  const view=openDistrict(shard),ground=streetGround(view);
  const protection=clearance(input.boundary,m.lines.filter(l=>!regional(l)));
  const used=new Set(),hubs=new Map(),places=new Map(shard.places.map(p=>[p.id,p]));
  const counts=stats.counts={ruralRoutes:0,ruralWalks:0,localRoutes:0,gapRoutes:0,regionalLines:0,
    regionalSingleTracks:0,underseaLines:0,regionalTrackM:0};
  const records=[];
  for(const r of m.regional){
    const {kind,sourceDoor,targetDoor,line:id}=r;
    const [a,b]=measuredDoors(view,kind,sourceDoor,targetDoor);
    check(same(r,{...corridor(kind,a,b),line:id}),'invalid demand record');
    counts[kind+'Routes']++;
    if(id===null){
      check(kind==='rural','missing train');
      records.push([kind,sourceDoor,targetDoor]);
      counts.ruralWalks++;
      continue;
    }
    const line=lines[used.size];
    check(id===branchId(kind,a)&&!used.has(id)&&line?.id===id&&line.stations.length===2,'unverified regional id');
    used.add(id);
    const lifts=line.stations.map((station,i)=>{
      const lot=view.locate(station.plotId),owner=i?b:a;
      const lift=lot&&view.at(...lot.point)?.stations?.find(s=>s.id===station.id);
      check(lift&&lift.plotId===lot.id&&lot.settlementId===owner.settlementId&&
        lift.id===id+(i?'-to':'-from'),'incorrect station lot '+id);
      const slot=i?(hubs.get(owner.settlementId)??0)+1:0;
      if(i)hubs.set(owner.settlementId,slot);
      check(lift.name===stationName(places.get(owner.settlementId),slot,!i&&kind==='local'?sourceDoor:null),'reassigned station name '+id);
      const walk=walkBoth(ground,owner.point,lift.point,
        800-line.depthM-routeMetres(station.access));
      check(walk!=null,'missing regional footway '+owner.id+' '+id);
      return lift;
    });
    const z=protection.depth(lifts[0].shaft,lifts[1].shaft,line.undersea===true);
    check(z===line.depthM&&same(regionalLine(metroLine,r,a,b,lifts,z),line),'regional corridor changed '+id);
    records.push([kind,sourceDoor,targetDoor,...lifts.map(l=>l.plotId),z,hubs.get(b.settlementId)]);
    protection.reserve(line);
    counts.regionalTrackM+=line.lengthM+line.returnLengthM;
    counts.regionalSingleTracks+=Number(!line.returnTrack);
    counts.underseaLines+=Number(!!line.undersea);
  }
  if(input.regional)check(same(input.regional,records),'unverified regional survey');
  counts.regionalLines=used.size;
  stats.trackM=counts.regionalTrackM;
  check(used.size===lines.length&&used.size+counts.ruralWalks===m.regional.length,
    'unserved regional destination');
  return stats;
}
